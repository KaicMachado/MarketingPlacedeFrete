import { Module } from '@nestjs/common';
import { FavoriteCarriersService } from './favorite-carriers.service.js';
import { FavoriteCarriersController } from './favorite-carriers.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [FavoriteCarriersController],
  providers: [FavoriteCarriersService],
})
export class FavoriteCarriersModule {}
