import {
  Controller,
  Get,
  Post,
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
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

@Controller('cargos')
export class CargosController {
  constructor(@Inject(CargosService) private cargosService: CargosService) {}

  @Get()
  listCargos(@Query('status') status?: string) {
    return this.cargosService.listCargos(status);
  }

  @Get('my')
  @UseGuards(SupabaseAuthGuard)
  getMyCargos(@Request() req: any) {
    return this.cargosService.getMyCargos(req.user.id);
  }

  @Post()
  @UseGuards(SupabaseAuthGuard, RolesGuard)
  @Roles('embarcador')
  @HttpCode(HttpStatus.CREATED)
  createCargo(@Body() body: any, @Request() req: any) {
    return this.cargosService.createCargo(body, req.user.id);
  }

  @Get(':id')
  getCargo(@Param('id') id: string) {
    return this.cargosService.getCargo(id);
  }
}
