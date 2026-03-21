import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  Inject,
} from '@nestjs/common';
import { ProposalsService } from './proposals.service.js';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

@Controller('proposals')
export class ProposalsController {
  constructor(@Inject(ProposalsService) private proposalsService: ProposalsService) {}

  @Post()
  @UseGuards(SupabaseAuthGuard, RolesGuard)
  @Roles('transportadora', 'motorista')
  @HttpCode(HttpStatus.CREATED)
  createProposal(@Body() body: any, @Request() req: any) {
    return this.proposalsService.createProposal(body, req.user.id);
  }

  @Get()
  @UseGuards(SupabaseAuthGuard)
  getMyProposals(@Request() req: any) {
    return this.proposalsService.getMyProposals(req.user.id);
  }

  @Post(':id/accept')
  @UseGuards(SupabaseAuthGuard, RolesGuard)
  @Roles('embarcador')
  acceptProposal(@Param('id') id: string, @Request() req: any) {
    return this.proposalsService.acceptProposal(id, req.user.id);
  }
}
