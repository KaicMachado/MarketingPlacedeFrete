import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  Request,
  Inject,
} from '@nestjs/common';
import { AssignmentsService } from './assignments.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('assignments')
@UseGuards(JwtAuthGuard)
export class AssignmentsController {
  constructor(@Inject(AssignmentsService) private readonly assignmentsService: AssignmentsService) {}

  @Post()
  create(@Body() body: any, @Request() req: any) {
    return this.assignmentsService.createAssignment(req.user.id, body);
  }

  @Get()
  getMyAssignments(@Request() req: any) {
    return this.assignmentsService.getMyAssignments(req.user.id);
  }

  @Get('motoristas')
  getMotoristas() {
    return this.assignmentsService.getMotoristas();
  }

  @Post(':id/accept')
  accept(@Param('id') id: string, @Request() req: any) {
    return this.assignmentsService.respondAssignment(id, req.user.id, 'accept');
  }

  @Post(':id/reject')
  reject(@Param('id') id: string, @Request() req: any) {
    return this.assignmentsService.respondAssignment(id, req.user.id, 'reject');
  }
}
