import { Module } from '@nestjs/common';
import { FreightAnnouncementsController } from './freight-announcements.controller.js';
import { FreightAnnouncementsService } from './freight-announcements.service.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [FreightAnnouncementsController],
  providers: [FreightAnnouncementsService],
})
export class FreightAnnouncementsModule {}
