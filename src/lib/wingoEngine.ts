import type {
  BacktestStats,
  DigitStat,
  DrawColor,
  DrawRecord,
  DrawSize,
  EvaluatedDraw,
  GameMode,
  LevelConfig,
  LevelRow,
  ModelSignal,
  PredictionResult,
} from '../types/wingo';

export const OFFICIAL_ENDPOINTS: Record<GameMode, string> = {
  '30s': 'https://draw.ar-lottery01.com/WinGo/WinGo_30S/GetHistoryIssuePage.json',
  '1m': 'https://draw.ar-lottery01.com/WinGo/WinGo_1M/GetHistoryIssuePage.json',
};

export function deriveColor(num: number): {color: DrawColor; hasViolet: boolean} {
  if (num === 0) return {color: 'red-violet', hasViolet: true};
  if (num === 5) return {color: 'green-violet', hasViolet: true};
  if (num % 2 === 0) return {color: 'red', hasViolet: false};
  return {color: 'green', hasViolet: false};
}

export function getColorLabel(color: DrawColor): string {
  switch (color) {
    case 'green-violet':
      return 'Green + Violet';
    case 'red-violet':
      return 'Red + Violet';
    case 'green':
      return 'Green';
    case 'red':
      return 'Red';
  }
}

export function compareIssueDesc(a: string, b: string): number {
  try {
    const ba = BigInt(a);
    const bb = BigInt(b);
    if (ba === bb) return 0;
    return ba > bb ? -1 : 1;
  } catch {
    return b.localeCompare(a);
  }
}

export function getNextIssueNumber(currentIssue: string): string {
  try {
    return (BigInt(currentIssue) + 1n).toString();
  } catch {
    const num = Number(currentIssue);
    return Number.isFinite(num) ? String(num + 1) : currentIssue;
  }
}

export function getSecondsRemaining(mode: GameMode, nowMs: number = Date.now()): {
  remaining: number;
  periodSeconds: number;
  elapsed: number;
} {
  const periodSeconds = mode === '30s' ? 30 : 60;
  const secInCycle = Math.floor(nowMs / 1000) % periodSeconds;
  const remaining = periodSeconds - secInCycle;
  return {
    remaining: remaining === 0 ? periodSeconds : remaining,
    periodSeconds,
    elapsed: secInCycle,
  };
}

export function parseDrawPayload(payload: unknown): DrawRecord[] {
  let rawList: unknown[] = [];
  if (Array.isArray(payload)) {
    rawList = payload;
  } else if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (obj.data && typeof obj.data === 'object') {
      const inner = obj.data as Record<string, unknown>;
      if (Array.isArray(inner.list)) rawList = inner.list;
    } else if (Array.isArray(obj.list)) {
      rawList = obj.list;
    } else if (Array.isArray(obj.records)) {
      rawList = obj.records;
    }
  }

  const out: DrawRecord[] = [];
  const seen = new Set<string>();
  const now = Date.now();

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    const issueRaw = raw.issueNumber ?? raw.period ?? raw.issue;
    if (issueRaw === undefined || issueRaw === null) continue;
    const issueNumber = String(issueRaw).trim();
    if (!/^\d{6,24}$/.test(issueNumber) || seen.has(issueNumber)) continue;

    const num = Number(raw.number ?? raw.winNumber ?? raw.result);
    if (!Number.isInteger(num) || num < 0 || num > 9) continue;

    seen.add(issueNumber);
    const {color, hasViolet} = deriveColor(num);
    out.push({
      issueNumber,
      number: num,
      size: num >= 5 ? 'Big' : 'Small',
      color,
      hasViolet,
      fetchedAt: now,
    });
  }

  return out.sort((a, b) => compareIssueDesc(a.issueNumber, b.issueNumber));
}

export function mergeDrawRecords(
  existing: DrawRecord[],
  incoming: DrawRecord[],
  maxRecords: number = 1000,
): DrawRecord[] {
  const byIssue = new Map<string, DrawRecord>();
  for (const rec of existing) byIssue.set(rec.issueNumber, rec);
  for (const rec of incoming) byIssue.set(rec.issueNumber, rec);
  return Array.from(byIssue.values())
    .sort((a, b) => compareIssueDesc(a.issueNumber, b.issueNumber))
    .slice(0, maxRecords);
}

export function generateDemoDataset(mode: GameMode, count: number = 1000): DrawRecord[] {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const periodSec = mode === '30s' ? 30 : 60;
  const secondsToday =
    now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds();
  const currentSeq = Math.floor(secondsToday / periodSec);
  const modeCode = mode === '30s' ? '10005' : '10001';
  const latestIssue = BigInt(`${y}${m}${d}${modeCode}${String(currentSeq).padStart(4, '0')}`);

  // Deterministic seeded PRNG (Mulberry32) so demo history is consistent yet varied per mode.
  let seed = mode === '30s' ? 40918273 : 71829304;
  const rand = (): number => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Introduce mild regime variation (short runs & chop phases) so pattern detection is realistic.
  const chronological: number[] = [];
  let prev = Math.floor(rand() * 10);
  for (let i = 0; i < count; i++) {
    const r = rand();
    let num: number;
    if (i > 0 && r < 0.14) {
      // mild momentum into same size bucket
      const sameBig = prev >= 5;
      num = sameBig ? 5 + Math.floor(rand() * 5) : Math.floor(rand() * 5);
    } else if (i > 0 && r > 0.87) {
      // mild reversion
      const flipBig = prev < 5;
      num = flipBig ? 5 + Math.floor(rand() * 5) : Math.floor(rand() * 5);
    } else {
      num = Math.floor(rand() * 10);
    }
    chronological.push(num);
    prev = num;
  }

  const records: DrawRecord[] = [];
  const fetchedAt = Date.now();
  for (let i = 0; i < count; i++) {
    const num = chronological[count - 1 - i];
    const issueNumber = (latestIssue - BigInt(i)).toString();
    const {color, hasViolet} = deriveColor(num);
    records.push({
      issueNumber,
      number: num,
      size: num >= 5 ? 'Big' : 'Small',
      color,
      hasViolet,
      fetchedAt,
    });
  }
  return records;
}

function getCurrentSizeStreak(recordsNewestFirst: DrawRecord[]): {size: DrawSize; length: number} {
  if (recordsNewestFirst.length === 0) return {size: 'Big', length: 0};
  const head = recordsNewestFirst[0].size;
  let length = 0;
  for (const r of recordsNewestFirst) {
    if (r.size === head) length++;
    else break;
  }
  return {size: head, length};
}

function getCurrentColorStreak(recordsNewestFirst: DrawRecord[]): {
  color: 'Green' | 'Red';
  length: number;
} {
  if (recordsNewestFirst.length === 0) return {color: 'Green', length: 0};
  const toPrimary = (r: DrawRecord): 'Green' | 'Red' =>
    r.color === 'green' || r.color === 'green-violet' ? 'Green' : 'Red';
  const head = toPrimary(recordsNewestFirst[0]);
  let length = 0;
  for (const r of recordsNewestFirst) {
    if (toPrimary(r) === head) length++;
    else break;
  }
  return {color: head, length};
}

export function predictNextDraw(
  mode: GameMode,
  recordsNewestFirst: DrawRecord[],
  horizon: number = 1000,
): PredictionResult | null {
  if (recordsNewestFirst.length < 4) return null;

  const slice = recordsNewestFirst.slice(0, Math.min(horizon, recordsNewestFirst.length));
  // Chronological oldest -> newest for transition scanning.
  const chrono = [...slice].reverse();
  const n = chrono.length;
  const last = chrono[n - 1];
  const prev1 = chrono[n - 2];
  const prev2 = chrono[n - 3];

  const streak = getCurrentSizeStreak(slice);
  const colorStreak = getCurrentColorStreak(slice);

  // 1. Markov Order-2 (and Order-3 blend) sequence matching.
  let m2Big = 1;
  let m2Total = 2;
  let m3Big = 0.5;
  let m3Total = 1;
  for (let i = 2; i < n - 1; i++) {
    const recencyWeight = 0.5 + 0.5 * (i / n);
    if (chrono[i - 1].size === prev1.size && chrono[i].size === last.size) {
      m2Total += recencyWeight;
      if (chrono[i + 1].size === 'Big') m2Big += recencyWeight;
      if (i >= 2 && chrono[i - 2].size === prev2.size) {
        m3Total += recencyWeight * 1.4;
        if (chrono[i + 1].size === 'Big') m3Big += recencyWeight * 1.4;
      }
    }
  }
  const m2Prob = m2Big / m2Total;
  const m3Prob = m3Total > 1 ? m3Big / m3Total : m2Prob;
  const markovBigProb = Math.min(0.82, Math.max(0.18, m2Prob * 0.58 + m3Prob * 0.42));

  // 2. Streak Mean-Reversion analysis (empirical break probability at current run length).
  let runMatches = 0;
  let runBreaks = 0;
  let currentScanSize = chrono[0].size;
  let currentScanLen = 1;
  for (let i = 1; i < n; i++) {
    if (currentScanSize === streak.size && currentScanLen === streak.length) {
      runMatches++;
      if (chrono[i].size !== streak.size) runBreaks++;
    }
    if (chrono[i].size === currentScanSize) {
      currentScanLen++;
    } else {
      currentScanSize = chrono[i].size;
      currentScanLen = 1;
    }
  }
  const empiricalBreakRate =
    runMatches >= 3
      ? (runBreaks + 1.5) / (runMatches + 3)
      : Math.min(0.76, 0.48 + streak.length * 0.06);
  const reversionBigProb =
    streak.size === 'Big' ? 1 - empiricalBreakRate : empiricalBreakRate;

  // 3. Rolling Frequency Equilibrium (short 20 & mid 100 balance against 50%).
  const recent20 = slice.slice(0, Math.min(20, slice.length));
  const recent100 = slice.slice(0, Math.min(100, slice.length));
  const big20Ratio = recent20.filter((r) => r.size === 'Big').length / recent20.length;
  const big100Ratio = recent100.filter((r) => r.size === 'Big').length / recent100.length;
  // Pull mildly toward 0.5 equilibrium.
  const balanceBias = (0.5 - big20Ratio) * 0.55 + (0.5 - big100Ratio) * 0.45;
  const balanceBigProb = Math.min(0.78, Math.max(0.22, 0.5 + balanceBias));

  // 4. Digit Co-Occurrence Matrix P(d_{t+1} | d_t) + overdue weight.
  const transCounts = Array.from({length: 10}, () => 0.4); // Laplace smoothing
  const pairCounts = Array.from({length: 10}, () => 0.2);
  let totalTrans = 0;
  for (let i = 0; i < n - 1; i++) {
    const w = 0.6 + 0.4 * (i / n);
    if (chrono[i].number === last.number) {
      transCounts[chrono[i + 1].number] += w;
      totalTrans += w;
    }
    if (i > 0 && chrono[i - 1].number === prev1.number && chrono[i].number === last.number) {
      pairCounts[chrono[i + 1].number] += w * 1.6;
    }
  }

  // Digit gap & recency.
  const lastSeenGap = Array.from({length: 10}, () => slice.length);
  const freq100 = Array.from({length: 10}, () => 0);
  for (let idx = 0; idx < slice.length; idx++) {
    const d = slice[idx].number;
    if (lastSeenGap[d] === slice.length) lastSeenGap[d] = idx;
    if (idx < 100) freq100[d]++;
  }

  const digitScoresRaw = Array.from({length: 10}, (_, digit) => {
    const transSum = transCounts.reduce((acc, v) => acc + v, 0);
    const pairSum = pairCounts.reduce((acc, v) => acc + v, 0);
    const pTrans = transCounts[digit] / transSum;
    const pPair = pairCounts[digit] / pairSum;
    const gapBoost = Math.min(0.055, (lastSeenGap[digit] / 25) * 0.03);
    const freqPenalty = freq100[digit] > 14 ? -0.015 : freq100[digit] < 6 ? 0.012 : 0;
    const score = pTrans * 0.62 + pPair * 0.26 + gapBoost + freqPenalty;
    return {digit, score};
  });

  const bigDigitMass = digitScoresRaw
    .filter((d) => d.digit >= 5)
    .reduce((acc, d) => acc + Math.max(0.01, d.score), 0);
  const allDigitMass = digitScoresRaw.reduce((acc, d) => acc + Math.max(0.01, d.score), 0);
  const digitBigProb = Math.min(0.76, Math.max(0.24, bigDigitMass / allDigitMass));

  // 5. Alternation / Chop Oscillator (last 16 draws).
  const chopWindow = slice.slice(0, Math.min(16, slice.length));
  let switches = 0;
  for (let i = 0; i < chopWindow.length - 1; i++) {
    if (chopWindow[i].size !== chopWindow[i + 1].size) switches++;
  }
  const chopRatio = chopWindow.length > 1 ? switches / (chopWindow.length - 1) : 0.5;
  const chopBigProb =
    chopRatio >= 0.55
      ? last.size === 'Big'
        ? 0.5 - (chopRatio - 0.5) * 0.42
        : 0.5 + (chopRatio - 0.5) * 0.42
      : last.size === 'Big'
        ? 0.5 + (0.5 - chopRatio) * 0.36
        : 0.5 - (0.5 - chopRatio) * 0.36;

  // Ensemble weighting: dynamically blends trend vs reversion using chop index.
  const combinedBigProb =
    markovBigProb * 0.28 +
    reversionBigProb * (chopRatio >= 0.5 ? 0.23 : 0.16) +
    balanceBigProb * 0.19 +
    digitBigProb * 0.18 +
    chopBigProb * (chopRatio >= 0.5 ? 0.12 : 0.19);

  const predictedSize: DrawSize = combinedBigProb >= 0.5 ? 'Big' : 'Small';
  const rawConfidence = predictedSize === 'Big' ? combinedBigProb : 1 - combinedBigProb;
  const sizeProbability = Math.min(82, Math.max(51, Math.round(rawConfidence * 100)));
  const confidence: 'High' | 'Moderate' | 'Low' =
    sizeProbability >= 62 ? 'High' : sizeProbability >= 56 ? 'Moderate' : 'Low';

  // Strictly align top 2 predicted numbers with the predicted size bucket (Big: 5-9, Small: 0-4).
  const scoredDigits = digitScoresRaw
    .filter((entry) =>
      predictedSize === 'Big' ? entry.digit >= 5 : entry.digit < 5,
    )
    .sort((a, b) => b.score - a.score);

  const predictedNumbers: [number, number] = [scoredDigits[0].digit, scoredDigits[1].digit];

  // Normalize all 10 digit scores to percentages for display.
  const totalScored = digitScoresRaw.reduce((acc, d) => acc + Math.max(0.001, d.score), 0);
  const numberScores = digitScoresRaw
    .map((d) => ({
      digit: d.digit,
      score: Math.round((Math.max(0.001, d.score) / totalScored) * 1000) / 10,
    }))
    .sort((a, b) => b.score - a.score);

  const signals: ModelSignal[] = [
    {
      id: 'markov',
      name: 'Markov Sequence',
      vote: markovBigProb >= 0.5 ? 'Big' : 'Small',
      bigWeight: markovBigProb,
      summary: `Matches after ${prev1.size}-${last.size} across ${n} draws`,
      sampleCount: Math.max(0, Math.round(m2Total - 2)),
    },
    {
      id: 'reversion',
      name: 'Streak Reversion',
      vote: reversionBigProb >= 0.5 ? 'Big' : 'Small',
      bigWeight: reversionBigProb,
      summary: `Current ${streak.size} run (${streak.length}x) break odds ${Math.round(empiricalBreakRate * 100)}%`,
      sampleCount: runMatches,
    },
    {
      id: 'balance',
      name: 'Rolling Balance',
      vote: balanceBigProb >= 0.5 ? 'Big' : 'Small',
      bigWeight: balanceBigProb,
      summary: `Last 20: ${Math.round(big20Ratio * 100)}% Big · Last 100: ${Math.round(big100Ratio * 100)}% Big`,
      sampleCount: recent100.length,
    },
    {
      id: 'digit-matrix',
      name: 'Digit Co-Occurrence',
      vote: digitBigProb >= 0.5 ? 'Big' : 'Small',
      bigWeight: digitBigProb,
      summary: `After #${last.number}, top picks ${predictedNumbers[0]} & ${predictedNumbers[1]}`,
      sampleCount: Math.round(totalTrans),
    },
    {
      id: 'chop',
      name: 'Chop Oscillator',
      vote: chopBigProb >= 0.5 ? 'Big' : 'Small',
      bigWeight: chopBigProb,
      summary: `${Math.round(chopRatio * 100)}% alternation (${chopRatio >= 0.55 ? 'Choppy' : 'Trending'})`,
      sampleCount: chopWindow.length,
    },
  ];

  return {
    mode,
    basedOnIssue: slice[0].issueNumber,
    nextIssue: getNextIssueNumber(slice[0].issueNumber),
    predictedSize,
    sizeProbability,
    confidence,
    predictedNumbers,
    numberScores,
    signals,
    horizonUsed: slice.length,
    currentSizeStreak: streak,
    currentColorStreak: colorStreak,
    computedAt: Date.now(),
  };
}

export function computeBacktest(
  mode: GameMode,
  recordsNewestFirst: DrawRecord[],
  horizon: number = 1000,
  evalCount: number = 80,
): BacktestStats {
  const evaluatedByIssue: Record<string, EvaluatedDraw> = {};
  const maxEval = Math.min(evalCount, Math.max(0, recordsNewestFirst.length - 4));

  let sizeWins = 0;
  let sizeLosses = 0;
  let numberHits = 0;
  let maxLossStreak = 0;
  let maxWinStreak = 0;
  let runningLoss = 0;
  let runningWin = 0;

  // Iterate oldest -> newest among the evaluated slice for accurate streak tracking.
  const evaluatedList: EvaluatedDraw[] = [];
  for (let i = maxEval - 1; i >= 0; i--) {
    const target = recordsNewestFirst[i];
    const prior = recordsNewestFirst.slice(i + 1, i + 1 + horizon);
    const pred = predictNextDraw(mode, prior, horizon);
    if (!pred) continue;

    const sizeHit = pred.predictedSize === target.size;
    const numberHit = pred.predictedNumbers.includes(target.number);
    if (sizeHit) {
      sizeWins++;
      runningWin++;
      runningLoss = 0;
      if (runningWin > maxWinStreak) maxWinStreak = runningWin;
    } else {
      sizeLosses++;
      runningLoss++;
      runningWin = 0;
      if (runningLoss > maxLossStreak) maxLossStreak = runningLoss;
    }
    if (numberHit) numberHits++;

    const ev: EvaluatedDraw = {
      issueNumber: target.issueNumber,
      actualNumber: target.number,
      actualSize: target.size,
      actualColor: target.color,
      hasViolet: target.hasViolet,
      predictedSize: pred.predictedSize,
      predictedNumbers: pred.predictedNumbers,
      sizeProbability: pred.sizeProbability,
      sizeHit,
      numberHit,
    };
    evaluatedByIssue[target.issueNumber] = ev;
    evaluatedList.push(ev);
  }

  let currentStreak: {type: 'Win' | 'Loss' | 'None'; count: number} = {
    type: 'None',
    count: 0,
  };
  if (evaluatedList.length > 0) {
    const lastHit = evaluatedList[evaluatedList.length - 1].sizeHit;
    let count = 0;
    for (let j = evaluatedList.length - 1; j >= 0; j--) {
      if (evaluatedList[j].sizeHit === lastHit) count++;
      else break;
    }
    currentStreak = {type: lastHit ? 'Win' : 'Loss', count};
  }

  const totalEvaluated = sizeWins + sizeLosses;
  return {
    totalEvaluated,
    sizeWins,
    sizeLosses,
    sizeAccuracy: totalEvaluated > 0 ? Math.round((sizeWins / totalEvaluated) * 1000) / 10 : 0,
    numberHits,
    numberAccuracy: totalEvaluated > 0 ? Math.round((numberHits / totalEvaluated) * 1000) / 10 : 0,
    currentStreak,
    maxLossStreak,
    maxWinStreak,
    evaluatedByIssue,
  };
}

export function computeDigitStats(records: DrawRecord[]): DigitStat[] {
  const counts = Array.from({length: 10}, () => 0);
  const gaps = Array.from({length: 10}, () => records.length);

  for (let i = 0; i < records.length; i++) {
    const d = records[i].number;
    counts[d]++;
    if (gaps[d] === records.length) gaps[d] = i;
  }

  const total = records.length || 1;
  return Array.from({length: 10}, (_, digit) => {
    const {color, hasViolet} = deriveColor(digit);
    return {
      digit,
      count: counts[digit],
      percent: Math.round((counts[digit] / total) * 1000) / 10,
      color,
      hasViolet,
      size: digit >= 5 ? 'Big' : 'Small',
      gap: gaps[digit],
    };
  });
}

export function calculateLevelPlan(config: LevelConfig): LevelRow[] {
  const rows: LevelRow[] = [];
  const ratio = Math.max(1.01, config.payoutRatio);
  const base = Math.max(1, config.baseStake);
  const maxLevels = Math.min(12, Math.max(1, Math.round(config.maxLevels)));
  let cumulativeRisk = 0;
  let prevStake = base;

  for (let level = 1; level <= maxLevels; level++) {
    let stake: number;
    if (level === 1) {
      stake = base;
    } else if (config.strategy === 'martingale-2x') {
      stake = prevStake * 2;
    } else if (config.strategy === 'safe-2.1x') {
      stake = Math.ceil(prevStake * 2.1);
    } else if (config.strategy === 'aggressive-3x') {
      stake = prevStake * 3;
    } else if (config.strategy === 'custom') {
      const m = Math.max(1.1, config.customMultiplier);
      stake = Math.ceil(prevStake * m);
    } else {
      // target-profit: cover all previous losses plus fixed target profit.
      const desiredNet = Math.max(1, config.targetProfit);
      stake = Math.ceil((cumulativeRisk + desiredNet) / (ratio - 1));
    }

    stake = Math.round(stake * 100) / 100;
    cumulativeRisk = Math.round((cumulativeRisk + stake) * 100) / 100;
    const payoutOnWin = Math.round(stake * ratio * 100) / 100;
    const netProfitOnWin = Math.round((payoutOnWin - cumulativeRisk) * 100) / 100;
    const roiPercent =
      cumulativeRisk > 0 ? Math.round((netProfitOnWin / cumulativeRisk) * 1000) / 10 : 0;
    const remainingCapital = Math.round((config.capital - cumulativeRisk) * 100) / 100;

    rows.push({
      level,
      stake,
      cumulativeRisk,
      payoutOnWin,
      netProfitOnWin,
      roiPercent,
      remainingCapital,
      affordable: remainingCapital >= 0,
    });

    prevStake = stake;
  }

  return rows;
}
