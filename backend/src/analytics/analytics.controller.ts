import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AnalyticsService } from './analytics.service';

@UseGuards(JwtAuthGuard)
@Controller('api/analytics')
export class AnalyticsController {
  constructor(private analyticsService: AnalyticsService) {}

  @Get(':backtestId/overview')
  getOverview(
    @Param('backtestId') id: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.analyticsService.getOverview(id, { startDate, endDate });
  }

  @Get(':backtestId/time-analysis')
  getTimeAnalysis(
    @Param('backtestId') id: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.analyticsService.getTimeAnalysis(id, { startDate, endDate });
  }

  @Get(':backtestId/risk-analysis')
  getRiskAnalysis(
    @Param('backtestId') id: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.analyticsService.getRiskAnalysis(id, { startDate, endDate });
  }

  @Get(':backtestId/advanced')
  getAdvanced(
    @Param('backtestId') id: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.analyticsService.getAdvanced(id, { startDate, endDate });
  }
}
