import { Module } from '@nestjs/common';
import { CargosController } from './cargos.controller.js';
import { CargosService } from './cargos.service.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [CargosController],
  providers: [CargosService],
})
export class CargosModule {}
