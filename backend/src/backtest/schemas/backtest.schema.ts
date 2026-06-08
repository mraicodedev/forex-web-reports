import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type BacktestDocument = Backtest & Document;

@Schema({ timestamps: true })
export class Backtest {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ trim: true })
  description: string;

  @Prop({ required: true })
  fileName: string;

  @Prop({ type: [String], default: [] })
  symbols: string[];

  @Prop()
  timeframe: string;

  @Prop()
  strategy: string;

  @Prop({ default: 0 })
  totalTrades: number;

  @Prop({ type: Object, default: {} })
  fieldMapping: Record<string, string>;

  @Prop({ default: 'custom', enum: ['mt5', 'mt4', 'ctrader', 'tradingview', 'custom'] })
  sourceFormat: string;

  @Prop({ type: Object, default: {} })
  metadata: {
    startDate: Date;
    endDate: Date;
    initialBalance: number;
    netProfit: number;
    winRate: number;
  };
}

export const BacktestSchema = SchemaFactory.createForClass(Backtest);
