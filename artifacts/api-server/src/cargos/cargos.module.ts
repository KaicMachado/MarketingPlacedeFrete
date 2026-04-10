import { Module } from '@nestjs/common';
import { CargosController } from './cargos.controller.js';
import { CargosService } from './cargos.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { ReturnFreightModule } from '../return-freight/return-freight.module.js';

@Module({
  imports: [AuthModule, NotificationsModule, ReturnFreightModule],
  controllers: [CargosController],
  providers: [CargosService],
})
export class CargosModule {}
