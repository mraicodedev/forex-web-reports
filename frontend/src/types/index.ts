export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  aiSettings?: AISettings;
}

export interface AISettings {
  provider: 'gemini' | 'openai' | 'claude';
  apiKey: string;
  model: string;
}

export interface AuthResponse {
  access_token: string;
  user: User;
}

export interface Backtest {
  _id: string;
  userId: string;
  name: string;
  description?: string;
  fileName: string;
  symbols: string[];
  timeframe: string;
  strategy: string;
  totalTrades: number;
  fieldMapping: Record<string, string>;
  sourceFormat: string;
  metadata: {
    startDate: string;
    endDate: string;
    initialBalance: number;
    netProfit: number;
    winRate: number;
  };
  createdAt: string;
}

export interface Trade {
  _id: string;
  backtestId: string;
  timeIn: string;
  type: 'BUY' | 'SELL';
  profit: number;
  sl: number;
  tp: number;
  symbol: string;
  timeframe: string;
  durationSeconds: number;
  comment: string;
  magic: number;
  volume: number;
  isWin: boolean;
  dayOfWeek: number;
  hourOfDay: number;
}

export interface StrategyStats {
  strategy: string;
  magic: number;
  trades: number;
  winningTrades: number;
  losingTrades: number;
  profit: number;
  winRate: number;
  profitFactor: number | null;
  avgProfit: number;
  avgWin: number;
  avgLoss: number;
  buyTrades: number;
  sellTrades: number;
  avgDurationSeconds: number;
  avgDurationFormatted: string;
  totalVolume: number;
  avgVolume: number;
}

export interface Overview {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  netProfit: number;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number;
  avgWin: number;
  avgLoss: number;
  largestWin: number;
  largestLoss: number;
  avgDurationSeconds: number;
  avgDurationFormatted: string;
  expectancy: number;
  sharpeRatio: number;
  symbols: string[];
  totalVolume: number;
  avgVolume: number;
  strategyBreakdown?: StrategyStats[];
}

export interface TimeAnalysis {
  hourly: { hour: number; trades: number; profit: number; winRate: number }[];
  daily: { day: number; dayName: string; trades: number; profit: number; winRate: number }[];
  monthly: { month: string; monthName: string; trades: number; profit: number; winRate: number }[];
  sessions: { name: string; start: number; end: number; trades: number; profit: number; winRate: number }[];
}

export interface StreakDetails {
  length: number;
  startDate: string;
  endDate: string;
  profit: number;
}

export interface RiskAnalysis {
  initialBalance: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  maxDrawdownDuration: number;
  recoveryFactor: number;
  avgRiskReward: number;
  minCapitalAbsolute: number;
  minCapitalRecommended: number;
  streaks: {
    maxWinStreak: number;
    maxLossStreak: number;
    streakHistory: { type: string; length: number }[];
    longestWinStreakDetails?: StreakDetails | null;
    longestLossStreakDetails?: StreakDetails | null;
  };
  equityCurve: { index: number; timeIn: string; profit: number; cumProfit: number; balance: number; drawdown: number }[];
  typeComparison: { buy: TypeStats; sell: TypeStats };
}

export interface TypeStats {
  trades: number;
  profit: number;
  winRate: number;
  avgProfit: number;
}

export interface CSVParseResult {
  headers: string[];
  preview: Record<string, string>[];
  totalRows: number;
}

export interface FilteredSummary {
  totalTrades: number;
  totalProfit: number;
  winRate: number;
  profitFactor: number;
  winningTrades: number;
  losingTrades: number;
}

export interface PaginatedTradesResponse {
  trades: Trade[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  strategies: string[];
  summary: FilteredSummary;
}

