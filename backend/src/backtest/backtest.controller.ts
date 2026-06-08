import { Controller, Get, Delete, Param, UseGuards, Request, Query } from '@nestjs/common';
import { BacktestService } from './backtest.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('api/backtests')
export class BacktestController {
  constructor(private backtestService: BacktestService) {}

  @Get()
  findAll(@Request() req) {
    return this.backtestService.findAllByUser(req.user.userId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req) {
    return this.backtestService.findById(id, req.user.userId);
  }

  @Delete(':id')
  delete(@Param('id') id: string, @Request() req) {
    return this.backtestService.delete(id, req.user.userId);
  }

  @Get(':id/trades')
  getTrades(@Param('id') id: string, @Request() req) {
    return this.backtestService.findById(id, req.user.userId).then(() =>
      this.backtestService.getTradesByBacktest(id),
    );
  }

  @Get(':id/trades-paginated')
  async getTradesPaginated(
    @Param('id') id: string,
    @Request() req,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('strategy') strategy?: string,
    @Query('type') type?: string,
    @Query('daysOfWeek') daysOfWeek?: string,
  ) {
    await this.backtestService.findById(id, req.user.userId);
    return this.backtestService.getTradesPaginated(id, {
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 50,
      startDate,
      endDate,
      strategy,
      type,
      daysOfWeek,
    });
  }
}

