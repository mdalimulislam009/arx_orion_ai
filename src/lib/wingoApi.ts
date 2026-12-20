import type {DataSource, DrawRecord, GameMode} from '../types/wingo';
import {OFFICIAL_ENDPOINTS, parseDrawPayload} from './wingoEngine';

export interface FetchModeResult {
  records: DrawRecord[];
  source: DataSource;
  statusCode: number | null;
  error: string | null;
  lastSuccessAt: number | null;
}

export async function fetchWinGoHistory(
  mode: GameMode,
  token: string,
  deep: boolean = false,
): Promise<FetchModeResult> {
  const endpoint = OFFICIAL_ENDPOINTS[mode];

  // Path 1: Authenticated server-side proxy (caches up to 1000 draws in memory).
  try {
    const res = await fetch(`/api/wingo/${mode}${deep ? '?deep=1' : ''}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });

    if (res.status === 401) {
      return {
        records: [],
        source: 'unavailable',
        statusCode: 401,
        error: 'Session expired. Please sign in again.',
        lastSuccessAt: null,
      };
    }

    if (res.ok) {
      const data = (await res.json()) as {
        records?: DrawRecord[];
        statusCode?: number | null;
        error?: string | null;
        lastSuccessAt?: number | null;
      };
      if (Array.isArray(data.records) && data.records.length > 0) {
        return {
          records: data.records,
          source: 'live-server',
          statusCode: data.statusCode ?? 200,
          error: null,
          lastSuccessAt: data.lastSuccessAt ?? Date.now(),
        };
      }

      // If proxy returned empty due to upstream block (e.g. Cloudflare 403), try direct browser fetch.
      const directResult = await fetchDirectFromBrowser(endpoint, deep);
      if (directResult.records.length > 0) {
        return directResult;
      }

      return {
        records: [],
        source: 'unavailable',
        statusCode: data.statusCode ?? directResult.statusCode,
        error:
          data.error ??
          directResult.error ??
          'Unable to reach WinGo live feed from this network.',
        lastSuccessAt: null,
      };
    }
  } catch {
    // Fall through to direct browser fetch.
  }

  return fetchDirectFromBrowser(endpoint, deep);
}

async function fetchDirectFromBrowser(
  endpoint: string,
  deep: boolean,
): Promise<FetchModeResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const pageSize = deep ? 100 : 30;
    const url = `${endpoint}?pageSize=${pageSize}&pageNo=1&ts=${Date.now()}`;
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {Accept: 'application/json, text/plain, */*'},
      cache: 'no-store',
    });

    if (!res.ok) {
      return {
        records: [],
        source: 'unavailable',
        statusCode: res.status,
        error: `Live feed returned HTTP ${res.status}`,
        lastSuccessAt: null,
      };
    }

    const json = await res.json();
    const records = parseDrawPayload(json);
    if (records.length === 0) {
      return {
        records: [],
        source: 'unavailable',
        statusCode: res.status,
        error: 'Live feed returned no valid draw items.',
        lastSuccessAt: null,
      };
    }

    return {
      records,
      source: 'live-browser',
      statusCode: res.status,
      error: null,
      lastSuccessAt: Date.now(),
    };
  } catch {
    return {
      records: [],
      source: 'unavailable',
      statusCode: null,
      error: 'Direct browser request blocked (CORS or firewall).',
      lastSuccessAt: null,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
