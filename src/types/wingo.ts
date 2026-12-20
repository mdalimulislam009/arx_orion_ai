export type GameMode = '30s' | '1m';

export type DrawSize = 'Big' | 'Small';

export type DrawColor = 'green' | 'red' | 'green-violet' | 'red-violet';

export type ActiveTab = 'predictor' | 'game' | 'history';

export type DataSource = 'live-server' | 'live-browser' | 'imported' | 'demo' | 'unavailable';

export interface DrawRecord {
  issueNumber: string;
  number: number;
  size: DrawSize;
  color: DrawColor;
  hasViolet: boolean;
  fetchedAt: number;
}

export interface ModelSignal {
  id: string;
  name: string;
  vote: DrawSize;
  bigWeight: number; // 0 to 1
  summary: string;
  sampleCount: number;
}

export interface DigitStat {
  digit: number;
  count: number;
  percent: number;
  color: DrawColor;
  hasViolet: boolean;
  size: DrawSize;
  gap: number; // draws since last appearance
}

export interface PredictionResult {
  mode: GameMode;
  basedOnIssue: string;
  nextIssue: string;
  predictedSize: DrawSize;
  sizeProbability: number;
  confidence: 'High' | 'Moderate' | 'Low';
  predictedNumbers: [number, number];
  numberScores: {digit: number; score: number}[];
  signals: ModelSignal[];
  horizonUsed: number;
  currentSizeStreak: {size: DrawSize; length: number};
  currentColorStreak: {color: 'Green' | 'Red'; length: number};
  computedAt: number;
}

export interface EvaluatedDraw {
  issueNumber: string;
  actualNumber: number;
  actualSize: DrawSize;
  actualColor: DrawColor;
  hasViolet: boolean;
  predictedSize: DrawSize;
  predictedNumbers: [number, number];
  sizeProbability: number;
  sizeHit: boolean;
  numberHit: boolean;
}

export interface BacktestStats {
  totalEvaluated: number;
  sizeWins: number;
  sizeLosses: number;
  sizeAccuracy: number;
  numberHits: number;
  numberAccuracy: number;
  currentStreak: {type: 'Win' | 'Loss' | 'None'; count: number};
  maxLossStreak: number;
  maxWinStreak: number;
  evaluatedByIssue: Record<string, EvaluatedDraw>;
}

export interface SyncState {
  source: DataSource;
  lastSuccessAt: number | null;
  lastAttemptAt: number | null;
  statusCode: number | null;
  error: string | null;
  isSyncing: boolean;
  endpoint: string;
}

export type LevelStrategy =
  | 'martingale-2x'
  | 'safe-2.1x'
  | 'target-profit'
  | 'aggressive-3x'
  | 'custom';

export interface LevelConfig {
  capital: number;
  currency: '৳' | '₹' | '$' | 'USDT';
  baseStake: number;
  strategy: LevelStrategy;
  customMultiplier: number;
  payoutRatio: number; // e.g., 1.96 for standard WinGo Big/Small
  maxLevels: number;
  targetProfit: number; // used for target-profit strategy
  stopProfit: number;
  stopLoss: number;
}

export interface LevelRow {
  level: number;
  stake: number;
  cumulativeRisk: number;
  payoutOnWin: number;
  netProfitOnWin: number;
  roiPercent: number;
  remainingCapital: number;
  affordable: boolean;
}

export interface SessionLogEntry {
  id: string;
  timestamp: number;
  mode: GameMode;
  issueNumber: string;
  level: number;
  stake: number;
  outcome: 'win' | 'loss';
  delta: number;
  balanceAfter: number;
}

export interface AuthSession {
  token: string;
  expiresAt: number;
  tier: string;
  username: string;
  keyExpiresAt?: number | null;
}

export interface LivePredictionEntry {
  issueNumber: string;
  mode: GameMode;
  predictedSize: DrawSize;
  predictedNumbers: [number, number];
  status: 'waiting' | 'win' | 'loss' | 'jackpot';
  actualNumber: number | null;
  actualSize: DrawSize | null;
  actualColor: DrawColor | null;
  createdAt: number;
  resolvedAt: number | null;
}
