import {AlertTriangle, ArrowRight, History, RotateCcw} from 'lucide-react';
import {memo, useMemo, useState} from 'react';
import {computeDigitStats, getColorLabel} from '../lib/wingoEngine';
import type {
  BacktestStats,
  DrawColor,
  DrawRecord,
  GameMode,
  LevelConfig,
  LevelRow,
  PredictionResult,
  SyncState,
} from '../types/wingo';
import {NumberOrb} from './NumberOrb';

interface PredictorPageProps {
  mode: GameMode;
  records: DrawRecord[];
  prediction: PredictionResult | null;
  backtest: BacktestStats;
  syncState: SyncState;
  countdown: number;
  periodSeconds: number;
  horizon: number;
  onHorizonChange: (h: number) => void;
  levelConfig: LevelConfig;
  onLevelConfigChange: (next: LevelConfig) => void;
  levelRows: LevelRow[];
  activeLevel: number;
  onSelectActiveLevel: (level: number) => void;
  sessionPnl: number;
  onRecordOutcome: (outcome: 'win' | 'loss') => void;
  onResetSession: () => void;
  onForceSync: () => void;
  onLoadDemo: () => void;
  onOpenImport: () => void;
  onGoToOverlay: () => void;
  onGoToHistory: () => void;
}

const HERO_GLASS_BG = '/src/assets/images/mint_red_glass_hero_1797748107049.jpg';
const BRAND_LOGO_URL = 'https://i.ibb.co.com/MygXnkkh/file-000000000fbc8208b723c2450ce95058.png';
const BRAND_FALLBACK_URL = '/src/assets/images/arx_dragon_crest_1797754830026.jpg';
const CURRENCIES: LevelConfig['currency'][] = ['৳', '₹', '$', 'USDT'];

function colorTextClass(color: DrawColor): string {
  switch (color) {
    case 'green-violet':
    case 'red-violet':
      return 'text-violet-300';
    case 'green':
      return 'text-[#2EE6B8]';
    case 'red':
      return 'text-[#FF5C77]';
  }
}

export const PredictorPage = memo(function PredictorPage({
  mode,
  records,
  prediction,
  backtest,
  syncState,
  countdown,
  periodSeconds,
  horizon,
  onHorizonChange,
  levelConfig,
  onLevelConfigChange,
  levelRows,
  activeLevel,
  onSelectActiveLevel,
  sessionPnl,
  onRecordOutcome,
  onResetSession,
  onForceSync,
  onLoadDemo,
  onOpenImport,
  onGoToOverlay,
  onGoToHistory,
}: PredictorPageProps) {
  const [hoveredDigit, setHoveredDigit] = useState<number | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);

  const analysisSlice = useMemo(
    () => records.slice(0, Math.min(horizon, records.length)),
    [records, horizon],
  );
  const digitStats = useMemo(() => computeDigitStats(analysisSlice), [analysisSlice]);
  const maxDigitCount = useMemo(
    () => Math.max(1, ...digitStats.map((d) => d.count)),
    [digitStats],
  );

  const sizeBalance = useMemo(() => {
    const total = analysisSlice.length;
    if (total === 0) return {bigPct: 50, smallPct: 50, bigCount: 0, smallCount: 0};
    const bigCount = analysisSlice.filter((r) => r.size === 'Big').length;
    const smallCount = total - bigCount;
    const bigPct = Math.round((bigCount / total) * 100);
    return {bigPct, smallPct: 100 - bigPct, bigCount, smallCount};
  }, [analysisSlice]);

  const roadmapRecords = useMemo(() => records.slice(0, 40).reverse(), [records]);
  const roadmapCounts = useMemo(() => {
    let big = 0;
    let small = 0;
    let violet = 0;
    for (const r of roadmapRecords) {
      if (r.size === 'Big') big++;
      else small++;
      if (r.hasViolet) violet++;
    }
    return {big, small, violet};
  }, [roadmapRecords]);

  const fiveBetRows = levelRows.slice(0, 5);
  const activeLevelRow = levelRows.find((r) => r.level === activeLevel) ?? levelRows[0];
  const fiveLevelTotalRisk = fiveBetRows[fiveBetRows.length - 1]?.cumulativeRisk ?? 0;
  const latestDraw = records[0] ?? null;

  const progressPct = Math.max(
    0,
    Math.min(100, ((periodSeconds - countdown) / periodSeconds) * 100),
  );
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - countdown / Math.max(1, periodSeconds));

  const isBigSignal = prediction?.predictedSize === 'Big';
  const predictedDigitSet = useMemo(
    () => new Set(prediction?.predictedNumbers ?? []),
    [prediction?.predictedNumbers],
  );
  const inspectedDigit =
    hoveredDigit !== null
      ? digitStats.find((d) => d.digit === hoveredDigit) ?? null
      : null;

  if (records.length === 0) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="glass-hero-vault rounded-3xl p-8 sm:p-12 max-w-2xl mx-auto">
          <div className="flex items-start gap-4">
            <AlertTriangle className="h-6 w-6 text-[#FF5C77] shrink-0 mt-0.5" />
            <div>
              <h1
                className="text-2xl font-bold text-white tracking-tight"
                style={{fontFamily: 'var(--font-display)'}}>
                Connecting to WinGo {mode.toUpperCase()}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                {syncState.error
                  ? `Live feed returned: ${syncState.error}.`
                  : 'Syncing live WinGo draws...'}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onForceSync}
                  disabled={syncState.isSyncing}
                  className="px-5 py-2.5 rounded-xl btn-mint-red text-sm disabled:opacity-60 cursor-pointer whitespace-nowrap">
                  {syncState.isSyncing ? 'Retrying...' : 'Retry Live'}
                </button>
                <button
                  type="button"
                  onClick={onLoadDemo}
                  className="px-5 py-2.5 rounded-xl glass-sub hover:bg-white/[0.1] text-white text-sm font-medium cursor-pointer whitespace-nowrap">
                  Load Demo 1,000
                </button>
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="px-5 py-2.5 rounded-xl border border-white/[0.14] hover:bg-white/[0.06] text-slate-200 text-sm font-medium cursor-pointer whitespace-nowrap">
                  Import JSON
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Luxury Mint Red 3D Glass Hero Forecast Vault */}
      <section className="glass-hero-vault rounded-[30px] overflow-hidden">
        {/* Subtle Glass Texture Backdrop with Measured Scrim */}
        <img
          src={HERO_GLASS_BG}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover opacity-[0.16] mix-blend-screen"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#041411]/80 via-[#070B10]/72 to-[#22070F]/82"
        />

        <div className="relative z-10">
          {/* Header Row */}
          <div className="px-5 sm:px-7 py-4 border-b border-white/[0.1] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative h-9 w-9 rounded-xl p-[1.5px] bg-gradient-to-br from-[#2EE6B8] via-[#B8FFF0]/70 to-[#FF3B5C] shadow-[0_0_16px_rgba(46,230,184,0.3)] shrink-0">
                <img
                  src={logoFailed ? BRAND_FALLBACK_URL : BRAND_LOGO_URL}
                  alt="ARX ORION AI Logo"
                  referrerPolicy="no-referrer"
                  decoding="async"
                  onError={() => setLogoFailed(true)}
                  className="h-full w-full rounded-[10px] object-cover bg-[#050A0E]"
                />
              </div>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <h1 className="text-base sm:text-lg text-gold-gradient amon-display whitespace-nowrap">
                  Live Predictor · {mode.toUpperCase()}
                </h1>
                <span className="text-xs font-mono text-slate-300/80 tabular-nums whitespace-nowrap">
                  Period #{prediction?.nextIssue ?? '—'}
                </span>
              </div>
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-black/45 border border-white/[0.1]">
              {[50, 200, 500, 1000].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => onHorizonChange(h)}
                  className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-mono tabular-nums font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    horizon === h
                      ? 'bg-[#2EE6B8] text-[#05110F]'
                      : 'text-slate-300 hover:text-white'
                  }`}>
                  {h}
                </button>
              ))}
            </div>
          </div>

          {/* Precision Countdown Progress Line (GPU scaleX — zero layout reflow) */}
          <div className="h-[3px] w-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full w-full origin-left bg-gradient-to-r from-[#2EE6B8] via-[#B8FFF0] to-[#FF3B5C] transition-transform duration-500 ease-linear will-change-transform"
              style={{transform: `scaleX(${progressPct / 100})`}}
            />
          </div>

          {/* Main 3-Zone Hero Forecast Grid */}
          <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Zone 1: Monumental Big / Small Signal + Radial Timer */}
            <div className="lg:col-span-5 space-y-5 text-center lg:text-left">
              <div>
                <div className="text-[11px] font-mono text-slate-300/80 tracking-[0.2em] uppercase">
                  Next Signal
                </div>
                <div className="mt-2 flex items-baseline justify-center lg:justify-start gap-4">
                  <span
                    className={`text-6xl sm:text-7xl amon-display leading-none ${
                      isBigSignal
                        ? 'text-red-gradient signal-glow-red'
                        : 'text-mint-gradient signal-glow-mint'
                    }`}>
                    {prediction?.predictedSize ?? '—'}
                  </span>
                  <span className="text-3xl sm:text-4xl font-mono font-extrabold text-white tabular-nums">
                    {prediction?.sizeProbability ?? 0}%
                  </span>
                </div>

                {/* Slim Signal Probability Bar */}
                <div className="mt-4 max-w-xs mx-auto lg:mx-0">
                  <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full w-full origin-left rounded-full transition-transform duration-500 will-change-transform ${
                        isBigSignal
                          ? 'bg-gradient-to-r from-[#FF3B5C] to-[#FF9EB0]'
                          : 'bg-gradient-to-r from-[#00B894] to-[#7DF5D6]'
                      }`}
                      style={{transform: `scaleX(${(prediction?.sizeProbability ?? 0) / 100})`}}
                    />
                  </div>
                </div>
              </div>

              {/* Radial SVG Countdown + Active Bet Readout */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-5 pt-1">
                <div className="flex items-center gap-3">
                  <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
                    <svg
                      viewBox="0 0 64 64"
                      className="h-16 w-16 -rotate-90"
                      aria-hidden="true">
                      <defs>
                        <linearGradient id="arxRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#2EE6B8" />
                          <stop offset="100%" stopColor="#FF3B5C" />
                        </linearGradient>
                      </defs>
                      <circle
                        cx="32"
                        cy="32"
                        r={ringRadius}
                        fill="rgba(0,0,0,0.32)"
                        stroke="rgba(255,255,255,0.1)"
                        strokeWidth="4"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r={ringRadius}
                        fill="none"
                        stroke="url(#arxRingGrad)"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        className="transition-all duration-500 ease-linear"
                      />
                    </svg>
                    <span className="absolute font-mono text-sm font-extrabold text-white tabular-nums">
                      {String(countdown).padStart(2, '0')}s
                    </span>
                  </div>
                  <div className="text-left">
                    <div className="text-[11px] text-slate-400">Countdown</div>
                    <div className="font-mono text-base font-bold text-[#2EE6B8] tabular-nums">
                      00:{String(countdown).padStart(2, '0')}
                    </div>
                  </div>
                </div>

                {activeLevelRow && (
                  <div className="h-10 w-px bg-white/[0.1] hidden sm:block" aria-hidden="true" />
                )}

                {activeLevelRow && (
                  <div className="text-left">
                    <div className="text-[11px] text-slate-400">
                      Bet Level {activeLevel}
                    </div>
                    <div className="font-mono text-lg font-extrabold text-[#FF5C77] tabular-nums">
                      {levelConfig.currency}
                      {activeLevelRow.stake.toLocaleString()}
                    </div>
                    <div className="font-mono text-[11px] text-[#2EE6B8] tabular-nums">
                      +{levelConfig.currency}
                      {activeLevelRow.netProfitOnWin.toLocaleString()} profit
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Zone 2: Dual Sculpted 3D Ball Pedestals */}
            <div className="lg:col-span-4 lg:border-l lg:border-white/[0.1] lg:pl-8">
              <div className="grid grid-cols-2 gap-4">
                {(prediction?.predictedNumbers ?? [0, 5]).map((digit, idx) => {
                  const stat = digitStats.find((d) => d.digit === digit);
                  const scoreEntry = prediction?.numberScores.find((n) => n.digit === digit);
                  const digitIsBig = digit >= 5;
                  return (
                    <div
                      key={`${digit}-${idx}`}
                      className="glass-sub glass-lift rounded-2xl p-4 flex flex-col items-center text-center">
                      <div className="w-full flex items-center justify-between text-[11px] mb-2">
                        <span className="text-slate-300 font-medium">
                          {idx === 0 ? 'Pick 1' : 'Pick 2'}
                        </span>
                        <span className="font-mono font-bold text-[#2EE6B8] tabular-nums">
                          {scoreEntry?.score ?? 0}%
                        </span>
                      </div>

                      <div
                        className={`p-3 rounded-full ${
                          digitIsBig ? 'ball-pedestal-red' : 'ball-pedestal-mint'
                        }`}>
                        <NumberOrb digit={digit} color={stat?.color} size="xl" />
                      </div>

                      <div className="mt-2.5 text-sm font-bold text-white">
                        {digitIsBig ? 'Big' : 'Small'}
                      </div>
                      <div className={`text-[11px] font-medium ${colorTextClass(stat?.color ?? 'green')}`}>
                        {getColorLabel(stat?.color ?? 'green')}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Zone 3: Primary Actions + Live Big/Small Ratio */}
            <div className="lg:col-span-3 lg:border-l lg:border-white/[0.1] lg:pl-8 flex flex-col gap-3">
              <button
                type="button"
                onClick={onGoToOverlay}
                className="w-full py-3.5 px-4 rounded-xl btn-mint-red text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap">
                <span>Open Game Overlay</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={onGoToHistory}
                className="w-full py-3.5 px-4 rounded-xl glass-sub hover:bg-white/[0.1] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap">
                <History className="h-4 w-4 shrink-0 text-[#2EE6B8]" />
                <span>View History</span>
              </button>

              <div className="pt-2">
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1.5">
                  <span className="text-[#FF5C77] font-semibold">
                    Big {sizeBalance.bigPct}%
                  </span>
                  <span className="text-slate-400">{analysisSlice.length}</span>
                  <span className="text-[#2EE6B8] font-semibold">
                    Small {sizeBalance.smallPct}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full overflow-hidden flex bg-black/50">
                  <div
                    className="h-full bg-gradient-to-r from-[#E11D48] to-[#FF5C77] transition-all duration-500"
                    style={{width: `${sizeBalance.bigPct}%`}}
                  />
                  <div
                    className="h-full bg-gradient-to-r from-[#059669] to-[#2EE6B8] transition-all duration-500"
                    style={{width: `${sizeBalance.smallPct}%`}}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Quiet Hairline Latest Result Strip */}
          {latestDraw && (
            <div className="px-5 sm:px-7 py-3 border-t border-white/[0.08] bg-black/25 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <span className="text-slate-400">Latest Result</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  #{latestDraw.issueNumber.slice(-7)}
                </span>
                <NumberOrb digit={latestDraw.number} color={latestDraw.color} size="xs" />
                <span
                  className={`font-bold ${
                    latestDraw.size === 'Big' ? 'text-[#FF5C77]' : 'text-[#2EE6B8]'
                  }`}>
                  {latestDraw.size}
                </span>
              </div>

              {prediction && (
                <div className="flex items-center gap-3 text-slate-300 font-mono tabular-nums">
                  <span>
                    Size Run:{' '}
                    <strong
                      className={
                        prediction.currentSizeStreak.size === 'Big'
                          ? 'text-[#FF5C77]'
                          : 'text-[#2EE6B8]'
                      }>
                      {prediction.currentSizeStreak.length}x {prediction.currentSizeStreak.size}
                    </strong>
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span>
                    Color:{' '}
                    <strong
                      className={
                        prediction.currentColorStreak.color === 'Green'
                          ? 'text-[#2EE6B8]'
                          : 'text-[#FF5C77]'
                      }>
                      {prediction.currentColorStreak.length}x {prediction.currentColorStreak.color}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Upgraded 5-Bet 2x Profit System */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-base font-bold text-gold-gradient amon-display whitespace-nowrap">
              5-Bet 2x System
            </h2>
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-400">
              <span>
                Risk{' '}
                <strong className="text-slate-200">
                  {levelConfig.currency}
                  {fiveLevelTotalRisk.toLocaleString()}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span
                className={`font-bold ${
                  sessionPnl >= 0 ? 'text-[#2EE6B8]' : 'text-[#FF4D6A]'
                }`}>
                PnL {sessionPnl >= 0 ? '+' : ''}
                {levelConfig.currency}
                {sessionPnl.toFixed(0)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Currency Switcher */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-black/40 border border-white/[0.1]">
              {CURRENCIES.map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => onLevelConfigChange({...levelConfig, currency: cur})}
                  className={`px-2 py-1 rounded-md text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                    levelConfig.currency === cur
                      ? 'bg-white/[0.16] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}>
                  {cur}
                </button>
              ))}
            </div>

            {/* Base Stake Presets */}
            <div className="inline-flex items-center gap-1">
              {[10, 50, 100, 500].map((base) => (
                <button
                  key={base}
                  type="button"
                  onClick={() =>
                    onLevelConfigChange({
                      ...levelConfig,
                      strategy: 'martingale-2x',
                      baseStake: base,
                      maxLevels: 5,
                      capital: base * 31,
                    })
                  }
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    levelConfig.baseStake === base
                      ? 'bg-[#2EE6B8] text-[#05110F]'
                      : 'bg-white/[0.06] text-slate-300 hover:text-white'
                  }`}>
                  {levelConfig.currency}
                  {base}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 pl-1">
              <button
                type="button"
                onClick={() => onRecordOutcome('win')}
                className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#059669] to-[#2EE6B8] text-[#041410] text-xs font-extrabold cursor-pointer whitespace-nowrap">
                WIN
              </button>
              <button
                type="button"
                onClick={() => onRecordOutcome('loss')}
                className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#E11D48] to-[#FF3B5C] text-white text-xs font-extrabold cursor-pointer whitespace-nowrap">
                LOSS
              </button>
              <button
                type="button"
                onClick={onResetSession}
                aria-label="Reset session"
                className="p-2 rounded-lg border border-white/[0.12] text-slate-300 hover:text-white hover:bg-white/[0.06] cursor-pointer">
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {fiveBetRows.map((row) => {
            const isActive = row.level === activeLevel;
            return (
              <button
                key={row.level}
                type="button"
                onClick={() => onSelectActiveLevel(row.level)}
                className={`text-left rounded-2xl p-4 glass-lift cursor-pointer transition-all ${
                  isActive
                    ? 'bg-gradient-to-br from-[#2EE6B8]/24 via-[#0B1718]/75 to-[#FF3B5C]/24 border border-[#2EE6B8]/80 shadow-[0_14px_34px_-12px_rgba(46,230,184,0.45)]'
                    : 'glass-sub hover:bg-white/[0.08]'
                }`}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-200">Bet {row.level}</span>
                  <span
                    className={`font-mono ${
                      isActive ? 'text-[#2EE6B8] font-bold' : 'text-slate-500'
                    }`}>
                    {isActive ? 'Active' : `${Math.pow(2, row.level - 1)}x`}
                  </span>
                </div>
                <div className="mt-2.5 text-2xl font-mono font-extrabold text-white tabular-nums">
                  {levelConfig.currency}
                  {row.stake.toLocaleString()}
                </div>
                <div className="mt-2 pt-2 border-t border-white/[0.08] flex items-center justify-between text-[11px] font-mono tabular-nums">
                  <span className="text-slate-400">
                    Σ{row.cumulativeRisk.toLocaleString()}
                  </span>
                  <span className="text-[#2EE6B8] font-bold">
                    +{row.netProfitOnWin.toLocaleString()}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Precision 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>WIN Rate</span>
            <span className="font-mono tabular-nums text-slate-300">
              {backtest.sizeWins}/{backtest.totalEvaluated}
            </span>
          </div>
          <div className="mt-2 text-3xl font-mono font-extrabold text-[#2EE6B8] tabular-nums">
            {backtest.sizeAccuracy}%
          </div>
          <div className="mt-3 h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#059669] to-[#2EE6B8]"
              style={{width: `${Math.min(100, backtest.sizeAccuracy)}%`}}
            />
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>JACKPOT Rate</span>
            <span className="font-mono tabular-nums text-slate-300">
              {backtest.numberHits} hits
            </span>
          </div>
          <div className="mt-2 text-3xl font-mono font-extrabold text-gold-gradient tabular-nums">
            {backtest.numberAccuracy}%
          </div>
          <div className="mt-3 h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#2EE6B8] to-[#FF3B5C]"
              style={{width: `${Math.min(100, backtest.numberAccuracy * 2.5)}%`}}
            />
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between">
          <div className="text-xs text-slate-400">Current Streak</div>
          <div
            className={`mt-2 text-3xl font-mono font-extrabold tabular-nums ${
              backtest.currentStreak.type === 'Win' ? 'text-[#2EE6B8]' : 'text-[#FF4D6A]'
            }`}>
            {backtest.currentStreak.count}x {backtest.currentStreak.type}
          </div>
          <div className="mt-3 text-[11px] font-mono text-slate-400 tabular-nums">
            Best Win: {backtest.maxWinStreak}x
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between">
          <div className="text-xs text-slate-400">Max Loss Streak</div>
          <div className="mt-2 text-3xl font-mono font-extrabold text-white tabular-nums">
            {backtest.maxLossStreak}
          </div>
          <div
            className={`mt-3 text-[11px] font-mono tabular-nums ${
              backtest.maxLossStreak <= 5 ? 'text-[#2EE6B8]' : 'text-[#FF5C77]'
            }`}>
            {backtest.maxLossStreak <= 5 ? 'Within 5-Bet plan' : 'Exceeds 5-Bet plan'}
          </div>
        </div>
      </section>

      {/* Balanced 3D Ball Analytics Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive 0–9 Digit Frequency Chart */}
        <div className="lg:col-span-6 glass-panel rounded-3xl p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <h2
              className="text-sm font-bold text-white"
              style={{fontFamily: 'var(--font-display)'}}>
              Digit Frequency (0–9)
            </h2>
            <div className="text-[11px] font-mono tabular-nums text-slate-400">
              {inspectedDigit ? (
                <>
                  <span className="text-white font-bold">#{inspectedDigit.digit}</span>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span className="text-[#2EE6B8]">{inspectedDigit.count} hits</span>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span>{inspectedDigit.percent}%</span>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span className="text-[#FF5C77]">Gap {inspectedDigit.gap}</span>
                </>
              ) : (
                <span>{analysisSlice.length} draws · Top 2 ringed</span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-10 gap-1.5 sm:gap-2 items-end h-44 pt-2 border-b border-white/[0.08] pb-3">
            {digitStats.map((stat) => {
              const heightPct = Math.max(12, Math.round((stat.count / maxDigitCount) * 100));
              const isPredicted = predictedDigitSet.has(stat.digit);
              const barColor =
                stat.color === 'green-violet' || stat.color === 'red-violet'
                  ? 'bg-gradient-to-t from-violet-700 to-violet-400'
                  : stat.color === 'green'
                    ? 'bg-gradient-to-t from-emerald-700 to-[#2EE6B8]'
                    : 'bg-gradient-to-t from-rose-800 to-[#FF3B5C]';
              return (
                <button
                  key={stat.digit}
                  type="button"
                  onMouseEnter={() => setHoveredDigit(stat.digit)}
                  onMouseLeave={() => setHoveredDigit(null)}
                  onFocus={() => setHoveredDigit(stat.digit)}
                  onBlur={() => setHoveredDigit(null)}
                  className="flex flex-col items-center h-full justify-end group cursor-pointer focus:outline-none">
                  <span
                    className={`text-[10px] font-mono tabular-nums mb-1.5 transition-colors ${
                      isPredicted
                        ? 'text-[#2EE6B8] font-bold'
                        : 'text-slate-400 group-hover:text-white'
                    }`}>
                    {stat.count}
                  </span>
                  <div
                    className={`w-full max-w-[28px] rounded-t-md transition-all duration-200 ${barColor} ${
                      isPredicted
                        ? 'ring-1 ring-[#99FFE4]/70 brightness-115'
                        : 'opacity-85 group-hover:opacity-100'
                    }`}
                    style={{height: `${heightPct}%`}}
                  />
                  <div
                    className={`mt-2.5 inline-flex items-center justify-center ${
                      isPredicted ? 'orb-match-ring' : ''
                    }`}>
                    <NumberOrb digit={stat.digit} color={stat.color} size="xs" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Last 40 Draws Bead Roadmap */}
        <div className="lg:col-span-6 glass-panel rounded-3xl p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <h2
              className="text-sm font-bold text-white"
              style={{fontFamily: 'var(--font-display)'}}>
              Last 40 Draws
            </h2>
            <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums">
              <span className="text-[#FF5C77] font-semibold">Big {roadmapCounts.big}</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-[#2EE6B8] font-semibold">Small {roadmapCounts.small}</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-violet-300 font-semibold">V {roadmapCounts.violet}</span>
            </div>
          </div>

          <div className="grid grid-cols-10 gap-2 sm:gap-2.5 place-items-center my-auto py-1">
            {roadmapRecords.map((rec, index) => {
              const isLatest = index === roadmapRecords.length - 1;
              return (
                <div
                  key={rec.issueNumber}
                  className={
                    isLatest
                      ? 'inline-flex items-center justify-center orb-latest-ring'
                      : 'inline-flex items-center justify-center'
                  }>
                  <NumberOrb
                    digit={rec.number}
                    color={rec.color}
                    size="sm"
                    title={`#${rec.issueNumber} · ${rec.number} · ${rec.size}${isLatest ? ' (Latest)' : ''}`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
});

