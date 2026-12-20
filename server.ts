import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Strict allowlist of official WinGo endpoints (no user-supplied URL fetching).
const WINGO_ENDPOINTS: Record<'30s' | '1m', string> = {
  '30s': 'https://draw.ar-lottery01.com/WinGo/WinGo_30S/GetHistoryIssuePage.json',
  '1m': 'https://draw.ar-lottery01.com/WinGo/WinGo_1M/GetHistoryIssuePage.json',
};

const MAX_CACHED_DRAWS = 1000;
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

// Precomputed scrypt digest for the requested default access key (overridable via WINGO_ACCESS_KEY).
const DEFAULT_KEY_SALT = 'a7f3e9b1d40c28f6e5129ab40c71e2d3';
const DEFAULT_KEY_HASH =
  'd4c8da230e39e3bc40193f583dbe252d6fb877425bbdee8fef50aace578cf336';

// Allowlisted Firebase Realtime Database host configured by the owner.
const FIREBASE_RTDB_BASE = 'https://abirhackadmin-default-rtdb.firebaseio.com';

interface RawDrawItem {
  issueNumber?: string | number;
  period?: string | number;
  number?: string | number;
  colour?: string;
  color?: string;
  premium?: string | number;
}

interface NormalizedDraw {
  issueNumber: string;
  number: number;
  size: 'Big' | 'Small';
  color: 'green' | 'red' | 'green-violet' | 'red-violet';
  hasViolet: boolean;
  fetchedAt: number;
}

interface ModeCache {
  records: NormalizedDraw[];
  byIssue: Map<string, NormalizedDraw>;
  lastSuccessAt: number | null;
  lastAttemptAt: number | null;
  lastError: string | null;
  lastStatusCode: number | null;
  inFlight: Promise<void> | null;
}

interface LicenseVerifyResult {
  ok: boolean;
  username: string;
  tier: string;
  plan?: string;
  keyExpiresAt?: number | null;
  error?: string;
}

function createEmptyCache(): ModeCache {
  return {
    records: [],
    byIssue: new Map(),
    lastSuccessAt: null,
    lastAttemptAt: null,
    lastError: null,
    lastStatusCode: null,
    inFlight: null,
  };
}

const caches: Record<'30s' | '1m', ModeCache> = {
  '30s': createEmptyCache(),
  '1m': createEmptyCache(),
};

// Track revoked tokens and basic per-IP login attempt throttling.
const revokedTokens = new Map<string, number>();
const loginAttempts = new Map<string, {count: number; resetAt: number}>();

function deriveColor(num: number): {
  color: 'green' | 'red' | 'green-violet' | 'red-violet';
  hasViolet: boolean;
} {
  if (num === 0) return {color: 'red-violet', hasViolet: true};
  if (num === 5) return {color: 'green-violet', hasViolet: true};
  if (num % 2 === 0) return {color: 'red', hasViolet: false};
  return {color: 'green', hasViolet: false};
}

function normalizeRecord(raw: RawDrawItem): NormalizedDraw | null {
  const issueRaw = raw.issueNumber ?? raw.period;
  if (issueRaw === undefined || issueRaw === null) return null;
  const issueNumber = String(issueRaw).trim();
  if (!/^\d{6,24}$/.test(issueNumber)) return null;

  const num = Number(raw.number);
  if (!Number.isInteger(num) || num < 0 || num > 9) return null;

  const {color, hasViolet} = deriveColor(num);
  return {
    issueNumber,
    number: num,
    size: num >= 5 ? 'Big' : 'Small',
    color,
    hasViolet,
    fetchedAt: Date.now(),
  };
}

function extractRawList(payload: unknown): RawDrawItem[] {
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  if (obj.data && typeof obj.data === 'object') {
    const dataObj = obj.data as Record<string, unknown>;
    if (Array.isArray(dataObj.list)) {
      return dataObj.list as RawDrawItem[];
    }
  }
  if (Array.isArray(obj.list)) return obj.list as RawDrawItem[];
  if (Array.isArray(payload)) return payload as RawDrawItem[];
  return [];
}

function compareIssueDesc(a: string, b: string): number {
  try {
    const ba = BigInt(a);
    const bb = BigInt(b);
    if (ba === bb) return 0;
    return ba > bb ? -1 : 1;
  } catch {
    return b.localeCompare(a);
  }
}

function mergeRecords(cache: ModeCache, incoming: NormalizedDraw[]): void {
  let added = 0;
  for (const item of incoming) {
    if (!cache.byIssue.has(item.issueNumber)) {
      cache.byIssue.set(item.issueNumber, item);
      added++;
    }
  }
  if (added > 0 || cache.records.length === 0) {
    const sorted = Array.from(cache.byIssue.values()).sort((a, b) =>
      compareIssueDesc(a.issueNumber, b.issueNumber),
    );
    const trimmed = sorted.slice(0, MAX_CACHED_DRAWS);
    cache.records = trimmed;
    cache.byIssue = new Map(trimmed.map((item) => [item.issueNumber, item]));
  }
}

async function fetchUpstreamPage(
  mode: '30s' | '1m',
  pageNo: number,
  pageSize: number,
): Promise<{items: NormalizedDraw[]; status: number; error: string | null}> {
  const baseUrl = WINGO_ENDPOINTS[mode];
  const url = `${baseUrl}?pageSize=${pageSize}&pageNo=${pageNo}&ts=${Date.now()}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json, text/plain, */*',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Referer: 'https://draw.ar-lottery01.com/',
        Origin: 'https://draw.ar-lottery01.com',
      },
    });

    if (!res.ok) {
      return {
        items: [],
        status: res.status,
        error: `Upstream returned HTTP ${res.status}`,
      };
    }

    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return {
        items: [],
        status: res.status,
        error: 'Upstream returned non-JSON response (possible firewall block)',
      };
    }

    const rawList = extractRawList(parsed);
    const items: NormalizedDraw[] = [];
    for (const raw of rawList) {
      const normalized = normalizeRecord(raw);
      if (normalized) items.push(normalized);
    }

    return {items, status: res.status, error: null};
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Upstream request timed out'
          : err.message
        : 'Network error fetching WinGo feed';
    return {items: [], status: 0, error: message};
  } finally {
    clearTimeout(timeout);
  }
}

async function syncMode(mode: '30s' | '1m', deep: boolean): Promise<void> {
  const cache = caches[mode];
  if (cache.inFlight) return cache.inFlight;

  const task = (async () => {
    cache.lastAttemptAt = Date.now();

    const first = await fetchUpstreamPage(mode, 1, deep ? 100 : 25);
    cache.lastStatusCode = first.status;

    if (first.error || first.items.length === 0) {
      cache.lastError = first.error ?? 'Upstream returned an empty draw list';
      return;
    }

    mergeRecords(cache, first.items);
    cache.lastSuccessAt = Date.now();
    cache.lastError = null;

    if (deep && cache.records.length < MAX_CACHED_DRAWS) {
      for (let page = 2; page <= 10; page++) {
        if (cache.records.length >= MAX_CACHED_DRAWS) break;
        const next = await fetchUpstreamPage(mode, page, 100);
        if (next.error || next.items.length === 0) break;
        mergeRecords(cache, next.items);
      }
    }
  })().finally(() => {
    cache.inFlight = null;
  });

  cache.inFlight = task;
  return task;
}

function signToken(
  jti: string,
  exp: number,
  username: string,
  tier: string,
  keyExpiresAt?: number | null,
): string {
  const payload = Buffer.from(
    JSON.stringify({jti, exp, username, tier, keyExpiresAt: keyExpiresAt ?? null}),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): {
  jti: string;
  exp: number;
  username: string;
  tier: string;
  keyExpiresAt: number | null;
} | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as {
      jti?: string;
      exp?: number;
      username?: string;
      tier?: string;
      keyExpiresAt?: number | null;
    };
    if (!parsed.jti || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    if (revokedTokens.has(parsed.jti)) return null;
    return {
      jti: parsed.jti,
      exp: parsed.exp,
      username: typeof parsed.username === 'string' ? parsed.username : 'Member',
      tier: typeof parsed.tier === 'string' ? parsed.tier : 'VIP Access',
      keyExpiresAt:
        typeof parsed.keyExpiresAt === 'number' ? parsed.keyExpiresAt : null,
    };
  } catch {
    return null;
  }
}

function extractBearer(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function safeEqualStrings(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function parseExpiryTimestamp(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // Handle both Unix seconds and Unix milliseconds.
    return raw < 10_000_000_000 ? raw * 1000 : raw;
  }
  if (typeof raw === 'string') {
    const numeric = Number(raw);
    if (Number.isFinite(numeric) && numeric > 0) {
      return numeric < 10_000_000_000 ? numeric * 1000 : numeric;
    }
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function isRecordActive(rec: Record<string, unknown>): {ok: boolean; reason?: string} {
  if (rec.isRevoked === true || rec.revoked === true) {
    return {ok: false, reason: 'This license key has been revoked.'};
  }
  if (rec.isActive === false || rec.active === false || rec.enabled === false) {
    return {ok: false, reason: 'This license key is currently disabled.'};
  }
  if (typeof rec.status === 'string') {
    const s = rec.status.trim().toLowerCase();
    if (['banned', 'blocked', 'revoked', 'disabled', 'inactive', 'expired', 'suspended'].includes(s)) {
      return {ok: false, reason: `License status is ${s}. Contact the owner.`};
    }
  }
  const exp =
    parseExpiryTimestamp(rec.expiresAt) ??
    parseExpiryTimestamp(rec.expiryDate) ??
    parseExpiryTimestamp(rec.expiry);
  if (exp !== null && Date.now() > exp) {
    return {ok: false, reason: 'This license key has expired. Please renew with the owner.'};
  }
  return {ok: true};
}

async function fetchRtdbCollection(
  collection: 'arx_users' | 'licenses' | 'keys' | 'vip_keys' | 'accessKeys',
): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${FIREBASE_RTDB_BASE}/${collection}.json`, {
      method: 'GET',
      signal: controller.signal,
      headers: {Accept: 'application/json'},
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || typeof data !== 'object') return null;
    return data as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function verifyFirebaseLicense(
  usernameInput: string,
  keyInput: string,
): Promise<LicenseVerifyResult> {
  const normalizedUser = usernameInput.trim().toLowerCase();
  const trimmedKey = keyInput.trim();

  // 1. Primary lookup: arx_users (binds username + licenseKey).
  const arxUsers = await fetchRtdbCollection('arx_users');
  if (arxUsers) {
    for (const value of Object.values(arxUsers)) {
      if (!value || typeof value !== 'object') continue;
      const rec = value as Record<string, unknown>;
      const recKey =
        typeof rec.licenseKey === 'string'
          ? rec.licenseKey.trim()
          : typeof rec.key === 'string'
            ? rec.key.trim()
            : '';
      if (!recKey || !safeEqualStrings(trimmedKey, recKey)) continue;

      const recUser =
        typeof rec.username === 'string' ? rec.username.trim().toLowerCase() : '';
      if (recUser && recUser !== normalizedUser) {
        return {
          ok: false,
          username: usernameInput,
          tier: 'VIP Access',
          error: 'Username does not match this license key.',
        };
      }

      const activeCheck = isRecordActive(rec);
      if (!activeCheck.ok) {
        return {
          ok: false,
          username: usernameInput,
          tier: 'VIP Access',
          error: activeCheck.reason,
        };
      }

      const keyExp = parseExpiryTimestamp(rec.expiresAt);
      return {
        ok: true,
        username: typeof rec.username === 'string' ? rec.username.trim() : usernameInput.trim(),
        tier: typeof rec.plan === 'string' && rec.plan.trim() ? rec.plan.trim() : 'VIP Access',
        plan: typeof rec.plan === 'string' ? rec.plan : undefined,
        keyExpiresAt: keyExp,
      };
    }
  }

  // 2. Secondary lookup: standard key collections from the Firebase Admin Panel.
  const collections: Array<'licenses' | 'keys' | 'vip_keys' | 'accessKeys'> = [
    'licenses',
    'keys',
    'vip_keys',
    'accessKeys',
  ];

  for (const col of collections) {
    const data = await fetchRtdbCollection(col);
    if (!data) continue;
    for (const [docId, value] of Object.entries(data)) {
      if (!value || typeof value !== 'object') continue;
      const rec = value as Record<string, unknown>;
      const recKey =
        typeof rec.key === 'string'
          ? rec.key.trim()
          : typeof rec.licenseKey === 'string'
            ? rec.licenseKey.trim()
            : docId;
      if (!recKey || !safeEqualStrings(trimmedKey, recKey)) continue;

      const activeCheck = isRecordActive(rec);
      if (!activeCheck.ok) {
        return {
          ok: false,
          username: usernameInput,
          tier: 'VIP Access',
          error: activeCheck.reason,
        };
      }

      const keyExp =
        parseExpiryTimestamp(rec.expiresAt) ??
        parseExpiryTimestamp(rec.expiryDate) ??
        parseExpiryTimestamp(rec.expiry);
      const tierName =
        typeof rec.plan === 'string' && rec.plan.trim()
          ? rec.plan.trim()
          : typeof rec.label === 'string' && rec.label.trim()
            ? rec.label.trim()
            : 'VIP License';

      return {
        ok: true,
        username: usernameInput.trim(),
        tier: tierName,
        plan: tierName,
        keyExpiresAt: keyExp,
      };
    }
  }

  return {
    ok: false,
    username: usernameInput,
    tier: 'VIP Access',
    error: 'Invalid username or license key. Please verify with the owner.',
  };
}

function verifyDefaultAccessKey(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.length > 128) return false;

  const envKey = process.env.WINGO_ACCESS_KEY?.trim();
  if (envKey) {
    return safeEqualStrings(trimmed, envKey);
  }

  const derived = crypto.scryptSync(trimmed, DEFAULT_KEY_SALT, 32);
  const expected = Buffer.from(DEFAULT_KEY_HASH, 'hex');
  return (
    derived.length === expected.length &&
    crypto.timingSafeEqual(derived, expected)
  );
}

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  const token = extractBearer(req);
  const verified = token ? verifyToken(token) : null;
  if (!verified) {
    res.status(401).json({error: 'Unauthorized. Please sign in with your license key.'});
    return;
  }
  next();
}

function pruneMaps(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (now > exp) revokedTokens.delete(jti);
  }
  for (const [ip, entry] of loginAttempts.entries()) {
    if (now > entry.resetAt) loginAttempts.delete(ip);
  }
}

setInterval(pruneMaps, 1000 * 60 * 10).unref();

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '16kb'}));

  app.post('/api/auth/login', async (req, res) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const existing = loginAttempts.get(ip);
    if (existing && now < existing.resetAt && existing.count >= 25) {
      res.status(429).json({error: 'Too many attempts. Please wait a minute and try again.'});
      return;
    }

    const username =
      req.body && typeof req.body.username === 'string'
        ? req.body.username.trim().slice(0, 64)
        : '';
    const key =
      req.body && typeof req.body.key === 'string'
        ? req.body.key.trim().slice(0, 128)
        : '';

    if (!username || !key) {
      res.status(400).json({error: 'Please enter both your username and license key.'});
      return;
    }

    // 1. Check owner-managed Firebase Admin Panel RTDB licenses first.
    const fbCheck = await verifyFirebaseLicense(username, key);
    let grantedUsername = fbCheck.username;
    let grantedTier = fbCheck.tier;
    let keyExpiresAt: number | null = fbCheck.keyExpiresAt ?? null;
    let authenticated = fbCheck.ok;

    // 2. Allow the configured/default local key (e.g. abir11) as a backup path.
    if (!authenticated && verifyDefaultAccessKey(key)) {
      authenticated = true;
      grantedUsername = username;
      grantedTier = 'VIP Access';
      keyExpiresAt = null;
    }

    if (!authenticated) {
      const nextCount = existing && now < existing.resetAt ? existing.count + 1 : 1;
      loginAttempts.set(ip, {count: nextCount, resetAt: now + 1000 * 60});
      res.status(401).json({
        error: fbCheck.error ?? 'Invalid username or license key.',
      });
      return;
    }

    loginAttempts.delete(ip);
    const jti = crypto.randomBytes(16).toString('hex');
    const exp = keyExpiresAt ? Math.min(now + SESSION_TTL_MS, keyExpiresAt) : now + SESSION_TTL_MS;
    const token = signToken(jti, exp, grantedUsername, grantedTier, keyExpiresAt);
    res.json({
      token,
      expiresAt: exp,
      username: grantedUsername,
      tier: grantedTier,
      keyExpiresAt,
    });
  });

  app.get('/api/auth/verify', (req, res) => {
    const token = extractBearer(req);
    const verified = token ? verifyToken(token) : null;
    if (!verified) {
      res.status(401).json({valid: false});
      return;
    }
    res.json({
      valid: true,
      expiresAt: verified.exp,
      username: verified.username,
      tier: verified.tier,
      keyExpiresAt: verified.keyExpiresAt,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearer(req);
    const verified = token ? verifyToken(token) : null;
    if (verified) {
      revokedTokens.set(verified.jti, verified.exp);
    }
    res.json({ok: true});
  });

  app.get('/api/wingo/:mode', requireAuth, async (req, res) => {
    const modeParam = String(req.params.mode || '').toLowerCase();
    if (modeParam !== '30s' && modeParam !== '1m') {
      res.status(400).json({error: 'Invalid mode. Use 30s or 1m.'});
      return;
    }

    const mode: '30s' | '1m' = modeParam;
    const cache = caches[mode];
    const deepRequested = req.query.deep === '1';
    const shouldSync =
      deepRequested ||
      cache.lastAttemptAt === null ||
      Date.now() - cache.lastAttemptAt >= 1800;

    if (shouldSync) {
      await syncMode(mode, deepRequested || cache.records.length < 100);
    }

    res.json({
      mode,
      endpoint: WINGO_ENDPOINTS[mode],
      records: cache.records,
      totalCached: cache.records.length,
      lastSuccessAt: cache.lastSuccessAt,
      lastAttemptAt: cache.lastAttemptAt,
      statusCode: cache.lastStatusCode,
      error: cache.lastError,
      source: cache.records.length > 0 ? 'live-server' : 'unavailable',
    });
  });

  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
