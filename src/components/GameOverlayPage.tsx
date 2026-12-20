import {ChevronDown, Eye, EyeOff, Link2, X} from 'lucide-react';
import {memo, type FormEvent, type PointerEvent, useEffect, useRef, useState} from 'react';
import {isSafeHttpUrl} from '../lib/wingoApi';
import type {GameMode, LevelRow, PredictionResult} from '../types/wingo';
import {NumberOrb} from './NumberOrb';

const BRAND_LOGO_URL = 'https://i.ibb.co.com/MygXnkkh/file-000000000fbc8208b723c2450ce95058.png';
const DRAGON_FALLBACK_SRC = '/src/assets/images/arx_dragon_crest_1797754830026.jpg';

interface GameOverlayPageProps {
  isActive: boolean;
  mode: GameMode;
  prediction: PredictionResult | null;
  countdown: number;
  activeLevelRow: LevelRow | null;
  activeLevel: number;
  maxLevels: number;
  currency: string;
  gameUrl: string;
  onGameUrlChange: (url: string) => void;
  onModeChange: (mode: GameMode) => void;
}

const DragonCrestIcon = memo(function DragonCrestIcon({sizeClass}: {sizeClass: string}) {
  const [srcStage, setSrcStage] = useState<'primary' | 'fallback' | 'letter'>('primary');

  if (srcStage === 'letter') {
    return (
      <span
        className={`${sizeClass} rounded-full bg-gradient-to-br from-[#2EE6B8] via-[#0B1718] to-[#FF3B5C] flex items-center justify-center font-black text-white text-sm`}>
        A
      </span>
    );
  }

  return (
    <img
      src={srcStage === 'primary' ? BRAND_LOGO_URL : DRAGON_FALLBACK_SRC}
      alt="ARX ORION AI"
      referrerPolicy="no-referrer"
      decoding="async"
      draggable={false}
      onError={() =>
        setSrcStage((prev) => (prev === 'primary' ? 'fallback' : 'letter'))
      }
      className={`${sizeClass} rounded-full object-cover bg-[#05090B]`}
    />
  );
});

const DragonWingSvg = memo(function DragonWingSvg({side}: {side: 'left' | 'right'}) {
  const isRight = side === 'right';
  const strokeColor = isRight ? '#FF3B5C' : '#2EE6B8';
  const fillGradId = isRight ? 'wingGradRight' : 'wingGradLeft';

  return (
    <svg
      viewBox="0 0 92 140"
      aria-hidden="true"
      className={`pointer-events-none select-none w-[62px] h-[112px] shrink-0 ${
        isRight ? 'dragon-wing-right' : 'dragon-wing-left'
      }`}>
      <defs>
        <linearGradient id={fillGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.42" />
          <stop offset="48%" stopColor="#0A1216" stopOpacity="0.94" />
          <stop offset="100%" stopColor="#05090B" stopOpacity="0.98" />
        </linearGradient>
      </defs>
      {/* Sweeping Multi-Blade Dragon Wing Membrane */}
      <path
        d="M90 48 L74 14 L52 30 L28 4 L34 38 L4 24 L26 60 L8 72 L40 82 L26 106 L58 98 L72 132 L82 96 L90 76 Z"
        fill={`url(#${fillGradId})`}
        stroke={strokeColor}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Internal Razor Wing Ribs */}
      <path
        d="M88 54 L36 38 M88 60 L26 60 M88 68 L40 82 M84 78 L58 98"
        stroke={strokeColor}
        strokeOpacity="0.55"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      {/* Outer Specular Ridge */}
      <path
        d="M74 14 L28 4 L4 24"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.52"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
});

const DragonMiniWing = memo(function DragonMiniWing({side}: {side: 'left' | 'right'}) {
  const isRight = side === 'right';
  const strokeColor = isRight ? '#FF3B5C' : '#2EE6B8';
  return (
    <svg
      viewBox="0 0 42 56"
      aria-hidden="true"
      className={`pointer-events-none select-none w-8 h-11 ${
        isRight ? 'dragon-wing-right' : 'dragon-wing-left'
      }`}>
      <path
        d="M40 26 L26 4 L18 18 L2 12 L16 34 L12 46 L28 38 L40 42 Z"
        fill="#070D11"
        fillOpacity="0.94"
        stroke={strokeColor}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
});

const DragonHornsSvg = memo(function DragonHornsSvg() {
  return (
    <svg
      viewBox="0 0 180 62"
      aria-hidden="true"
      className="pointer-events-none select-none absolute -top-6 left-1/2 -translate-x-1/2 w-[170px] h-[58px]">
      {/* Left Mint Horn */}
      <path
        d="M72 48 C56 36, 42 20, 14 6 C32 28, 44 42, 60 56 Z"
        fill="#061412"
        stroke="#2EE6B8"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Left Inner Secondary Spike */}
      <path
        d="M74 34 L54 12 L62 38 Z"
        fill="#0A1B19"
        stroke="#99FFE4"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Right Crimson Horn */}
      <path
        d="M108 48 C124 36, 138 20, 166 6 C148 28, 136 42, 120 56 Z"
        fill="#1E070D"
        stroke="#FF3B5C"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Right Inner Secondary Spike */}
      <path
        d="M106 34 L126 12 L118 38 Z"
        fill="#240911"
        stroke="#FFB3C1"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
});

const DragonTailSpike = memo(function DragonTailSpike() {
  return (
    <svg
      viewBox="0 0 64 34"
      aria-hidden="true"
      className="pointer-events-none select-none mx-auto -mt-1 w-14 h-7">
      <defs>
        <linearGradient id="tailBladeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#2EE6B8" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#FF3B5C" />
        </linearGradient>
      </defs>
      <path
        d="M6 0 L32 32 L58 0 L32 10 Z"
        fill="#070B10"
        stroke="url(#tailBladeGrad)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
});

export const GameOverlayPage = memo(function GameOverlayPage({
  isActive,
  mode,
  prediction,
  countdown,
  activeLevelRow,
  activeLevel,
  maxLevels,
  currency,
  gameUrl,
  onGameUrlChange,
  onModeChange,
}: GameOverlayPageProps) {
  const [urlInput, setUrlInput] = useState(gameUrl);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const [showOverlay, setShowOverlay] = useState(true);
  const [minimized, setMinimized] = useState(false);
  const [showUrlEditor, setShowUrlEditor] = useState(!gameUrl);

  const stageRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{
    dragging: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({dragging: false, moved: false, startX: 0, startY: 0, originX: 28, originY: 64});

  const [pos, setPos] = useState<{x: number; y: number}>({x: 28, y: 64});
  const posRef = useRef<{x: number; y: number}>({x: 28, y: 64});
  const pendingPosRef = useRef<{x: number; y: number} | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    setUrlInput(gameUrl);
  }, [gameUrl]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const clampPosition = (x: number, y: number): {x: number; y: number} => {
    const overlay = overlayRef.current;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    if (!overlay) return {x: Math.max(0, x), y: Math.max(0, y)};
    const maxX = Math.max(0, vw - overlay.offsetWidth);
    const maxY = Math.max(0, vh - overlay.offsetHeight);
    return {
      x: Math.min(maxX, Math.max(0, x)),
      y: Math.min(maxY, Math.max(0, y)),
    };
  };

  useEffect(() => {
    if (!isActive || !showOverlay) return;
    const handleResize = () => {
      const next = clampPosition(posRef.current.x, posRef.current.y);
      posRef.current = next;
      if (overlayRef.current) {
        overlayRef.current.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
      }
      setPos(next);
    };
    handleResize();
    window.addEventListener('resize', handleResize, {passive: true});
    return () => window.removeEventListener('resize', handleResize);
  }, [isActive, showOverlay, minimized]);

  const handleDragStart = (e: PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset.dragging = 'true';
    dragState.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      originX: posRef.current.x,
      originY: posRef.current.y,
    };
  };

  const handleDragMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.dragging) return;
    const dx = e.clientX - dragState.current.startX;
    const dy = e.clientY - dragState.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragState.current.moved = true;
    }
    const next = clampPosition(dragState.current.originX + dx, dragState.current.originY + dy);
    posRef.current = next;
    pendingPosRef.current = next;
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const p = pendingPosRef.current;
        if (p && overlayRef.current) {
          overlayRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
        }
      });
    }
  };

  const handleDragEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.dragging) return;
    dragState.current.dragging = false;
    delete e.currentTarget.dataset.dragging;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (overlayRef.current) {
      overlayRef.current.style.transform = `translate3d(${posRef.current.x}px, ${posRef.current.y}px, 0)`;
    }
    setPos(posRef.current);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if capture already released
    }
  };

  const handleLoadSubmit = (e: FormEvent) => {
    e.preventDefault();
    let candidate = urlInput.trim();
    if (!candidate) {
      setUrlError('Enter https:// game link');
      return;
    }
    if (!/^https?:\/\//i.test(candidate)) {
      candidate = `https://${candidate}`;
    }
    if (!isSafeHttpUrl(candidate)) {
      setUrlError('Only http:// or https:// allowed');
      return;
    }
    setUrlError(null);
    onGameUrlChange(candidate);
    setIframeKey((k) => k + 1);
    setShowUrlEditor(false);
  };

  const safeLoadedUrl = isSafeHttpUrl(gameUrl) ? gameUrl : '';
  const shortIssue = prediction?.nextIssue ? prediction.nextIssue.slice(-5) : '—';
  const periodSeconds = mode === '30s' ? 30 : 60;
  const energyPct = Math.max(0, Math.min(100, (countdown / periodSeconds) * 100));
  const isBig = prediction?.predictedSize === 'Big';
  const isUrgent = countdown <= 5;
  const signalKey = `${prediction?.nextIssue ?? 'none'}-${prediction?.predictedSize ?? 'none'}`;

  return (
    <div
      ref={stageRef}
      aria-hidden={!isActive}
      className={`fixed inset-0 h-[100dvh] w-full flex flex-col overflow-hidden arx-ambient-canvas ${
        isActive
          ? 'z-20 opacity-100 visible pointer-events-auto'
          : 'z-0 opacity-0 invisible pointer-events-none'
      }`}>
      {/* Slim Top Header Strip (reserved space — never blocks game UI) */}
      <div className="shrink-0 h-12 px-2.5 sm:px-5 w-full max-w-[1160px] mx-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="dragon-crest-frame inline-flex shrink-0">
            <DragonCrestIcon sizeClass="h-6 w-6" />
          </span>
          <span className="text-xs sm:text-sm text-gold-gradient amon-display whitespace-nowrap truncate">
            ARX ORION AI
          </span>
        </div>

        {isActive && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowUrlEditor((v) => !v)}
              aria-label="Game Link"
              className="h-8 w-8 rounded-lg dragon-blade-btn flex items-center justify-center text-slate-200 hover:text-[#2EE6B8] transition-colors cursor-pointer">
              <Link2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowOverlay((v) => !v)}
              className="h-8 px-3 rounded-lg dragon-blade-btn inline-flex items-center gap-1.5 text-[11px] font-bold text-white hover:text-[#2EE6B8] transition-colors cursor-pointer whitespace-nowrap">
              {showOverlay ? (
                <>
                  <EyeOff className="h-3.5 w-3.5 text-[#FF5C77]" />
                  <span>Hide</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5 text-[#2EE6B8]" />
                  <span>Show</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Middle Flexible Iframe Viewport (stops strictly ABOVE the bottom nav dock so betting buttons are 100% clickable!) */}
      <div className="flex-1 min-h-0 w-full px-1.5 sm:px-5 pb-1.5 flex items-stretch justify-center">
        <div className="w-full max-w-[1160px] h-full rounded-xl sm:rounded-2xl overflow-hidden bg-[#05090B] border border-[#2EE6B8]/30 border-r-[#FF3B5C]/30 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.92)]">
          {safeLoadedUrl ? (
            <iframe
              key={`${safeLoadedUrl}-${iframeKey}`}
              src={safeLoadedUrl}
              title="WinGo Game"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
              className="h-full w-full border-0 bg-[#05090B]"
            />
          ) : (
            <div className="h-full w-full arx-ambient-canvas" />
          )}
        </div>
      </div>

      {/* Reserved Bottom Dock Clearance matching flush h-[52px] nav bar + safe area */}
      <div
        aria-hidden="true"
        className="shrink-0 w-full"
        style={{height: 'calc(54px + env(safe-area-inset-bottom, 0px))'}}
      />

      {/* Floating Controls & Dragon Predictor only render visually while Game tab is active */}
      {isActive && (
        <>

          {/* Dragon-Framed URL Input Modal */}
          {showUrlEditor && (
            <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-none">
              <form
                onSubmit={handleLoadSubmit}
                className="pointer-events-auto relative w-full max-w-md dragon-overlay-shell rounded-2xl p-5 space-y-4 overflow-hidden">
                <div className="relative z-10 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="dragon-crest-frame inline-flex">
                      <DragonCrestIcon sizeClass="h-8 w-8" />
                    </span>
                    <span className="text-xs font-bold text-gold-gradient amon-display">
                      ARX ORION AI · LINK
                    </span>
                  </div>
                  {safeLoadedUrl && (
                    <button
                      type="button"
                      onClick={() => setShowUrlEditor(false)}
                      aria-label="Close"
                      className="h-7 w-7 rounded-lg bg-white/[0.06] flex items-center justify-center text-slate-300 hover:text-white cursor-pointer">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="relative z-10 flex gap-2">
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => {
                      setUrlInput(e.target.value);
                      if (urlError) setUrlError(null);
                    }}
                    placeholder="https://..."
                    autoFocus
                    className="flex-1 min-w-0 h-11 rounded-xl bg-black/60 border border-white/[0.15] px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#2EE6B8] font-mono"
                  />
                  <button
                    type="submit"
                    className="h-11 px-5 rounded-xl btn-mint-red text-sm cursor-pointer whitespace-nowrap">
                    Load
                  </button>
                </div>
                {urlError && <p className="relative z-10 text-xs text-[#FF4D6A]">{urlError}</p>}
              </form>
            </div>
          )}

          {/* Draggable Sculpted Winged Dragon-Shaped Predictor Overlay (ARX ORION AI) */}
          {showOverlay && (
            <div
              ref={overlayRef}
              onPointerDown={handleDragStart}
              onPointerMove={handleDragMove}
              onPointerUp={(e) => {
                const wasDrag = dragState.current.moved;
                handleDragEnd(e);
                if (minimized && !wasDrag) setMinimized(false);
              }}
              onPointerCancel={handleDragEnd}
              style={{transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`}}
              className="fixed top-0 left-0 z-30 select-none touch-none cursor-grab active:cursor-grabbing will-change-transform">
              {minimized ? (
                /* Minimized Animated Winged Dragon Orb */
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Expand ARX ORION AI Predictor"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setMinimized(false);
                  }}
                  className="flex items-center dragon-float-hover">
                  <div className="-mr-3">
                    <DragonMiniWing side="left" />
                  </div>
                  <div className="relative z-10 dragon-orb-dock h-16 w-16 rounded-full p-1 flex items-center justify-center">
                    <svg
                      viewBox="0 0 80 80"
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1.5 h-[calc(100%+12px)] w-[calc(100%+12px)] dragon-rune-spin">
                      <circle
                        cx="40"
                        cy="40"
                        r="36"
                        fill="none"
                        stroke="url(#miniRuneGrad)"
                        strokeWidth="1.5"
                        strokeDasharray="10 8"
                        strokeLinecap="round"
                      />
                      <defs>
                        <linearGradient id="miniRuneGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#2EE6B8" />
                          <stop offset="100%" stopColor="#FF3B5C" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <DragonCrestIcon sizeClass="h-full w-full" />
                    <span
                      className={`absolute -bottom-2 px-1.5 py-0.5 rounded-md font-mono text-[9px] font-black leading-none border border-black/70 tabular-nums ${
                        isUrgent || isBig
                          ? 'bg-[#FF3B5C] text-white'
                          : 'bg-[#2EE6B8] text-[#05110F]'
                      } ${isUrgent ? 'animate-pulse' : ''}`}>
                      {String(countdown).padStart(2, '0')}s
                    </span>
                  </div>
                  <div className="-ml-3">
                    <DragonMiniWing side="right" />
                  </div>
                </div>
              ) : (
                /* Full Animated Winged & Horned Dragon Shield Predictor */
                <div className="flex flex-col items-center pt-7 dragon-float-hover">
                  <div className="relative flex items-center">
                    {/* Left Sweeping Animated Dragon Wing */}
                    <div className="-mr-4 -mt-6 z-0">
                      <DragonWingSvg side="left" />
                    </div>

                    {/* Central Armored Dragon Shield Body */}
                    <div className="relative z-10 w-[216px] dragon-shield-shadow">
                      {/* Horned Dragon Head Crown + Spinning Cyber Rune Ring */}
                      <div className="absolute -top-9 left-1/2 -translate-x-1/2 z-30 dragon-head-crown">
                        <DragonHornsSvg />
                        <div className="relative flex items-center justify-center">
                          <svg
                            viewBox="0 0 84 84"
                            aria-hidden="true"
                            className="pointer-events-none absolute -inset-2 h-[calc(100%+16px)] w-[calc(100%+16px)] dragon-rune-spin">
                            <defs>
                              <linearGradient id="headRuneGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#99FFE4" />
                                <stop offset="50%" stopColor="#2EE6B8" />
                                <stop offset="100%" stopColor="#FF3B5C" />
                              </linearGradient>
                            </defs>
                            <circle
                              cx="42"
                              cy="42"
                              r="38"
                              fill="none"
                              stroke="url(#headRuneGrad)"
                              strokeWidth="1.6"
                              strokeDasharray="14 9 4 9"
                              strokeLinecap="round"
                            />
                          </svg>
                          <div className="relative z-10 dragon-crest-frame inline-flex">
                            <DragonCrestIcon sizeClass="h-14 w-14" />
                          </div>
                        </div>
                      </div>

                      {/* Faceted Metallic Border + Obsidian Scale Shield */}
                      <div className="dragon-shield-border">
                        <div className="relative dragon-shield-body px-3.5 pt-9 pb-6 space-y-2.5 overflow-hidden">
                          {/* Dragon Scale Texture */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 dragon-scale-pattern opacity-45"
                          />
                          {/* Diagonal Energy Shimmer Sweep */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-[#99FFE4]/30 to-transparent dragon-shimmer-sweep"
                          />

                          {/* Minimize button tucked cleanly inside the armored shield face */}
                          <button
                            type="button"
                            aria-label="Minimize overlay"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => setMinimized(true)}
                            className="absolute top-7 right-2.5 z-20 h-6 w-6 rounded-md bg-white/[0.08] hover:bg-white/[0.18] flex items-center justify-center text-slate-200 hover:text-white cursor-pointer">
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>

                          {/* Title & Live Timer Bar */}
                          <div className="relative z-10 text-center">
                            <div className="text-[11px] text-gold-gradient amon-display tracking-[0.14em] whitespace-nowrap">
                              ARX ORION AI
                            </div>
                            <div className="mt-1 flex items-center justify-center gap-2 text-[11px] font-mono tabular-nums">
                              <span className="text-slate-300">#{shortIssue}</span>
                              <span aria-hidden="true" className="text-slate-600">
                                ·
                              </span>
                              <span
                                className={`font-extrabold ${
                                  isUrgent ? 'text-[#FF4D6A] animate-pulse' : 'text-[#2EE6B8]'
                                }`}>
                                {String(countdown).padStart(2, '0')}s
                              </span>
                            </div>
                            {/* Countdown Energy Blade (Pure GPU scaleX) */}
                            <div className="mt-1.5 h-[3.5px] w-full rounded-full bg-black/75 overflow-hidden">
                              <div
                                className={`h-full w-full origin-left transition-transform duration-500 ease-linear will-change-transform ${
                                  isUrgent
                                    ? 'bg-gradient-to-r from-[#FF3B5C] via-[#FF9EB0] to-[#FF3B5C]'
                                    : 'bg-gradient-to-r from-[#2EE6B8] via-[#C2FFF0] to-[#FF3B5C]'
                                }`}
                                style={{transform: `scaleX(${energyPct / 100})`}}
                              />
                            </div>
                          </div>

                          {/* Animated Hero Signal Core */}
                          <div key={signalKey} className="relative z-10 text-center pt-0.5 dragon-signal-pop">
                            <div
                              className={`text-[34px] leading-none amon-display ${
                                isBig
                                  ? 'text-red-gradient signal-glow-red'
                                  : 'text-mint-gradient signal-glow-mint'
                              }`}>
                              {prediction?.predictedSize ?? '—'}
                            </div>
                            {prediction && (
                              <div className="mt-1 text-[11px] font-mono font-bold text-slate-200 tabular-nums">
                                {prediction.sizeProbability}% · {mode.toUpperCase()}
                              </div>
                            )}
                          </div>

                          {/* Dual 3D Number Orbs inside Animated Dragon Halo Pedestals */}
                          <div className="relative z-10 flex items-center justify-center gap-3">
                            {prediction ? (
                              prediction.predictedNumbers.map((digit, idx) => (
                                <div
                                  key={`${digit}-${idx}`}
                                  className={`p-1.5 rounded-full ${
                                    digit >= 5 ? 'ball-pedestal-red' : 'ball-pedestal-mint'
                                  } ${idx === 0 ? 'dragon-ball-live' : 'dragon-ball-live-delay'}`}>
                                  <NumberOrb digit={digit} size="md" />
                                </div>
                              ))
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </div>

                          {/* Mode Switcher Blades */}
                          <div className="relative z-10 grid grid-cols-2 gap-1.5 p-0.5 rounded-lg bg-black/60 border border-white/[0.12]">
                            <button
                              type="button"
                              onClick={() => onModeChange('30s')}
                              className={`py-1 rounded-md text-[10px] font-extrabold tracking-wider transition-all cursor-pointer ${
                                mode === '30s'
                                  ? 'bg-gradient-to-r from-[#059669] to-[#2EE6B8] text-[#05110F]'
                                  : 'text-slate-300 hover:text-white'
                              }`}>
                              30S
                            </button>
                            <button
                              type="button"
                              onClick={() => onModeChange('1m')}
                              className={`py-1 rounded-md text-[10px] font-extrabold tracking-wider transition-all cursor-pointer ${
                                mode === '1m'
                                  ? 'bg-gradient-to-r from-[#E11D48] to-[#FF3B5C] text-white'
                                  : 'text-slate-300 hover:text-white'
                              }`}>
                              1M
                            </button>
                          </div>

                          {/* Active Bet Level Readout centered into shield keel */}
                          {activeLevelRow && (
                            <div className="relative z-10 pt-1 text-center text-[11px] font-mono tabular-nums">
                              <span className="text-slate-300 font-semibold">
                                B{activeLevel}/{maxLevels}
                              </span>
                              <span aria-hidden="true" className="mx-1.5 text-slate-600">
                                ·
                              </span>
                              <span className="text-[#2EE6B8] font-extrabold">
                                {currency}
                                {activeLevelRow.stake.toLocaleString()}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Sweeping Animated Dragon Wing */}
                    <div className="-ml-4 -mt-6 z-0">
                      <DragonWingSvg side="right" />
                    </div>
                  </div>

                  {/* Armored Pointed Dragon Tail Spike */}
                  <DragonTailSpike />
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
});


