import {Eye, EyeOff, GripHorizontal, Link2, X} from 'lucide-react';
import {type FormEvent, type PointerEvent, useEffect, useRef, useState} from 'react';
import {isSafeHttpUrl} from '../lib/wingoApi';
import type {GameMode, LevelRow, PredictionResult} from '../types/wingo';
import {NumberOrb} from './NumberOrb';

interface GameOverlayPageProps {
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

export function GameOverlayPage({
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
  const [showUrlEditor, setShowUrlEditor] = useState(!gameUrl);

  const stageRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({dragging: false, startX: 0, startY: 0, originX: 16, originY: 64});

  const [pos, setPos] = useState<{x: number; y: number}>({x: 16, y: 64});

  useEffect(() => {
    setUrlInput(gameUrl);
  }, [gameUrl]);

  const clampPosition = (x: number, y: number): {x: number; y: number} => {
    const stage = stageRef.current;
    const overlay = overlayRef.current;
    if (!stage || !overlay) return {x: Math.max(8, x), y: Math.max(8, y)};
    const maxX = Math.max(8, stage.clientWidth - overlay.offsetWidth - 8);
    const maxY = Math.max(8, stage.clientHeight - overlay.offsetHeight - 8);
    return {
      x: Math.min(maxX, Math.max(8, x)),
      y: Math.min(maxY, Math.max(8, y)),
    };
  };

  const handleDragStart = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
    };
  };

  const handleDragMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.dragging) return;
    const dx = e.clientX - dragState.current.startX;
    const dy = e.clientY - dragState.current.startY;
    setPos(clampPosition(dragState.current.originX + dx, dragState.current.originY + dy));
  };

  const handleDragEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.dragging) return;
    dragState.current.dragging = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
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

  return (
    <div ref={stageRef} className="relative h-screen w-full overflow-hidden bg-[#05090B]">
      {/* Full-Viewport Game Iframe */}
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

      {/* Minimal Floating Top-Right Controls: Show/Hide Overlay & Link */}
      <div className="fixed top-3 right-3 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowUrlEditor((v) => !v)}
          aria-label="Game Link"
          className="h-10 w-10 rounded-xl glass-dock flex items-center justify-center text-slate-200 hover:text-[#2EE6B8] cursor-pointer">
          <Link2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setShowOverlay((v) => !v)}
          className="h-10 px-4 rounded-xl glass-dock inline-flex items-center gap-2 text-xs font-bold text-white hover:text-[#2EE6B8] cursor-pointer whitespace-nowrap">
          {showOverlay ? (
            <>
              <EyeOff className="h-4 w-4 text-[#FF5C77]" />
              <span>Hide</span>
            </>
          ) : (
            <>
              <Eye className="h-4 w-4 text-[#2EE6B8]" />
              <span>Show</span>
            </>
          )}
        </button>
      </div>

      {/* Minimal URL Input Modal (only shown when no URL or user taps Link icon) */}
      {showUrlEditor && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-none">
          <form
            onSubmit={handleLoadSubmit}
            className="pointer-events-auto w-full max-w-md glass-panel-gold rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gold-gradient amon-display">
                Game Link
              </span>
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
            <div className="flex gap-2">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (urlError) setUrlError(null);
                }}
                placeholder="https://..."
                autoFocus
                className="flex-1 min-w-0 h-11 rounded-xl bg-black/50 border border-white/[0.15] px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#2EE6B8] font-mono"
              />
              <button
                type="submit"
                className="h-11 px-5 rounded-xl btn-mint-red text-sm cursor-pointer whitespace-nowrap">
                Load
              </button>
            </div>
            {urlError && <p className="text-xs text-[#FF4D6A]">{urlError}</p>}
          </form>
        </div>
      )}

      {/* Draggable 3D Glass Predictor Overlay */}
      {showOverlay && (
        <div
          ref={overlayRef}
          style={{transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`}}
          className="fixed top-0 left-0 z-30 w-[236px] glass-dock rounded-2xl select-none overflow-hidden">
          <div
            onPointerDown={handleDragStart}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragEnd}
            className="px-3 py-2 border-b border-white/[0.1] flex items-center justify-between cursor-grab active:cursor-grabbing touch-none">
            <div className="flex items-center gap-1.5">
              <GripHorizontal className="h-3.5 w-3.5 text-[#2EE6B8]" />
              <span className="text-[11px] font-bold text-gold-gradient amon-display">
                ARX · {mode.toUpperCase()}
              </span>
            </div>
            <span className="font-mono text-xs font-bold text-[#2EE6B8] tabular-nums">
              {String(countdown).padStart(2, '0')}s
            </span>
          </div>

          <div className="p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                  #{shortIssue}
                </div>
                <div
                  className={`text-2xl amon-display leading-tight ${
                    prediction?.predictedSize === 'Big'
                      ? 'text-red-gradient'
                      : 'text-[#2EE6B8]'
                  }`}>
                  {prediction?.predictedSize ?? '—'}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {prediction ? (
                  <>
                    <NumberOrb digit={prediction.predictedNumbers[0]} size="md" />
                    <NumberOrb digit={prediction.predictedNumbers[1]} size="md" />
                  </>
                ) : (
                  <span className="text-xs text-slate-400">—</span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onModeChange('30s')}
                className={`py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                  mode === '30s'
                    ? 'bg-[#2EE6B8] text-[#05110F]'
                    : 'bg-white/[0.06] text-slate-300'
                }`}>
                30S
              </button>
              <button
                type="button"
                onClick={() => onModeChange('1m')}
                className={`py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                  mode === '1m'
                    ? 'bg-[#FF3B5C] text-white'
                    : 'bg-white/[0.06] text-slate-300'
                }`}>
                1M
              </button>
            </div>

            {activeLevelRow && (
              <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-[11px] font-mono tabular-nums">
                <span className="text-slate-300">
                  B{activeLevel}/{maxLevels}
                </span>
                <span className="text-[#2EE6B8] font-bold">
                  {currency}
                  {activeLevelRow.stake.toLocaleString()}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
