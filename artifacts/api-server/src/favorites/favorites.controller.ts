import { Controller, Get, Post, Delete, Param, UseGuards, Request, Inject, HttpCode, HttpStatus } from '@nestjs/common';
import { FavoritesService } from './favorites.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('favorites')
export class FavoritesController {
  constructor(@Inject(FavoritesService) private favoritesService: FavoritesService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  getMyFavorites(@Request() req: any) {
    return this.favoritesService.getMyFavorites(req.user.id);
  }

  @Get('ids')
  @UseGuards(JwtAuthGuard)
  getMyFavoriteIds(@Request() req: any) {
    return this.favoritesService.getUserFavoriteIds(req.user.id);
  }

  @Post(':cargoId/toggle')
  @UseGuards(JwtAuthGuard)
  toggle(@Param('cargoId') cargoId: string, @Request() req: any) {
    return this.favoritesService.toggleFavorite(req.user.id, cargoId);
  }

  @Post(':cargoId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  add(@Param('cargoId') cargoId: string, @Request() req: any) {
    return this.favoritesService.addFavorite(req.user.id, cargoId);
  }

  @Delete(':cargoId')
  @UseGuards(JwtAuthGuard)
  remove(@Param('cargoId') cargoId: string, @Request() req: any) {
    return this.favoritesService.removeFavorite(req.user.id, cargoId);
  }

  @Get(':cargoId/check')
  @UseGuards(JwtAuthGuard)
  check(@Param('cargoId') cargoId: string, @Request() req: any) {
    return this.favoritesService.isFavorite(req.user.id, cargoId);
  }
}
