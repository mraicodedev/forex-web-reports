import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type TradeDocument = Trade & Document;

@Schema({ timestamps: true })
export class Trade {
  @Prop({ type: Types.ObjectId, ref: 'Backtest', required: true, index: true })
  backtestId: Types.ObjectId;

  @Prop({ required: true })
  timeIn: Date;

  @Prop()
  timeOut: Date;

  @Prop({ required: true, enum: ['BUY', 'SELL'] })
  type: string;

  @Prop({ required: true })
  profit: number;

  @Prop()
  sl: number;

  @Prop()
  tp: number;

  @Prop({ required: true, index: true })
  symbol: string;

  @Prop()
  timeframe: string;

  @Prop()
  durationSeconds: number;

  @Prop()
  comment: string;

  @Prop()
  magic: number;

  @Prop()
  volume: number;

  // Computed fields for fast querying
  @Prop({ required: true })
  isWin: boolean;

  @Prop({ min: 0, max: 6 })
  dayOfWeek: number;

  @Prop({ min: 0, max: 23 })
  hourOfDay: number;

  @Prop({ min: 1, max: 12 })
  monthOfYear: number;

  @Prop()
  year: number;
}

export const TradeSchema = SchemaFactory.createForClass(Trade);

// Compound indexes for analytics queries
TradeSchema.index({ backtestId: 1, timeIn: 1 });
TradeSchema.index({ backtestId: 1, hourOfDay: 1 });
TradeSchema.index({ backtestId: 1, dayOfWeek: 1 });
TradeSchema.index({ backtestId: 1, symbol: 1 });
