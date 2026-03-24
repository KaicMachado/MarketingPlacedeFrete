import { Module } from '@nestjs/common';
import { FreightCalculatorService } from './freight-calculator.service.js';
import { FreightCalculatorController } from './freight-calculator.controller.js';

@Module({
  controllers: [FreightCalculatorController],
  providers: [FreightCalculatorService],
})
export class FreightCalculatorModule {}
