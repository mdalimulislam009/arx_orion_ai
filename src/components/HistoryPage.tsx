import {memo, useMemo, useState} from 'react';
import {compareIssueDesc} from '../lib/wingoEngine';
import type {
  BacktestStats,
  DrawColor,
  DrawRecord,
  DrawSize,
  LivePredictionEntry,
} from '../types/wingo';
import {NumberOrb} from './NumberOrb';

interface HistoryPageProps {
  records: DrawRecord[];
  backtest: BacktestStats;
  liveEntries: LivePredictionEntry[];
}

type StatusFilter = 'all' | 'waiting' | 'win' | 'loss' | 'jackpot';

interface HistoryRow {
  issueNumber: string;
  predictedSize: DrawSize;
  predictedNumbers: [number, number];
  actualNumber: number | null;
  actualSize: DrawSize | null;
  actualColor: DrawColor | null;
  status: 'waiting' | 'jackpot' | 'win' | 'loss';
}

export const HistoryPage = memo(function HistoryPage({records, backtest, liveEntries}: HistoryPageProps) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const rows = useMemo(() => {
    const merged: HistoryRow[] = [];
    const seen = new Set<string>();

    for (const entry of liveEntries) {
      if (seen.has(entry.issueNumber)) continue;
      seen.add(entry.issueNumber);
      merged.push({
        issueNumber: entry.issueNumber,
        predictedSize: entry.predictedSize,
        predictedNumbers: entry.predictedNumbers,
        actualNumber: entry.actualNumber,
        actualSize: entry.actualSize,
        actualColor: entry.actualColor,
        status: entry.status,
      });
    }

    for (const rec of records) {
      if (seen.has(rec.issueNumber)) continue;
      const ev = backtest.evaluatedByIssue[rec.issueNumber];
      if (!ev) continue;
      seen.add(rec.issueNumber);
      const status: 'jackpot' | 'win' | 'loss' = ev.numberHit
        ? 'jackpot'
        : ev.sizeHit
          ? 'win'
          : 'loss';
      merged.push({
        issueNumber: rec.issueNumber,
        predictedSize: ev.predictedSize,
        predictedNumbers: ev.predictedNumbers,
        actualNumber: rec.number,
        actualSize: rec.size,
        actualColor: rec.color,
        status,
      });
    }

    merged.sort((a, b) => compareIssueDesc(a.issueNumber, b.issueNumber));

    if (filter === 'all') return merged;
    return merged.filter((row) => row.status === filter);
  }, [records, backtest.evaluatedByIssue, liveEntries, filter]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = rows.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <section className="glass-hero-vault rounded-[30px] overflow-hidden">
        <div className="px-5 sm:px-7 py-4 border-b border-white/[0.1] flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-base sm:text-lg text-gold-gradient amon-display whitespace-nowrap">
            History
          </h1>

          <div className="inline-flex items-center p-1 rounded-xl bg-black/45 border border-white/[0.1] overflow-x-auto max-w-full">
            {(
              [
                ['all', 'All'],
                ['waiting', 'WAITING'],
                ['win', 'WIN'],
                ['loss', 'LOSS'],
                ['jackpot', 'JACKPOT'],
              ] as [StatusFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setFilter(key);
                  setPage(1);
                }}
                className={`px-3 sm:px-3.5 py-1.5 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === key
                    ? key === 'loss'
                      ? 'bg-gradient-to-r from-[#E11D48] to-[#FF3B5C] text-white shadow-[0_6px_18px_-6px_rgba(255,59,92,0.7)]'
                      : key === 'waiting'
                        ? 'bg-white text-[#05090B] shadow-[0_6px_18px_-6px_rgba(255,255,255,0.5)]'
                        : key === 'jackpot'
                          ? 'btn-mint-red'
                          : 'bg-[#2EE6B8] text-[#05110F] shadow-[0_6px_18px_-6px_rgba(46,230,184,0.65)]'
                    : 'text-slate-300 hover:text-white'
                }`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.1] bg-black/40 text-[11px] font-semibold text-slate-300/80 uppercase tracking-[0.14em]">
                <th className="py-4 px-4 sm:px-7">Period</th>
                <th className="py-4 px-3 sm:px-5">Prediction</th>
                <th className="py-4 px-3 sm:px-5">Result</th>
                <th className="py-4 px-4 sm:px-7 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-20 text-center text-sm text-slate-400">
                    —
                  </td>
                </tr>
              ) : (
                pageRows.map((row) => {
                  const isWaiting = row.status === 'waiting';
                  const isJackpot = row.status === 'jackpot';
                  return (
                    <tr
                      key={row.issueNumber}
                      className={`transition-colors h-[70px] ${
                        isWaiting
                          ? 'row-waiting-surface'
                          : isJackpot
                            ? 'row-jackpot-surface'
                            : 'hover:bg-white/[0.035]'
                      }`}>
                      <td className="py-2.5 px-4 sm:px-7 font-mono text-xs sm:text-sm font-semibold text-slate-200 tabular-nums whitespace-nowrap">
                        {row.issueNumber.slice(-7)}
                      </td>

                      <td className="py-2.5 px-3 sm:px-5">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <span
                            className={`text-xs sm:text-sm font-extrabold tracking-wide w-12 ${
                              row.predictedSize === 'Big'
                                ? 'text-[#FF5C77]'
                                : 'text-[#2EE6B8]'
                            }`}>
                            {row.predictedSize}
                          </span>
                          <div className="flex items-center gap-2">
                            {row.predictedNumbers.map((digit, idx) => {
                              const hit =
                                !isWaiting &&
                                row.actualNumber !== null &&
                                digit === row.actualNumber;
                              return (
                                <span
                                  key={`${row.issueNumber}-p-${digit}-${idx}`}
                                  className={
                                    hit
                                      ? 'inline-flex items-center justify-center orb-match-ring'
                                      : 'inline-flex items-center justify-center'
                                  }>
                                  <NumberOrb digit={digit} size="xs" />
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-3 sm:px-5">
                        {isWaiting ||
                        row.actualNumber === null ||
                        !row.actualColor ||
                        !row.actualSize ? (
                          <span className="font-mono text-sm text-slate-400">—</span>
                        ) : (
                          <div className="flex items-center gap-2.5 sm:gap-3">
                            <span
                              className={
                                isJackpot
                                  ? 'inline-flex items-center justify-center orb-match-ring'
                                  : 'inline-flex items-center justify-center'
                              }>
                              <NumberOrb
                                digit={row.actualNumber}
                                color={row.actualColor}
                                size="sm"
                              />
                            </span>
                            <span
                              className={`text-xs sm:text-sm font-extrabold tracking-wide ${
                                row.actualSize === 'Big'
                                  ? 'text-[#FF5C77]'
                                  : 'text-[#2EE6B8]'
                              }`}>
                              {row.actualSize}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-4 sm:px-7 text-right whitespace-nowrap">
                        {isWaiting ? (
                          <span className="text-sm sm:text-[15px] font-extrabold tracking-[0.12em] text-slate-100 animate-pulse">
                            WAITING
                          </span>
                        ) : isJackpot ? (
                          <span className="text-sm sm:text-[15px] font-extrabold tracking-[0.12em] text-gold-gradient amon-display signal-glow-mint">
                            JACKPOT
                          </span>
                        ) : row.status === 'win' ? (
                          <span className="text-sm sm:text-[15px] font-extrabold tracking-[0.12em] text-[#2EE6B8]">
                            WIN
                          </span>
                        ) : (
                          <span className="text-sm sm:text-[15px] font-extrabold tracking-[0.12em] text-[#FF4D6A]">
                            LOSS
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-5 sm:px-7 py-3.5 border-t border-white/[0.1] bg-black/25 flex items-center justify-between text-xs text-slate-300 font-mono tabular-nums">
            <span>
              {safePage} / {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="px-3.5 py-1.5 rounded-lg glass-sub disabled:opacity-35 hover:bg-white/[0.1] text-slate-100 font-semibold transition-colors cursor-pointer whitespace-nowrap">
                Prev
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className="px-3.5 py-1.5 rounded-lg glass-sub disabled:opacity-35 hover:bg-white/[0.1] text-slate-100 font-semibold transition-colors cursor-pointer whitespace-nowrap">
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
});
