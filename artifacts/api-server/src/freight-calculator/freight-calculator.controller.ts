import { Controller, Post, Get, Delete, Body, Param, HttpCode, HttpStatus, Inject, UseGuards, Request } from '@nestjs/common';
import { FreightCalculatorService } from './freight-calculator.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('freight-calculator')
export class FreightCalculatorController {
  constructor(@Inject(FreightCalculatorService) private svc: FreightCalculatorService) {}

  @Post('calculate')
  @HttpCode(HttpStatus.OK)
  calculate(@Body() body: any) {
    return this.svc.calculate(body);
  }

  @Post('save')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  save(@Request() req: any, @Body() body: any) {
    const { input, result, label } = body;
    return this.svc.saveCalculation(req.user.id, input, result, label);
  }

  @Get('history')
  @UseGuards(JwtAuthGuard)
  getHistory(@Request() req: any) {
    return this.svc.getHistory(req.user.id);
  }

  @Delete('history/:id')
  @UseGuards(JwtAuthGuard)
  deleteCalculation(@Param('id') id: string, @Request() req: any) {
    return this.svc.deleteCalculation(req.user.id, id);
  }

  @Get('antt-table')
  getAnttTable() {
    return this.svc.getAnttTable();
  }
}
