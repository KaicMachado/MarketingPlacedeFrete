import { Controller, Post, Get, Body, HttpCode, HttpStatus, Inject } from '@nestjs/common';
import { FreightCalculatorService } from './freight-calculator.service.js';

@Controller('freight-calculator')
export class FreightCalculatorController {
  constructor(@Inject(FreightCalculatorService) private svc: FreightCalculatorService) {}

  @Post('calculate')
  @HttpCode(HttpStatus.OK)
  calculate(@Body() body: any) {
    return this.svc.calculate(body);
  }

  @Get('antt-table')
  getAnttTable() {
    return this.svc.getAnttTable();
  }
}
