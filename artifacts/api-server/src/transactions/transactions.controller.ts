import { Controller, Get, Post, Patch, Body, Param, UseGuards, Request, Inject, HttpCode, HttpStatus } from '@nestjs/common';
import { TransactionsService } from './transactions.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('transactions')
export class TransactionsController {
  constructor(@Inject(TransactionsService) private transactionsService: TransactionsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  create(@Body() body: any, @Request() req: any) {
    return this.transactionsService.createTransaction(body, req.user.id);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  getMyTransactions(@Request() req: any) {
    return this.transactionsService.getMyTransactions(req.user.id);
  }

  @Get('stats')
  @UseGuards(JwtAuthGuard)
  getStats(@Request() req: any) {
    return this.transactionsService.getStats(req.user.id);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  getOne(@Param('id') id: string, @Request() req: any) {
    return this.transactionsService.getTransaction(id, req.user.id);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  updateStatus(@Param('id') id: string, @Body() body: { status: string }, @Request() req: any) {
    return this.transactionsService.updateStatus(id, body.status, req.user.id);
  }
}
