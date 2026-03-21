import { Controller, Get, UseGuards, Request, Inject } from '@nestjs/common';
import { DashboardService } from './dashboard.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('dashboard')
export class DashboardController {
  constructor(@Inject(DashboardService) private dashboardService: DashboardService) {}

  @Get('stats')
  @UseGuards(JwtAuthGuard)
  getStats(@Request() req: any) {
    return this.dashboardService.getStats(req.user.id, req.user.role);
  }
}
