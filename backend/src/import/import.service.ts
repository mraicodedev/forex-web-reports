import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { parse } from 'csv-parse/sync';
import { Backtest, BacktestDocument } from '../backtest/schemas/backtest.schema';
import { Trade, TradeDocument } from '../backtest/schemas/trade.schema';

@Injectable()
export class ImportService {
  constructor(
    @InjectModel(Backtest.name) private backtestModel: Model<BacktestDocument>,
    @InjectModel(Trade.name) private tradeModel: Model<TradeDocument>,
  ) {}

  parseHeaders(csvContent: string): { headers: string[]; preview: any[]; totalRows: number } {
    try {
      const records = parse(csvContent, {
        columns: (headers: string[]) => {
          const counts: Record<string, number> = {};
          return headers.map(h => {
            if (counts[h]) {
              counts[h]++;
              return `${h}_${counts[h] - 1}`;
            }
            counts[h] = 1;
            return h;
          });
        },
        skip_empty_lines: true,
        trim: true,
        relax_quotes: true,
      });

      const headers = records.length > 0 ? Object.keys(records[0] as Record<string, unknown>) : [];
      const preview = records.slice(0, 5);

      return { headers, preview, totalRows: records.length };
    } catch (error) {
      throw new BadRequestException(`Failed to parse CSV: ${error.message}`);
    }
  }

  async executeImport(
    userId: string,
    csvContent: string,
    fieldMapping: Record<string, string>,
    backtestName: string,
    fileName: string,
    sourceFormat: string = 'custom',
    initialBalance: number = 10000,
  ) {
    const records = parse(csvContent, {
      columns: (headers: string[]) => {
        const counts: Record<string, number> = {};
        return headers.map(h => {
          if (counts[h]) {
            counts[h]++;
            return `${h}_${counts[h] - 1}`;
          }
          counts[h] = 1;
          return h;
        });
      },
      skip_empty_lines: true,
      trim: true,
      relax_quotes: true,
    });

    if (records.length === 0) {
      throw new BadRequestException('CSV file is empty');
    }

    // Create backtest session
    const backtest = await this.backtestModel.create({
      userId: new Types.ObjectId(userId),
      name: backtestName,
      fileName,
      sourceFormat,
      fieldMapping,
      totalTrades: records.length,
    });

    // Map and insert trades
    const trades = records.map((record: any) => {
      const mapped = this.mapRecord(record, fieldMapping);
      const timeIn = this.parseDate(mapped.timeIn);
      const timeOut = mapped.timeOut ? this.parseDate(mapped.timeOut) : undefined;
      const profit = parseFloat(mapped.profit) || 0;

      // Extract magic number: check mapping first, fallback to comment (e.g., "EMA34_BUY/345890" -> 345890)
      let magic = parseInt(mapped.magic) || 0;
      let comment = mapped.comment || '';
      if (!magic && comment.includes('/')) {
        const parts = comment.split('/');
        magic = parseInt(parts[parts.length - 1]) || 0;
      }

      return {
        backtestId: backtest._id,
        timeIn,
        timeOut,
        type: (mapped.type || 'BUY').toUpperCase(),
        profit,
        sl: parseFloat(mapped.sl) || 0,
        tp: parseFloat(mapped.tp) || 0,
        symbol: mapped.symbol || 'UNKNOWN',
        timeframe: mapped.timeframe || '',
        durationSeconds: parseInt(mapped.durationSeconds) || 0,
        comment,
        magic,
        volume: parseFloat(mapped.volume) || 0,
        isWin: profit > 0,
        dayOfWeek: timeIn.getDay(),
        hourOfDay: timeIn.getHours(),
        monthOfYear: timeIn.getMonth() + 1,
        year: timeIn.getFullYear(),
      };
    });

    await this.tradeModel.insertMany(trades);

    // Update backtest metadata
    const symbols = [...new Set(trades.map(t => t.symbol))];
    const timeframes = [...new Set(trades.map(t => t.timeframe).filter(Boolean))];
    const strategies = [...new Set(
      trades.map(t => t.comment.split('/')[0]).filter(Boolean),
    )];
    const netProfit = trades.reduce((sum, t) => sum + t.profit, 0);
    const winRate = (trades.filter(t => t.isWin).length / trades.length) * 100;

    await this.backtestModel.findByIdAndUpdate(backtest._id, {
      symbols,
      timeframe: timeframes[0] || '',
      strategy: strategies.join(', '),
      metadata: {
        startDate: trades[0]?.timeIn,
        endDate: trades[trades.length - 1]?.timeIn,
        initialBalance,
        netProfit: Math.round(netProfit * 100) / 100,
        winRate: Math.round(winRate * 100) / 100,
      },
    });

    return this.backtestModel.findById(backtest._id);
  }

  private mapRecord(record: any, mapping: Record<string, string>): any {
    const result: any = {};
    for (const [dbField, csvHeader] of Object.entries(mapping)) {
      result[dbField] = record[csvHeader] ?? '';
    }
    return result;
  }

  private parseDate(dateStr: string): Date {
    if (!dateStr) return new Date();
    // Handle MT5 format: "2026.01.05 14:45:00"
    const cleaned = dateStr.replace(/\./g, '-').trim();
    const date = new Date(cleaned);
    if (isNaN(date.getTime())) {
      // Try alternative formats
      const parts = dateStr.match(/(\d{4})[.\-/](\d{2})[.\-/](\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
      if (parts) {
        return new Date(
          parseInt(parts[1]), parseInt(parts[2]) - 1, parseInt(parts[3]),
          parseInt(parts[4]), parseInt(parts[5]), parseInt(parts[6]),
        );
      }
      return new Date();
    }
    return date;
  }
}
