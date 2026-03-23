import { Controller, Get, UseGuards, Request, Inject } from '@nestjs/common';
import { NotificationsService } from './notifications.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('notifications')
export class NotificationsController {
  constructor(@Inject(NotificationsService) private notificationsService: NotificationsService) {}

  @Get('counts')
  @UseGuards(JwtAuthGuard)
  getCounts(@Request() req: any) {
    return this.notificationsService.getCounts(req.user.id, req.user.role);
  }
}
