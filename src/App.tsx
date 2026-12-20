import {
  ExternalLink,
  Gamepad2,
  History,
  LogOut,
  Sparkles,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {GameOverlayPage} from './components/GameOverlayPage';
import {HistoryPage} from './components/HistoryPage';
import {ImportModal} from './components/ImportModal';
import {LoginPage} from './components/LoginPage';
import {PredictorPage} from './components/PredictorPage';
import {SyncToolbar} from './components/SyncToolbar';
import {fetchWinGoHistory} from './lib/wingoApi';
import {
  calculateLevelPlan,
  compareIssueDesc,
  computeBacktest,
  deriveColor,
  generateDemoDataset,
  getNextIssueNumber,
  getSecondsRemaining,
  mergeDrawRecords,
  OFFICIAL_ENDPOINTS,
  predictNextDraw,
} from './lib/wingoEngine';
import type {
  ActiveTab,
  AuthSession,
  DrawRecord,
  GameMode,
  LevelConfig,
  LivePredictionEntry,
  SessionLogEntry,
  SyncState,
} from './types/wingo';

const OWNER_TELEGRAM_URL = 'https://t.me/TOP_OWNER_ABIR_VAI';
const BRAND_LOGO_URL = 'https://i.ibb.co.com/MygXnkkh/file-000000000fbc8208b723c2450ce95058.png';
const BRAND_FALLBACK_URL = '/src/assets/images/arx_dragon_crest_1797754830026.jpg';

const STORAGE_KEYS = {
  mode: 'arx_orion_mode',
  horizon: 'arx_orion_horizon',
  levelConfig: 'arx_orion_level_config',
  activeLevel: 'arx_orion_active_level',
  sessionLog: 'arx_orion_session_log',
  gameUrl: 'arx_orion_game_url',
  liveHistory: 'arx_orion_live_history',
};

const DEFAULT_LEVEL_CONFIG: LevelConfig = {
  capital: 500,
  currency: '৳',
  baseStake: 10,
  strategy: 'martingale-2x',
  customMultiplier: 2.1,
  payoutRatio: 1.96,
  maxLevels: 5,
  targetProfit: 10,
  stopProfit: 200,
  stopLoss: 310,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export default function App() {
  // Session token stays strictly in React memory for security.
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('predictor');
  const [mode, setMode] = useState<GameMode>(() => readStorage(STORAGE_KEYS.mode, '30s'));
  const [horizon, setHorizon] = useState<number>(() => readStorage(STORAGE_KEYS.horizon, 1000));
  const [autoSync, setAutoSync] = useState(true);
  const [importOpen, setImportOpen] = useState(false);

  const [recordsByMode, setRecordsByMode] = useState<Record<GameMode, DrawRecord[]>>({
    '30s': [],
    '1m': [],
  });

  const [syncByMode, setSyncByMode] = useState<Record<GameMode, SyncState>>({
    '30s': {
      source: 'unavailable',
      lastSuccessAt: null,
      lastAttemptAt: null,
      statusCode: null,
      error: null,
      isSyncing: false,
      endpoint: OFFICIAL_ENDPOINTS['30s'],
    },
    '1m': {
      source: 'unavailable',
      lastSuccessAt: null,
      lastAttemptAt: null,
      statusCode: null,
      error: null,
      isSyncing: false,
      endpoint: OFFICIAL_ENDPOINTS['1m'],
    },
  });

  const [levelConfig, setLevelConfig] = useState<LevelConfig>(() => ({
    ...DEFAULT_LEVEL_CONFIG,
    ...readStorage<Partial<LevelConfig>>(STORAGE_KEYS.levelConfig, {}),
  }));
  const [activeLevel, setActiveLevel] = useState<number>(() =>
    readStorage<number>(STORAGE_KEYS.activeLevel, 1),
  );
  const [sessionLog, setSessionLog] = useState<SessionLogEntry[]>(() =>
    readStorage<SessionLogEntry[]>(STORAGE_KEYS.sessionLog, []),
  );
  const [gameUrl, setGameUrl] = useState<string>(() => readStorage(STORAGE_KEYS.gameUrl, ''));
  const [liveHistoryByMode, setLiveHistoryByMode] = useState<
    Record<GameMode, LivePredictionEntry[]>
  >(() => {
    const saved = readStorage<Partial<Record<GameMode, LivePredictionEntry[]>>>(
      STORAGE_KEYS.liveHistory,
      {},
    );
    return {
      '30s': Array.isArray(saved['30s']) ? saved['30s'] : [],
      '1m': Array.isArray(saved['1m']) ? saved['1m'] : [],
    };
  });

  const [clockTick, setClockTick] = useState(() => Date.now());
  const [winToast, setWinToast] = useState<{
    id: string;
    shortPeriod: string;
    status: 'win' | 'jackpot';
  } | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);
  const notifiedWinIssuesRef = useRef<Set<string>>(new Set());
  const inFlightRef = useRef<Record<GameMode, boolean>>({'30s': false, '1m': false});
  const syncByModeRef = useRef(syncByMode);
  syncByModeRef.current = syncByMode;
  const lastPeriodBucketRef = useRef<Record<GameMode, number>>({
    '30s': Math.floor(Date.now() / 30000),
    '1m': Math.floor(Date.now() / 60000),
  });

  useEffect(() => writeStorage(STORAGE_KEYS.mode, mode), [mode]);
  useEffect(() => writeStorage(STORAGE_KEYS.horizon, horizon), [horizon]);
  useEffect(() => writeStorage(STORAGE_KEYS.levelConfig, levelConfig), [levelConfig]);
  useEffect(() => writeStorage(STORAGE_KEYS.activeLevel, activeLevel), [activeLevel]);
  useEffect(() => writeStorage(STORAGE_KEYS.sessionLog, sessionLog), [sessionLog]);
  useEffect(() => writeStorage(STORAGE_KEYS.gameUrl, gameUrl), [gameUrl]);
  useEffect(
    () => writeStorage(STORAGE_KEYS.liveHistory, liveHistoryByMode),
    [liveHistoryByMode],
  );

  useEffect(() => {
    const id = window.setInterval(() => setClockTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const syncModeFeed = useCallback(
    async (targetMode: GameMode, deep: boolean = false) => {
      if (!session?.token || inFlightRef.current[targetMode]) return;
      inFlightRef.current[targetMode] = true;

      setSyncByMode((prev) => ({
        ...prev,
        [targetMode]: {...prev[targetMode], isSyncing: true},
      }));

      try {
        const result = await fetchWinGoHistory(targetMode, session.token, deep);
        if (result.statusCode === 401) {
          setSession(null);
          return;
        }

        if (result.records.length > 0) {
          setRecordsByMode((prev) => {
            const currentSource = syncByModeRef.current[targetMode].source;
            const base = currentSource === 'demo' ? [] : prev[targetMode];
            return {
              ...prev,
              [targetMode]: mergeDrawRecords(base, result.records, 1000),
            };
          });

          setSyncByMode((prev) => ({
            ...prev,
            [targetMode]: {
              ...prev[targetMode],
              source: result.source,
              lastSuccessAt: result.lastSuccessAt ?? Date.now(),
              lastAttemptAt: Date.now(),
              statusCode: result.statusCode,
              error: null,
              isSyncing: false,
            },
          }));
        } else {
          setSyncByMode((prev) => {
            const keepExisting =
              prev[targetMode].source === 'demo' || prev[targetMode].source === 'imported';
            return {
              ...prev,
              [targetMode]: {
                ...prev[targetMode],
                source: keepExisting ? prev[targetMode].source : 'unavailable',
                lastAttemptAt: Date.now(),
                statusCode: result.statusCode,
                error: result.error,
                isSyncing: false,
              },
            };
          });
        }
      } finally {
        inFlightRef.current[targetMode] = false;
      }
    },
    [session?.token],
  );

  const initialLoadedRef = useRef<Record<GameMode, boolean>>({'30s': false, '1m': false});
  useEffect(() => {
    if (!session?.token) {
      initialLoadedRef.current = {'30s': false, '1m': false};
      return;
    }
    if (!initialLoadedRef.current[mode]) {
      initialLoadedRef.current[mode] = true;
      void syncModeFeed(mode, true);
    }
  }, [session?.token, mode, syncModeFeed]);

  const activeSource = syncByMode[mode].source;
  useEffect(() => {
    if (!session?.token || !autoSync) return;
    if (activeSource === 'demo' || activeSource === 'imported') return;

    const interval = window.setInterval(() => {
      void syncModeFeed(mode, false);
    }, 2000);
    return () => window.clearInterval(interval);
  }, [session?.token, autoSync, mode, activeSource, syncModeFeed]);

  const handleLoadDemo = useCallback(() => {
    const periodMs = mode === '30s' ? 30000 : 60000;
    lastPeriodBucketRef.current[mode] = Math.floor(Date.now() / periodMs);
    const demoRecords = generateDemoDataset(mode, 1000);
    setRecordsByMode((prev) => ({...prev, [mode]: demoRecords}));
    setSyncByMode((prev) => ({
      ...prev,
      [mode]: {
        ...prev[mode],
        source: 'demo',
        lastSuccessAt: Date.now(),
        lastAttemptAt: Date.now(),
        statusCode: null,
        error: null,
        isSyncing: false,
      },
    }));
  }, [mode]);

  const handleImportRecords = useCallback(
    (incoming: DrawRecord[]) => {
      setRecordsByMode((prev) => {
        const currentSource = syncByModeRef.current[mode].source;
        const base = currentSource === 'demo' ? [] : prev[mode];
        return {...prev, [mode]: mergeDrawRecords(base, incoming, 1000)};
      });
      setSyncByMode((prev) => ({
        ...prev,
        [mode]: {
          ...prev[mode],
          source: 'imported',
          lastSuccessAt: Date.now(),
          lastAttemptAt: Date.now(),
          statusCode: null,
          error: null,
          isSyncing: false,
        },
      }));
    },
    [mode],
  );

  const handleForceSync = useCallback(() => {
    setSyncByMode((prev) => ({
      ...prev,
      [mode]: {
        ...prev[mode],
        source: prev[mode].source === 'demo' ? 'unavailable' : prev[mode].source,
      },
    }));
    void syncModeFeed(mode, true);
  }, [mode, syncModeFeed]);

  const handleLogout = async () => {
    if (session?.token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: {Authorization: `Bearer ${session.token}`},
        });
      } catch {
        // ignore network errors on logout
      }
    }
    setSession(null);
  };

  const activeRecords = recordsByMode[mode];
  const activeSync = syncByMode[mode];
  const {remaining: countdown, periodSeconds} = getSecondsRemaining(mode, clockTick);

  const prediction = useMemo(
    () => predictNextDraw(mode, activeRecords, horizon),
    [mode, activeRecords, horizon],
  );

  // Immediately record active prediction as WAITING and auto-resolve against API JSON draws.
  useEffect(() => {
    if (!session || (activeRecords.length === 0 && !prediction)) return;

    const recordMap = new Map<string, DrawRecord>();
    for (const rec of activeRecords) {
      recordMap.set(rec.issueNumber, rec);
    }

    setLiveHistoryByMode((prev) => {
      const current = prev[mode];
      let changed = false;
      const now = Date.now();

      const updated = current.map((entry) => {
        if (entry.status !== 'waiting') return entry;
        const actual = recordMap.get(entry.issueNumber);
        if (!actual) return entry;
        changed = true;
        const status: LivePredictionEntry['status'] = entry.predictedNumbers.includes(
          actual.number,
        )
          ? 'jackpot'
          : entry.predictedSize === actual.size
            ? 'win'
            : 'loss';
        return {
          ...entry,
          status,
          actualNumber: actual.number,
          actualSize: actual.size,
          actualColor: actual.color,
          resolvedAt: now,
        };
      });

      if (prediction && !recordMap.has(prediction.nextIssue)) {
        const exists = updated.some((e) => e.issueNumber === prediction.nextIssue);
        if (!exists) {
          changed = true;
          updated.unshift({
            issueNumber: prediction.nextIssue,
            mode,
            predictedSize: prediction.predictedSize,
            predictedNumbers: prediction.predictedNumbers,
            status: 'waiting',
            actualNumber: null,
            actualSize: null,
            actualColor: null,
            createdAt: now,
            resolvedAt: null,
          });
        }
      }

      if (!changed) return prev;

      const sorted = [...updated]
        .sort((a, b) => compareIssueDesc(a.issueNumber, b.issueNumber))
        .slice(0, 200);

      return {...prev, [mode]: sorted};
    });
  }, [session, mode, activeRecords, prediction]);

  // Show a compact bottom notification (e.g. "282 WIN") when a live prediction hits WIN or JACKPOT.
  useEffect(() => {
    if (!session) return;
    const now = Date.now();
    const list = liveHistoryByMode[mode];
    const newlyWon = list.find(
      (entry) =>
        (entry.status === 'win' || entry.status === 'jackpot') &&
        entry.resolvedAt !== null &&
        now - entry.resolvedAt < 6000 &&
        !notifiedWinIssuesRef.current.has(`${mode}:${entry.issueNumber}`),
    );
    if (!newlyWon) return;

    notifiedWinIssuesRef.current.add(`${mode}:${newlyWon.issueNumber}`);
    setWinToast({
      id: `${mode}:${newlyWon.issueNumber}-${now}`,
      shortPeriod: newlyWon.issueNumber.slice(-3),
      status: newlyWon.status === 'jackpot' ? 'jackpot' : 'win',
    });
  }, [session, mode, liveHistoryByMode]);

  useEffect(() => {
    if (!winToast) return;
    const timer = window.setTimeout(() => setWinToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [winToast]);

  // In demo simulation mode, roll forward one new draw on each period boundary.
  useEffect(() => {
    if (!session || activeSource !== 'demo') return;
    const periodMs = mode === '30s' ? 30000 : 60000;
    const bucket = Math.floor(clockTick / periodMs);
    if (bucket <= lastPeriodBucketRef.current[mode]) return;
    lastPeriodBucketRef.current[mode] = bucket;

    setRecordsByMode((prev) => {
      const list = prev[mode];
      if (list.length === 0) return prev;
      const latest = list[0];
      const nextIssue = getNextIssueNumber(latest.issueNumber);
      const nextNum = Math.floor(Math.random() * 10);
      const {color, hasViolet} = deriveColor(nextNum);
      const nextDraw: DrawRecord = {
        issueNumber: nextIssue,
        number: nextNum,
        size: nextNum >= 5 ? 'Big' : 'Small',
        color,
        hasViolet,
        fetchedAt: Date.now(),
      };
      return {
        ...prev,
        [mode]: mergeDrawRecords(list, [nextDraw], 1000),
      };
    });
  }, [clockTick, mode, activeSource, session]);

  const backtest = useMemo(
    () => computeBacktest(mode, activeRecords, horizon, 100),
    [mode, activeRecords, horizon],
  );

  const levelRows = useMemo(() => calculateLevelPlan(levelConfig), [levelConfig]);
  const safeActiveLevel = Math.min(Math.max(1, activeLevel), levelConfig.maxLevels);
  const activeLevelRow =
    levelRows.find((r) => r.level === safeActiveLevel) ?? levelRows[0] ?? null;

  const sessionPnl = useMemo(
    () =>
      Math.round(sessionLog.reduce((acc, entry) => acc + entry.delta, 0) * 100) / 100,
    [sessionLog],
  );

  const handleRecordOutcome = useCallback(
    (outcome: 'win' | 'loss') => {
      const stake = activeLevelRow?.stake ?? levelConfig.baseStake;
      const delta =
        outcome === 'win'
          ? Math.round((stake * levelConfig.payoutRatio - stake) * 100) / 100
          : -stake;
      const newBalance = Math.round((levelConfig.capital + sessionPnl + delta) * 100) / 100;

      const entry: SessionLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        mode,
        issueNumber: prediction?.nextIssue ?? 'manual',
        level: safeActiveLevel,
        stake,
        outcome,
        delta,
        balanceAfter: newBalance,
      };
      setSessionLog((prev) => [...prev, entry]);
      setActiveLevel(
        outcome === 'win'
          ? 1
          : Math.min(levelConfig.maxLevels, safeActiveLevel + 1),
      );
    },
    [activeLevelRow, levelConfig, mode, prediction?.nextIssue, safeActiveLevel, sessionPnl],
  );

  const handleResetSession = useCallback(() => {
    setSessionLog([]);
    setActiveLevel(1);
  }, []);

  const handleOpenImport = useCallback(() => setImportOpen(true), []);
  const handleGoToPredictor = useCallback(() => setActiveTab('predictor'), []);
  const handleGoToOverlay = useCallback(() => setActiveTab('game'), []);
  const handleGoToHistory = useCallback(() => setActiveTab('history'), []);
  const handleToggleAutoSync = useCallback(() => setAutoSync((v) => !v), []);

  if (!session) {
    return <LoginPage onSuccess={setSession} />;
  }

  const navItems: {id: ActiveTab; label: string; Icon: typeof Sparkles}[] = [
    {id: 'predictor', label: 'Predict', Icon: Sparkles},
    {id: 'game', label: 'Game', Icon: Gamepad2},
    {id: 'history', label: 'History', Icon: History},
  ];

  const isGameTab = activeTab === 'game';

  return (
    <div className="relative min-h-screen text-[#F8FAFC] flex flex-col">
      {/* GPU-pinned ambient gradient backdrop (zero repaint during scroll) */}
      <div aria-hidden="true" className="arx-ambient-fixed" />

      {/* Hide top chrome on Game page so ONLY iframe + overlay + bottom dock remain */}
      {!isGameTab && (
        <>
          <header className="sticky top-0 z-30 border-b border-white/[0.1] bg-[#05090B]/85 backdrop-blur-md gpu-layer">
            <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
              <button
                type="button"
                onClick={handleGoToPredictor}
                className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer">
                <span className="h-8 w-8 rounded-lg p-[1.5px] bg-gradient-to-br from-[#2EE6B8] to-[#FF3B5C] shrink-0 overflow-hidden">
                  <img
                    src={logoFailed ? BRAND_FALLBACK_URL : BRAND_LOGO_URL}
                    alt="ARX ORION"
                    referrerPolicy="no-referrer"
                    decoding="async"
                    onError={() => setLogoFailed(true)}
                    className="h-full w-full rounded-[6px] object-cover bg-[#05090B]"
                  />
                </span>
                <span className="text-base sm:text-lg text-gold-gradient amon-display">
                  ARX ORION WINGO AI
                </span>
              </button>

              <div className="hidden sm:flex items-center gap-4 text-xs whitespace-nowrap shrink-0">
                <span className="text-slate-300 font-medium truncate max-w-[160px]">
                  {session.username}
                </span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <a
                  href={OWNER_TELEGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#2EE6B8] transition-colors">
                  <span>t.me/TOP_OWNER_ABIR_VAI</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-white/[0.14] bg-white/[0.05] hover:bg-white/[0.12] text-xs font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </header>

          <SyncToolbar
            mode={mode}
            onModeChange={setMode}
            syncState={activeSync}
            recordCount={activeRecords.length}
            countdown={countdown}
            onForceSync={handleForceSync}
            onLoadDemo={handleLoadDemo}
            onOpenImport={handleOpenImport}
            autoSync={autoSync}
            onToggleAutoSync={handleToggleAutoSync}
          />
        </>
      )}

      {/* 3 Separate Pages — Game iframe stays mounted in DOM with ZERO reload on tab switch */}
      <GameOverlayPage
        isActive={isGameTab}
        mode={mode}
        prediction={prediction}
        countdown={countdown}
        activeLevelRow={activeLevelRow}
        activeLevel={safeActiveLevel}
        maxLevels={levelConfig.maxLevels}
        currency={levelConfig.currency}
        gameUrl={gameUrl}
        onGameUrlChange={setGameUrl}
        onModeChange={setMode}
      />

      {!isGameTab && (
        <>
          <main className="relative z-10 flex-1 pb-24">
            {activeTab === 'predictor' && (
              <PredictorPage
                mode={mode}
                records={activeRecords}
                prediction={prediction}
                backtest={backtest}
                syncState={activeSync}
                countdown={countdown}
                periodSeconds={periodSeconds}
                horizon={horizon}
                onHorizonChange={setHorizon}
                levelConfig={levelConfig}
                onLevelConfigChange={setLevelConfig}
                levelRows={levelRows}
                activeLevel={safeActiveLevel}
                onSelectActiveLevel={setActiveLevel}
                sessionPnl={sessionPnl}
                onRecordOutcome={handleRecordOutcome}
                onResetSession={handleResetSession}
                onForceSync={handleForceSync}
                onLoadDemo={handleLoadDemo}
                onOpenImport={handleOpenImport}
                onGoToOverlay={handleGoToOverlay}
                onGoToHistory={handleGoToHistory}
              />
            )}

            {activeTab === 'history' && (
              <HistoryPage
                records={activeRecords}
                backtest={backtest}
                liveEntries={liveHistoryByMode[mode]}
              />
            )}
          </main>

          <footer className="relative z-10 pb-24 px-4 sm:px-6 lg:px-8">
            <div className="max-w-[1400px] mx-auto border-t border-white/[0.08] pt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
              <span className="font-semibold text-gold-gradient amon-display">
                ARX ORION WINGO AI
              </span>
              <a
                href={OWNER_TELEGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#2EE6B8] hover:text-white transition-colors">
                <span>Owner: t.me/TOP_OWNER_ABIR_VAI</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            </div>
          </footer>
        </>
      )}

      {/* Compact Bottom WIN / JACKPOT Notification (e.g. "282 WIN") */}
      {winToast && (
        <div
          key={winToast.id}
          role="status"
          aria-live="polite"
          className={`fixed ${
            isGameTab ? 'bottom-[62px]' : 'bottom-[78px]'
          } left-1/2 z-50 pointer-events-none win-toast-pill px-4 py-1.5 rounded-full backdrop-blur-xl flex items-center gap-2 border shadow-[0_12px_30px_-8px_rgba(0,0,0,0.85)] whitespace-nowrap ${
            winToast.status === 'jackpot'
              ? 'bg-[#081515]/92 border-[#FF3B5C]/70'
              : 'bg-[#071A16]/92 border-[#2EE6B8]/65'
          }`}>
          <span className="font-mono text-xs font-extrabold text-white tabular-nums">
            {winToast.shortPeriod}
          </span>
          <span
            className={`text-xs font-black tracking-[0.12em] uppercase ${
              winToast.status === 'jackpot' ? 'text-gold-gradient' : 'text-[#2EE6B8]'
            }`}>
            {winToast.status === 'jackpot' ? 'JACKPOT' : 'WIN'}
          </span>
        </div>
      )}

      {/* Bottom Navigation Dock — flush compact bar on Game tab so betting buttons stay 100% clear */}
      {isGameTab ? (
        <nav
          aria-label="Bottom Page Navigation"
          style={{paddingBottom: 'env(safe-area-inset-bottom, 0px)'}}
          className="fixed bottom-0 inset-x-0 z-40 bg-[#05090B]/96 backdrop-blur-md border-t border-white/[0.12] gpu-layer">
          <div className="max-w-[460px] mx-auto h-[52px] px-2 grid grid-cols-3 gap-1.5 items-center">
            {navItems.map(({id, label, Icon}) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`h-9 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'btn-mint-red'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}>
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      ) : (
        <nav
          aria-label="Bottom Page Navigation"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-[420px]">
          <div className="glass-dock rounded-2xl p-1.5 grid grid-cols-3 gap-1.5">
            {navItems.map(({id, label, Icon}) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`h-12 rounded-xl flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'btn-mint-red'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                  }`}>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <ImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={handleImportRecords}
      />
    </div>
  );
}
