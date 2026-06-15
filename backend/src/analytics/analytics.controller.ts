import { Controller, DefaultValuePipe, Get, ParseIntPipe, Query } from '@nestjs/common';
import { AnalyticsService, DashboardPayload } from './analytics.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  @Get('dashboard')
  dashboard(
    @Query('months', new DefaultValuePipe(6), ParseIntPipe) months: number,
  ): Promise<DashboardPayload> {
    return this.service.getDashboard(Math.min(Math.max(months, 1), 24));
  }
}
