import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  Inject,
} from '@nestjs/common';
import { CargosService } from './cargos.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

@Controller('cargos')
export class CargosController {
  constructor(@Inject(CargosService) private cargosService: CargosService) {}

  @Get()
  listCargos(
    @Query('status') status?: string,
    @Query('vehicleType') vehicleType?: string,
    @Query('bodyType') bodyType?: string,
    @Query('originState') originState?: string,
    @Query('destinationState') destinationState?: string,
    @Query('search') search?: string,
    @Query('negotiable') negotiable?: string,
    @Query('urgent') urgent?: string,
  ) {
    return this.cargosService.listCargos({ status, vehicleType, bodyType, originState, destinationState, search, negotiable, urgent });
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  getMyCargos(@Request() req: any) {
    return this.cargosService.getMyCargos(req.user.id);
  }

  @Get('recommended')
  @UseGuards(JwtAuthGuard)
  getRecommended(@Request() req: any) {
    return this.cargosService.getRecommendedCargos(req.user.id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('embarcador')
  @HttpCode(HttpStatus.CREATED)
  createCargo(@Body() body: any, @Request() req: any) {
    return this.cargosService.createCargo(body, req.user.id);
  }

  @Patch(':id/deliver')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('embarcador')
  deliverCargo(@Param('id') id: string, @Request() req: any) {
    return this.cargosService.deliverCargo(id, req.user.id);
  }

  @Get(':id')
  getCargo(@Param('id') id: string) {
    return this.cargosService.getCargo(id);
  }
}
