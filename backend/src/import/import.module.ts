import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ImportController } from './import.controller';
import { ImportService } from './import.service';
import { Backtest, BacktestSchema } from '../backtest/schemas/backtest.schema';
import { Trade, TradeSchema } from '../backtest/schemas/trade.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Backtest.name, schema: BacktestSchema },
      { name: Trade.name, schema: TradeSchema },
    ]),
  ],
  controllers: [ImportController],
  providers: [ImportService],
})
export class ImportModule {}
