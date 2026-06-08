import { Injectable, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model, Types } from 'mongoose';
import { Trade, TradeDocument } from '../backtest/schemas/trade.schema';
import { Backtest, BacktestDocument } from '../backtest/schemas/backtest.schema';

export interface DateRangeFilter {
  startDate?: string;
  endDate?: string;
}

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(Trade.name) private tradeModel: Model<TradeDocument>,
    @InjectModel(Backtest.name) private backtestModel: Model<BacktestDocument>,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  async getOverview(backtestId: string, filter?: DateRangeFilter) {
    const cacheKey = `analytics:overview:${backtestId}:${filter?.startDate || ''}:${filter?.endDate || ''}`;
    const cached = await this.cacheManager.get(cacheKey);
    if (cached) return cached;

    const trades = await this.getTrades(backtestId, filter);
    if (trades.length === 0) return this.emptyOverview();

    const wins = trades.filter(t => t.profit > 0);
    const losses = trades.filter(t => t.profit <= 0);
    const totalProfit = trades.reduce((s, t) => s + t.profit, 0);
    const grossProfit = wins.reduce((s, t) => s + t.profit, 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + t.profit, 0));
    const avgDuration = trades.reduce((s, t) => s + (t.durationSeconds || 0), 0) / trades.length;
    const totalVolume = trades.reduce((s, t) => s + (t.volume || 0), 0);
    const avgVolume = totalVolume / trades.length;

    // Group by strategy (comment/EMA) and magic
    const strategyMap = new Map<string, any>();
    trades.forEach(t => {
      const strategyName = t.comment ? t.comment.split('/')[0] : 'N/A';
      const key = `${strategyName}-${t.magic || 0}`;
      if (!strategyMap.has(key)) {
        strategyMap.set(key, {
          strategy: strategyName,
          magic: t.magic || 0,
          trades: 0,
          profit: 0,
          wins: 0,
          losses: 0,
          grossProfit: 0,
          grossLoss: 0,
          buyTrades: 0,
          sellTrades: 0,
          totalDuration: 0,
          totalVolume: 0,
        });
      }
      const s = strategyMap.get(key)!;
      s.trades++;
      s.profit += t.profit;
      s.totalDuration += (t.durationSeconds || 0);
      s.totalVolume += (t.volume || 0);
      if (t.type === 'BUY') s.buyTrades++;
      if (t.type === 'SELL') s.sellTrades++;

      if (t.isWin) {
        s.wins++;
        s.grossProfit += t.profit;
      } else {
        s.losses++;
        s.grossLoss += Math.abs(t.profit);
      }
    });

    const strategyBreakdown = Array.from(strategyMap.values()).map(s => {
      const winRate = s.trades > 0 ? (s.wins / s.trades) * 100 : 0;
      const profitFactor = s.grossLoss > 0 ? s.grossProfit / s.grossLoss : Infinity;
      const avgDuration = s.trades > 0 ? Math.round(s.totalDuration / s.trades) : 0;
      return {
        strategy: s.strategy,
        magic: s.magic,
        trades: s.trades,
        winningTrades: s.wins,
        losingTrades: s.losses,
        profit: Math.round(s.profit * 100) / 100,
        winRate: Math.round(winRate * 100) / 100,
        profitFactor: isFinite(profitFactor) ? Math.round(profitFactor * 100) / 100 : null,
        avgProfit: s.trades > 0 ? Math.round((s.profit / s.trades) * 100) / 100 : 0,
        avgWin: s.wins > 0 ? Math.round((s.grossProfit / s.wins) * 100) / 100 : 0,
        avgLoss: s.losses > 0 ? Math.round((s.grossLoss / s.losses) * 100) / 100 : 0,
        buyTrades: s.buyTrades,
        sellTrades: s.sellTrades,
        avgDurationSeconds: avgDuration,
        avgDurationFormatted: this.formatDuration(avgDuration),
        totalVolume: Math.round(s.totalVolume * 100) / 100,
        avgVolume: s.trades > 0 ? Math.round((s.totalVolume / s.trades) * 100) / 100 : 0,
      };
    });

    const result = {
      totalTrades: trades.length,
      winningTrades: wins.length,
      losingTrades: losses.length,
      winRate: (wins.length / trades.length) * 100,
      netProfit: Math.round(totalProfit * 100) / 100,
      grossProfit: Math.round(grossProfit * 100) / 100,
      grossLoss: Math.round(grossLoss * 100) / 100,
      profitFactor: grossLoss > 0 ? Math.round((grossProfit / grossLoss) * 100) / 100 : Infinity,
      avgWin: wins.length > 0 ? Math.round((grossProfit / wins.length) * 100) / 100 : 0,
      avgLoss: losses.length > 0 ? Math.round((grossLoss / losses.length) * 100) / 100 : 0,
      largestWin: wins.length > 0 ? Math.max(...wins.map(t => t.profit)) : 0,
      largestLoss: losses.length > 0 ? Math.min(...losses.map(t => t.profit)) : 0,
      avgDurationSeconds: Math.round(avgDuration),
      avgDurationFormatted: this.formatDuration(avgDuration),
      expectancy: Math.round((totalProfit / trades.length) * 100) / 100,
      sharpeRatio: this.calcSharpeRatio(trades),
      symbols: [...new Set(trades.map(t => t.symbol))],
      totalVolume: Math.round(totalVolume * 100) / 100,
      avgVolume: Math.round(avgVolume * 100) / 100,
      strategyBreakdown,
    };

    await this.cacheManager.set(cacheKey, result, 300000);
    return result;
  }

  async getTimeAnalysis(backtestId: string, filter?: DateRangeFilter) {
    const cacheKey = `analytics:time:${backtestId}:${filter?.startDate || ''}:${filter?.endDate || ''}`;
    const cached = await this.cacheManager.get(cacheKey);
    if (cached) return cached;

    const trades = await this.getTrades(backtestId, filter);

    const hourly = Array.from({ length: 24 }, (_, h) => {
      const hourTrades = trades.filter(t => t.hourOfDay === h);
      return {
        hour: h,
        trades: hourTrades.length,
        profit: Math.round(hourTrades.reduce((s, t) => s + t.profit, 0) * 100) / 100,
        winRate: hourTrades.length > 0
          ? Math.round((hourTrades.filter(t => t.isWin).length / hourTrades.length) * 10000) / 100
          : 0,
      };
    });

    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const daily = Array.from({ length: 7 }, (_, d) => {
      const dayTrades = trades.filter(t => t.dayOfWeek === d);
      return {
        day: d,
        dayName: dayNames[d],
        trades: dayTrades.length,
        profit: Math.round(dayTrades.reduce((s, t) => s + t.profit, 0) * 100) / 100,
        winRate: dayTrades.length > 0
          ? Math.round((dayTrades.filter(t => t.isWin).length / dayTrades.length) * 10000) / 100
          : 0,
      };
    });

    const monthNames = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyMap = new Map<string, any>();
    trades.forEach(t => {
      const key = `${t.year}-${String(t.monthOfYear).padStart(2, '0')}`;
      if (!monthlyMap.has(key)) {
        monthlyMap.set(key, { month: key, monthName: `${monthNames[t.monthOfYear]} ${t.year}`, trades: 0, profit: 0, wins: 0 });
      }
      const m = monthlyMap.get(key)!;
      m.trades++;
      m.profit += t.profit;
      if (t.isWin) m.wins++;
    });
    const monthly = Array.from(monthlyMap.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .map(m => ({
        ...m,
        profit: Math.round(m.profit * 100) / 100,
        winRate: m.trades > 0 ? Math.round((m.wins / m.trades) * 10000) / 100 : 0,
      }));

    const sessions = [
      { name: 'Asian', start: 0, end: 8 },
      { name: 'London', start: 8, end: 16 },
      { name: 'New York', start: 13, end: 22 },
    ].map(session => {
      const sessionTrades = trades.filter(t =>
        t.hourOfDay >= session.start && t.hourOfDay < session.end,
      );
      return {
        ...session,
        trades: sessionTrades.length,
        profit: Math.round(sessionTrades.reduce((s, t) => s + t.profit, 0) * 100) / 100,
        winRate: sessionTrades.length > 0
          ? Math.round((sessionTrades.filter(t => t.isWin).length / sessionTrades.length) * 10000) / 100
          : 0,
      };
    });

    const result = { hourly, daily, monthly, sessions };
    await this.cacheManager.set(cacheKey, result, 300000);
    return result;
  }

  async getRiskAnalysis(backtestId: string, filter?: DateRangeFilter) {
    const cacheKey = `analytics:risk:${backtestId}:${filter?.startDate || ''}:${filter?.endDate || ''}`;
    const cached = await this.cacheManager.get(cacheKey);
    if (cached) return cached;

    const backtest = await this.backtestModel.findById(backtestId).exec();
    const initialBalance = backtest?.metadata?.initialBalance || 10000;

    const trades = await this.getTrades(backtestId, filter);

    let cumProfit = 0;
    let peak = 0;
    let maxDrawdown = 0;
    let maxDrawdownPercent = 0;
    let maxDrawdownDuration = 0;
    let currentDrawdownStart: number | null = null;

    const equityCurve = trades.map((t, i) => {
      cumProfit += t.profit;
      if (cumProfit > peak) {
        peak = cumProfit;
        currentDrawdownStart = null;
      }
      const drawdown = peak - cumProfit;
      if (drawdown > 0 && currentDrawdownStart === null) {
        currentDrawdownStart = i;
      }
      if (drawdown > maxDrawdown) {
        maxDrawdown = drawdown;
        maxDrawdownDuration = currentDrawdownStart !== null ? i - currentDrawdownStart : 0;
      }
      const accountPeak = initialBalance + peak;
      if (accountPeak > 0) {
        const ddPercent = (drawdown / accountPeak) * 100;
        if (ddPercent > maxDrawdownPercent) maxDrawdownPercent = ddPercent;
      }
      return {
        index: i,
        timeIn: t.timeIn,
        profit: t.profit,
        cumProfit: Math.round(cumProfit * 100) / 100,
        balance: Math.round((initialBalance + cumProfit) * 100) / 100,
        drawdown: Math.round(drawdown * 100) / 100,
      };
    });

    const streaks = this.calcStreaks(trades);

    const rrRatios = trades
      .filter(t => t.sl > 0 && t.tp > 0)
      .map(t => {
        const entry = (t.tp + t.sl) / 2;
        const risk = Math.abs(entry - t.sl);
        const reward = Math.abs(t.tp - entry);
        return risk > 0 ? reward / risk : 0;
      })
      .filter(r => r > 0);

    const avgRR = rrRatios.length > 0
      ? Math.round((rrRatios.reduce((s, r) => s + r, 0) / rrRatios.length) * 100) / 100
      : 0;

    const buyTrades = trades.filter(t => t.type === 'BUY');
    const sellTrades = trades.filter(t => t.type === 'SELL');

    const minCapitalAbsolute = Math.round(maxDrawdown * 100) / 100;
    const minCapitalRecommended = Math.round((maxDrawdown * 1.5) * 100) / 100;

    const result = {
      initialBalance,
      maxDrawdown: Math.round(maxDrawdown * 100) / 100,
      maxDrawdownPercent: Math.round(maxDrawdownPercent * 100) / 100,
      maxDrawdownDuration,
      recoveryFactor: maxDrawdown > 0 ? Math.round((cumProfit / maxDrawdown) * 100) / 100 : Infinity,
      avgRiskReward: avgRR,
      minCapitalAbsolute,
      minCapitalRecommended,
      streaks,
      equityCurve,
      typeComparison: {
        buy: this.calcTypeStats(buyTrades),
        sell: this.calcTypeStats(sellTrades),
      },
    };

    await this.cacheManager.set(cacheKey, result, 300000);
    return result;
  }

  async getAdvanced(backtestId: string, filter?: DateRangeFilter) {
    const cacheKey = `analytics:advanced:${backtestId}:${filter?.startDate || ''}:${filter?.endDate || ''}`;
    const cached = await this.cacheManager.get(cacheKey);
    if (cached) return cached;

    const trades = await this.getTrades(backtestId, filter);

    const profits = trades.map(t => t.profit);
    const min = Math.min(...profits);
    const max = Math.max(...profits);
    const bucketSize = (max - min) / 20 || 1;
    const distribution = Array.from({ length: 20 }, (_, i) => {
      const low = min + i * bucketSize;
      const high = low + bucketSize;
      const count = profits.filter(p => p >= low && (i === 19 ? p <= high : p < high)).length;
      return { range: `${low.toFixed(1)} to ${high.toFixed(1)}`, low: Math.round(low * 100) / 100, high: Math.round(high * 100) / 100, count };
    });

    const durationProfit = trades
      .filter(t => t.durationSeconds > 0)
      .map(t => ({ duration: t.durationSeconds, durationMinutes: Math.round(t.durationSeconds / 60), profit: t.profit, type: t.type, symbol: t.symbol }));

    const symbolMap = new Map<string, any>();
    trades.forEach(t => {
      if (!symbolMap.has(t.symbol)) symbolMap.set(t.symbol, { symbol: t.symbol, trades: 0, profit: 0, wins: 0 });
      const s = symbolMap.get(t.symbol)!;
      s.trades++; s.profit += t.profit; if (t.isWin) s.wins++;
    });
    const symbolBreakdown = Array.from(symbolMap.values()).map(s => ({
      ...s, profit: Math.round(s.profit * 100) / 100, winRate: s.trades > 0 ? Math.round((s.wins / s.trades) * 10000) / 100 : 0,
    }));

    const result = { distribution, durationProfit, symbolBreakdown };
    await this.cacheManager.set(cacheKey, result, 300000);
    return result;
  }

  private async getTrades(backtestId: string, filter?: DateRangeFilter): Promise<TradeDocument[]> {
    const query: any = { backtestId: new Types.ObjectId(backtestId) };
    
    if (filter?.startDate || filter?.endDate) {
      query.timeIn = {};
      if (filter.startDate) query.timeIn.$gte = new Date(filter.startDate);
      if (filter.endDate) {
        const end = new Date(filter.endDate);
        end.setHours(23, 59, 59, 999);
        query.timeIn.$lte = end;
      }
    }
    
    return this.tradeModel.find(query).sort({ timeIn: 1 }).lean().exec();
  }

  private calcSharpeRatio(trades: any[]): number {
    if (trades.length < 2) return 0;
    const returns = trades.map(t => t.profit);
    const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
    const variance = returns.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / (returns.length - 1);
    const stdDev = Math.sqrt(variance);
    return stdDev > 0 ? Math.round((mean / stdDev) * Math.sqrt(252) * 100) / 100 : 0;
  }

  private calcStreaks(trades: any[]) {
    if (trades.length === 0) {
      return {
        maxWinStreak: 0,
        maxLossStreak: 0,
        streakHistory: [],
        longestWinStreakDetails: null,
        longestLossStreakDetails: null,
      };
    }

    let maxWinStreak = 0;
    let maxLossStreak = 0;
    let currentWin = 0;
    let currentLoss = 0;
    
    let longestWinStartIdx = -1;
    let longestWinEndIdx = -1;
    let longestLossStartIdx = -1;
    let longestLossEndIdx = -1;

    let currentWinStartIdx = -1;
    let currentLossStartIdx = -1;

    const streakHistory: any[] = [];

    trades.forEach((t, i) => {
      if (t.isWin) {
        if (currentWin === 0) {
          currentWinStartIdx = i;
        }
        currentWin++;

        if (currentLoss > 0) {
          streakHistory.push({ type: 'loss', length: currentLoss, startIdx: currentLossStartIdx, endIdx: i - 1 });
          if (currentLoss > maxLossStreak) {
            maxLossStreak = currentLoss;
            longestLossStartIdx = currentLossStartIdx;
            longestLossEndIdx = i - 1;
          }
          currentLoss = 0;
        }

        if (currentWin > maxWinStreak) {
          maxWinStreak = currentWin;
          longestWinStartIdx = currentWinStartIdx;
          longestWinEndIdx = i;
        }
      } else {
        if (currentLoss === 0) {
          currentLossStartIdx = i;
        }
        currentLoss++;

        if (currentWin > 0) {
          streakHistory.push({ type: 'win', length: currentWin, startIdx: currentWinStartIdx, endIdx: i - 1 });
          if (currentWin > maxWinStreak) {
            maxWinStreak = currentWin;
            longestWinStartIdx = currentWinStartIdx;
            longestWinEndIdx = i - 1;
          }
          currentWin = 0;
        }

        if (currentLoss > maxLossStreak) {
          maxLossStreak = currentLoss;
          longestLossStartIdx = currentLossStartIdx;
          longestLossEndIdx = i;
        }
      }
    });

    if (currentWin > 0) {
      streakHistory.push({ type: 'win', length: currentWin, startIdx: currentWinStartIdx, endIdx: trades.length - 1 });
      if (currentWin > maxWinStreak) {
        maxWinStreak = currentWin;
        longestWinStartIdx = currentWinStartIdx;
        longestWinEndIdx = trades.length - 1;
      }
    }
    if (currentLoss > 0) {
      streakHistory.push({ type: 'loss', length: currentLoss, startIdx: currentLossStartIdx, endIdx: trades.length - 1 });
      if (currentLoss > maxLossStreak) {
        maxLossStreak = currentLoss;
        longestLossStartIdx = currentLossStartIdx;
        longestLossEndIdx = trades.length - 1;
      }
    }

    const getStreakDetails = (startIdx: number, endIdx: number) => {
      if (startIdx === -1 || endIdx === -1) return null;
      const streakTrades = trades.slice(startIdx, endIdx + 1);
      const profit = streakTrades.reduce((s, t) => s + t.profit, 0);
      return {
        length: streakTrades.length,
        startDate: streakTrades[0].timeIn,
        endDate: streakTrades[streakTrades.length - 1].timeIn,
        profit: Math.round(profit * 100) / 100,
      };
    };

    const longestWinStreakDetails = getStreakDetails(longestWinStartIdx, longestWinEndIdx);
    const longestLossStreakDetails = getStreakDetails(longestLossStartIdx, longestLossEndIdx);

    return {
      maxWinStreak,
      maxLossStreak,
      streakHistory,
      longestWinStreakDetails,
      longestLossStreakDetails,
    };
  }

  private calcTypeStats(trades: any[]) {
    if (trades.length === 0) return { trades: 0, profit: 0, winRate: 0, avgProfit: 0 };
    const profit = trades.reduce((s, t) => s + t.profit, 0);
    const wins = trades.filter(t => t.isWin).length;
    return {
      trades: trades.length,
      profit: Math.round(profit * 100) / 100,
      winRate: Math.round((wins / trades.length) * 10000) / 100,
      avgProfit: Math.round((profit / trades.length) * 100) / 100,
    };
  }

  private formatDuration(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }

  private emptyOverview() {
    return {
      totalTrades: 0, winningTrades: 0, losingTrades: 0, winRate: 0, netProfit: 0,
      grossProfit: 0, grossLoss: 0, profitFactor: 0, avgWin: 0, avgLoss: 0,
      largestWin: 0, largestLoss: 0, avgDurationSeconds: 0, avgDurationFormatted: '0m',
      expectancy: 0, sharpeRatio: 0, symbols: [], totalVolume: 0, avgVolume: 0, strategyBreakdown: [],
    };
  }
}
