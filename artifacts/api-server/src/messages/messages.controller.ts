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

  // GET /api/messages?proposalId=X | ?assignmentId=X | ?interestId=X
  @Get()
  getMessages(
    @Query('proposalId') proposalId: string,
    @Query('assignmentId') assignmentId: string,
    @Query('interestId') interestId: string,
    @Request() req: any,
  ) {
    if (proposalId) return this.messagesService.getProposalMessages(proposalId, req.user.id);
    if (assignmentId) return this.messagesService.getAssignmentMessages(assignmentId, req.user.id);
    if (interestId) return this.messagesService.getInterestMessages(interestId, req.user.id);
    throw new BadRequestException('Informe proposalId, assignmentId ou interestId');
  }

  // POST /api/messages { proposalId?, assignmentId?, interestId?, content }
  @Post()
  sendMessage(@Body() body: any, @Request() req: any) {
    const { proposalId, assignmentId, interestId, content } = body;
    if (!content?.trim()) throw new BadRequestException('content é obrigatório');
    if (proposalId) return this.messagesService.sendProposalMessage(proposalId, req.user.id, content);
    if (assignmentId) return this.messagesService.sendAssignmentMessage(assignmentId, req.user.id, content);
    if (interestId) return this.messagesService.sendInterestMessage(interestId, req.user.id, content);
    throw new BadRequestException('Informe proposalId, assignmentId ou interestId');
  }
}
