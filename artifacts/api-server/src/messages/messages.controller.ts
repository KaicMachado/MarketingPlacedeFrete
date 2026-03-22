import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { MessagesService } from './messages.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('messages')
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(@Inject(MessagesService) private readonly messagesService: MessagesService) {}

  // GET /api/messages?proposalId=X ou ?assignmentId=X
  @Get()
  getMessages(
    @Query('proposalId') proposalId: string,
    @Query('assignmentId') assignmentId: string,
    @Request() req: any,
  ) {
    if (proposalId) return this.messagesService.getProposalMessages(proposalId, req.user.id);
    if (assignmentId) return this.messagesService.getAssignmentMessages(assignmentId, req.user.id);
    throw new BadRequestException('Informe proposalId ou assignmentId');
  }

  // POST /api/messages { proposalId?, assignmentId?, content }
  @Post()
  sendMessage(@Body() body: any, @Request() req: any) {
    const { proposalId, assignmentId, content } = body;
    if (!content?.trim()) throw new BadRequestException('content é obrigatório');
    if (proposalId) return this.messagesService.sendProposalMessage(proposalId, req.user.id, content);
    if (assignmentId) return this.messagesService.sendAssignmentMessage(assignmentId, req.user.id, content);
    throw new BadRequestException('Informe proposalId ou assignmentId');
  }
}
