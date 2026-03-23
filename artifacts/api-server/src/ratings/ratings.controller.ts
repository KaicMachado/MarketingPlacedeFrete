import { Controller, Get, Post, Body, Param, UseGuards, Request, Inject, HttpCode, HttpStatus } from '@nestjs/common';
import { RatingsService } from './ratings.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('ratings')
export class RatingsController {
  constructor(@Inject(RatingsService) private ratingsService: RatingsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  createRating(@Body() body: any, @Request() req: any) {
    return this.ratingsService.createRating(body, req.user.id, req.user.role);
  }

  @Get('user/:userId')
  @UseGuards(JwtAuthGuard)
  getUserRatings(@Param('userId') userId: string) {
    return this.ratingsService.getUserRatings(userId);
  }

  @Get('user/:userId/stats')
  @UseGuards(JwtAuthGuard)
  getUserStats(@Param('userId') userId: string) {
    return this.ratingsService.getUserRatingStats(userId);
  }

  @Get('cargo/:cargoId')
  @UseGuards(JwtAuthGuard)
  getCargoRatings(@Param('cargoId') cargoId: string) {
    return this.ratingsService.getCargoRatings(cargoId);
  }

  @Get('cargo/:cargoId/has-rated')
  @UseGuards(JwtAuthGuard)
  hasRated(@Param('cargoId') cargoId: string, @Request() req: any) {
    return this.ratingsService.hasRated(cargoId, req.user.id);
  }

  @Get('user/:userId/trust-score')
  @UseGuards(JwtAuthGuard)
  getTrustScore(@Param('userId') userId: string) {
    return this.ratingsService.getTrustScore(userId);
  }
}
