import { Module } from '@nestjs/common';
import { FreightCalculatorService } from './freight-calculator.service.js';
import { FreightCalculatorController } from './freight-calculator.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [FreightCalculatorController],
  providers: [FreightCalculatorService],
})
export class FreightCalculatorModule {}
