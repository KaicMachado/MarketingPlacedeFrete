import { Module } from '@nestjs/common';
import { ReturnFreightController } from './return-freight.controller.js';
import { ReturnFreightService } from './return-freight.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [ReturnFreightController],
  providers: [ReturnFreightService],
  exports: [ReturnFreightService],
})
export class ReturnFreightModule {}
