import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Request, ForbiddenException, Inject } from '@nestjs/common';
import { CollaboratorsService } from './collaborators.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('collaborators')
@UseGuards(JwtAuthGuard)
export class CollaboratorsController {
  constructor(@Inject(CollaboratorsService) private svc: CollaboratorsService) {}

  private checkOwner(req: any) {
    if (req.user.role !== 'embarcador' && req.user.role !== 'transportadora') {
      throw new ForbiddenException('Apenas embarcadores e transportadoras podem gerenciar funcionários');
    }
  }

  @Get()
  list(@Request() req: any) {
    this.checkOwner(req);
    return this.svc.listCollaborators(req.user.id);
  }

  @Post()
  create(@Request() req: any, @Body() body: any) {
    this.checkOwner(req);
    return this.svc.createCollaborator(req.user.id, body);
  }

  @Patch(':id/access-level')
  updateLevel(@Request() req: any, @Param('id') id: string, @Body() body: { accessLevel: string }) {
    this.checkOwner(req);
    return this.svc.updateAccessLevel(req.user.id, id, body.accessLevel);
  }

  @Patch(':id/toggle')
  toggle(@Request() req: any, @Param('id') id: string) {
    this.checkOwner(req);
    return this.svc.toggleActive(req.user.id, id);
  }

  @Patch(':id/reset-password')
  resetPassword(@Request() req: any, @Param('id') id: string, @Body() body: { newPassword: string }) {
    this.checkOwner(req);
    return this.svc.resetPassword(req.user.id, id, body.newPassword);
  }

  @Delete(':id')
  remove(@Request() req: any, @Param('id') id: string) {
    this.checkOwner(req);
    return this.svc.deleteCollaborator(req.user.id, id);
  }
}
