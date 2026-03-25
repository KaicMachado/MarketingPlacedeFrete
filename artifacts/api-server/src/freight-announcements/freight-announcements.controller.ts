import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  Request,
  Patch,
  Inject,
} from '@nestjs/common';
import { FreightAnnouncementsService } from './freight-announcements.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('freight-announcements')
@UseGuards(JwtAuthGuard)
export class FreightAnnouncementsController {
  constructor(@Inject(FreightAnnouncementsService) private readonly service: FreightAnnouncementsService) {}

  @Post()
  create(@Body() dto: any, @Request() req: any) {
    return this.service.create(dto, req.user.id);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get('my')
  findMy(@Request() req: any) {
    return this.service.findMy(req.user.id);
  }

  @Get('my-interests')
  getMyInterests(@Request() req: any) {
    return this.service.getMyInterests(req.user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id/close')
  close(@Param('id') id: string, @Request() req: any) {
    return this.service.close(id, req.user.id);
  }

  @Post(':id/interest')
  showInterest(@Param('id') id: string, @Request() req: any) {
    return this.service.showInterest(id, req.user.id);
  }

  @Get(':id/interests')
  getInterests(@Param('id') id: string, @Request() req: any) {
    return this.service.getInterests(id, req.user.id);
  }
}
