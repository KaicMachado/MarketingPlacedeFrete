import { Controller, Get, Post, Param, UseGuards, Request, Inject } from '@nestjs/common';
import { FavoriteCarriersService } from './favorite-carriers.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('favorite-carriers')
@UseGuards(JwtAuthGuard)
export class FavoriteCarriersController {
  constructor(@Inject(FavoriteCarriersService) private svc: FavoriteCarriersService) {}

  @Get()
  getCompleted(@Request() req: any) {
    return this.svc.getCompletedCarriers(req.user.id);
  }

  @Get('favorited')
  getFavorited(@Request() req: any) {
    return this.svc.getFavoritedOnly(req.user.id);
  }

  @Post(':transportadoraId/toggle')
  toggle(@Param('transportadoraId') transportadoraId: string, @Request() req: any) {
    return this.svc.toggleFavorite(req.user.id, transportadoraId, req.user.role);
  }
}
