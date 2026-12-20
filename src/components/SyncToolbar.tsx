import {Database, RefreshCw} from 'lucide-react';
import type {GameMode, SyncState} from '../types/wingo';

interface SyncToolbarProps {
  mode: GameMode;
  onModeChange: (mode: GameMode) => void;
  syncState: SyncState;
  recordCount: number;
  countdown: number;
  onForceSync: () => void;
  onLoadDemo: () => void;
  onOpenImport: () => void;
  autoSync: boolean;
  onToggleAutoSync: () => void;
}

function getSourceText(source: SyncState['source']): string {
  switch (source) {
    case 'live-server':
      return 'Live API (Server)';
    case 'live-browser':
      return 'Live API (Direct)';
    case 'imported':
      return 'Imported JSON';
    case 'demo':
      return 'Demo 1000';
    case 'unavailable':
      return 'Feed Unreachable';
  }
}

export function SyncToolbar({
  mode,
  onModeChange,
  syncState,
  recordCount,
  countdown,
  onForceSync,
  onLoadDemo,
  onOpenImport,
  autoSync,
  onToggleAutoSync,
}: SyncToolbarProps) {
  const sourceLabel = getSourceText(syncState.source);
  const lastTime = syncState.lastSuccessAt
    ? new Date(syncState.lastSuccessAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'Not synced';

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-4">
      <div className="glass-panel rounded-2xl px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Mode switcher + countdown */}
        <div className="flex flex-wrap items-center gap-3.5">
          <div
            role="tablist"
            aria-label="WinGo Game Mode"
            className="inline-flex items-center p-1 rounded-xl bg-black/45 border border-white/[0.1]">
            <button
              type="button"
              role="tab"
              aria-selected={mode === '30s'}
              onClick={() => onModeChange('30s')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                mode === '30s'
                  ? 'btn-mint-red'
                  : 'text-slate-300 hover:text-white'
              }`}>
              WinGo 30s
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === '1m'}
              onClick={() => onModeChange('1m')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                mode === '1m'
                  ? 'btn-mint-red'
                  : 'text-slate-300 hover:text-white'
              }`}>
              WinGo 1m
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300/90 tabular-nums font-mono whitespace-nowrap">
            <span className="text-slate-400">Next</span>
            <span className="text-[#2EE6B8] font-bold">
              {String(countdown).padStart(2, '0')}s
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>{recordCount} draws</span>
          </div>
        </div>

        {/* Feed metadata & controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="hidden md:flex items-center gap-2 text-slate-400 pr-2 whitespace-nowrap">
            <span
              className={
                syncState.source === 'live-server' || syncState.source === 'live-browser'
                  ? 'text-[#2EE6B8] font-semibold'
                  : syncState.source === 'demo' || syncState.source === 'imported'
                    ? 'text-[#FF5C77] font-semibold'
                    : 'text-[#FF4D6A] font-semibold'
              }>
              {sourceLabel}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="font-mono tabular-nums">{lastTime}</span>
          </div>

          <button
            type="button"
            onClick={onToggleAutoSync}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              autoSync
                ? 'border-[#2EE6B8]/40 bg-[#2EE6B8]/12 text-[#A8FFEB]'
                : 'border-white/[0.12] bg-white/[0.04] text-slate-300 hover:text-white'
            }`}>
            {autoSync ? '2s Sync: On' : '2s Sync: Off'}
          </button>

          <button
            type="button"
            onClick={onForceSync}
            disabled={syncState.isSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg glass-sub hover:bg-white/[0.1] text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer">
            <RefreshCw className={`h-3.5 w-3.5 ${syncState.isSyncing ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>

          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg glass-sub hover:bg-white/[0.1] text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            <Database className="h-3.5 w-3.5" />
            <span>Import JSON</span>
          </button>

          {syncState.source === 'unavailable' && (
            <button
              type="button"
              onClick={onLoadDemo}
              className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#2EE6B8]/24 to-[#FF3B5C]/22 border border-[#2EE6B8]/55 text-[#C2FFF0] hover:brightness-110 text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer">
              Load Demo 1000
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
