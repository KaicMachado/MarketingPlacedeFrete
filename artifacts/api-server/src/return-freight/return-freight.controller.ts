import { Controller, Get, Post, Delete, Patch, Body, Param, Query, UseGuards, Request } from '@nestjs/common';
import { ReturnFreightService } from './return-freight.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('return-freight')
@UseGuards(JwtAuthGuard)
export class ReturnFreightController {
  constructor(private svc: ReturnFreightService) {}

  // Transportadora: registrar rota
  @Post('routes')
  register(@Request() req: any, @Body() body: any) {
    return this.svc.registerRoute(req.user.id, body);
  }

  // Transportadora: listar minhas rotas
  @Get('routes/my')
  myRoutes(@Request() req: any) {
    return this.svc.listMyRoutes(req.user.id);
  }

  // Transportadora: ver matches das minhas rotas
  @Get('routes/matches')
  myMatches(@Request() req: any) {
    return this.svc.getMatchesForCarrier(req.user.id);
  }

  // Transportadora: atualizar status de rota
  @Patch('routes/:id/status')
  updateStatus(@Request() req: any, @Param('id') id: string, @Body() body: { status: string }) {
    return this.svc.updateStatus(req.user.id, id, body.status);
  }

  // Transportadora: deletar rota
  @Delete('routes/:id')
  deleteRoute(@Request() req: any, @Param('id') id: string) {
    return this.svc.deleteRoute(req.user.id, id);
  }

  // Todos: quadro público de retornos disponíveis
  @Get('board')
  board(@Query('originState') originState?: string, @Query('destinationState') destinationState?: string) {
    return this.svc.listPublicReturnBoard({ originState, destinationState });
  }
}
