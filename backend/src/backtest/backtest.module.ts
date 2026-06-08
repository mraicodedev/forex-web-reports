import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BacktestController } from './backtest.controller';
import { BacktestService } from './backtest.service';
import { Backtest, BacktestSchema } from './schemas/backtest.schema';
import { Trade, TradeSchema } from './schemas/trade.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Backtest.name, schema: BacktestSchema },
      { name: Trade.name, schema: TradeSchema },
    ]),
  ],
  controllers: [BacktestController],
  providers: [BacktestService],
  exports: [BacktestService],
})
export class BacktestModule {}
