import { Injectable, NotFoundException, ForbiddenException, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model, Types } from 'mongoose';
import { Backtest, BacktestDocument } from './schemas/backtest.schema';
import { Trade, TradeDocument } from './schemas/trade.schema';
import { CreateBacktestDto } from './dto/create-backtest.dto';

@Injectable()
export class BacktestService {
  constructor(
    @InjectModel(Backtest.name) private backtestModel: Model<BacktestDocument>,
    @InjectModel(Trade.name) private tradeModel: Model<TradeDocument>,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  async create(userId: string, dto: CreateBacktestDto): Promise<BacktestDocument> {
    return this.backtestModel.create({
      userId: new Types.ObjectId(userId),
      ...dto,
    });
  }

  async findAllByUser(userId: string): Promise<BacktestDocument[]> {
    return this.backtestModel
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .exec();
  }

  async findById(id: string, userId: string): Promise<BacktestDocument> {
    const backtest = await this.backtestModel.findById(id);
    if (!backtest) throw new NotFoundException('Backtest not found');
    if (backtest.userId.toString() !== userId) throw new ForbiddenException();
    return backtest;
  }

  async delete(id: string, userId: string): Promise<void> {
    const backtest = await this.findById(id, userId);
    await this.tradeModel.deleteMany({ backtestId: backtest._id });
    await this.backtestModel.findByIdAndDelete(id);
    
    // Clear caches
    const keys = [
      `analytics:overview:${id}`,
      `analytics:time:${id}`,
      `analytics:risk:${id}`,
      `analytics:advanced:${id}`,
    ];
    for (const key of keys) {
      await this.cacheManager.del(key).catch(() => {});
    }
  }

  async getTradesByBacktest(backtestId: string): Promise<TradeDocument[]> {
    return this.tradeModel
      .find({ backtestId: new Types.ObjectId(backtestId) })
      .sort({ timeIn: 1 })
      .exec();
  }

  async getTradesPaginated(
    backtestId: string,
    query: {
      page: number;
      limit: number;
      startDate?: string;
      endDate?: string;
      strategy?: string;
      type?: string;
      daysOfWeek?: string;
    },
  ) {
    const { page, limit, startDate, endDate, strategy, type, daysOfWeek } = query;
    const filter: any = { backtestId: new Types.ObjectId(backtestId) };

    if (startDate || endDate) {
      filter.timeIn = {};
      if (startDate) {
        filter.timeIn.$gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.timeIn.$lte = end;
      }
    }

    if (type) {
      filter.type = type.toUpperCase();
    }

    if (daysOfWeek) {
      const days = daysOfWeek.split(',').map(Number).filter(n => !isNaN(n));
      if (days.length > 0) {
        filter.dayOfWeek = { $in: days };
      }
    }

    if (strategy) {
      if (strategy === 'N/A') {
        filter.$or = [
          { comment: null },
          { comment: '' },
          { comment: { $not: /\// } }
        ];
      } else {
        const escaped = strategy.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter.comment = { $regex: new RegExp('^' + escaped + '(/|$)', 'i') };
      }
    }

    const skip = (page - 1) * limit;

    const [trades, total, statsResult] = await Promise.all([
      this.tradeModel
        .find(filter)
        .sort({ timeIn: 1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.tradeModel.countDocuments(filter).exec(),
      this.tradeModel.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            totalProfit: { $sum: '$profit' },
            winningTrades: {
              $sum: { $cond: [{ $gt: ['$profit', 0] }, 1, 0] }
            },
            losingTrades: {
              $sum: { $cond: [{ $lte: ['$profit', 0] }, 1, 0] }
            },
            grossProfit: {
              $sum: { $cond: [{ $gt: ['$profit', 0] }, '$profit', 0] }
            },
            grossLoss: {
              $sum: { $cond: [{ $lte: ['$profit', 0] }, { $abs: '$profit' }, 0] }
            }
          }
        }
      ]).exec()
    ]);

    const summaryData = statsResult[0] || {
      totalProfit: 0,
      winningTrades: 0,
      losingTrades: 0,
      grossProfit: 0,
      grossLoss: 0,
    };

    const profitFactor = summaryData.grossLoss > 0
      ? Math.round((summaryData.grossProfit / summaryData.grossLoss) * 100) / 100
      : (summaryData.grossProfit > 0 ? 999.99 : 0);

    const winRate = total > 0
      ? Math.round((summaryData.winningTrades / total) * 10000) / 100
      : 0;

    const backtest = await this.backtestModel.findById(backtestId).exec();
    const strategies = backtest && backtest.strategy
      ? backtest.strategy.split(', ').map(s => s.trim()).filter(Boolean)
      : [];

    return {
      trades,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      strategies,
      summary: {
        totalTrades: total,
        totalProfit: Math.round(summaryData.totalProfit * 100) / 100,
        winRate,
        profitFactor,
        winningTrades: summaryData.winningTrades,
        losingTrades: summaryData.losingTrades,
      }
    };
  }
}

