import { Controller, Get, Post, Body, Query, UseGuards, Request, BadRequestException, Inject } from '@nestjs/common';
import { MessagesService } from './messages.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@Controller('messages')
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(@Inject(MessagesService) private readonly messagesService: MessagesService) {}

  @Get()
  getMessages(@Query('proposalId') proposalId: string, @Request() req: any) {
    if (!proposalId) throw new BadRequestException('proposalId é obrigatório');
    return this.messagesService.getMessages(proposalId, req.user.id);
  }

  @Post()
  sendMessage(
    @Body('proposalId') proposalId: string,
    @Body('content') content: string,
    @Request() req: any,
  ) {
    if (!proposalId || !content?.trim()) throw new BadRequestException('proposalId e content são obrigatórios');
    return this.messagesService.sendMessage(proposalId, req.user.id, content);
  }

  @Get('chats')
  listMyChats(@Request() req: any) {
    return this.messagesService.listMyChats(req.user.id);
  }
}
