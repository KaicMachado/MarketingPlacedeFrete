import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Request, Inject } from '@nestjs/common';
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

  @Get()
  @UseGuards(JwtAuthGuard)
  getAll(@Request() req: any) {
    return this.notificationsService.getAll(req.user.id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Body() body: { message: string; type?: string; link?: string }, @Request() req: any) {
    return this.notificationsService.create(req.user.id, body.message, body.type, body.link);
  }

  @Patch(':id/read')
  @UseGuards(JwtAuthGuard)
  markAsRead(@Param('id') id: string, @Request() req: any) {
    return this.notificationsService.markAsRead(id, req.user.id);
  }

  @Patch('read-all')
  @UseGuards(JwtAuthGuard)
  markAllAsRead(@Request() req: any) {
    return this.notificationsService.markAllAsRead(req.user.id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  delete(@Param('id') id: string, @Request() req: any) {
    return this.notificationsService.delete(id, req.user.id);
  }
}
