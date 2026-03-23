import {
  WebSocketGateway,
  SubscribeMessage,
  MessageBody,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Inject, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import * as jwt from 'jsonwebtoken';
import { MessagesService } from './messages.service.js';

const JWT_SECRET = process.env['JWT_SECRET'] ?? 'freight-marketplace-secret-key-2024';

interface AuthPayload {
  id: string;
  role: string;
  name: string;
}

function verifyToken(token: string): AuthPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthPayload;
  } catch {
    return null;
  }
}

@WebSocketGateway({
  path: '/api/socket.io',
  cors: { origin: '*', credentials: true },
  transports: ['websocket', 'polling'],
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger('ChatGateway');
  private readonly clientRooms = new Map<string, string>();
  private readonly clientUsers = new Map<string, AuthPayload>();

  constructor(@Inject(MessagesService) private messagesService: MessagesService) {}

  handleConnection(client: Socket) {
    const token = client.handshake.auth?.['token'] as string | undefined;
    if (!token) {
      client.emit('error', { message: 'Token de autenticação ausente' });
      client.disconnect();
      return;
    }

    const user = verifyToken(token);
    if (!user) {
      client.emit('error', { message: 'Token inválido' });
      client.disconnect();
      return;
    }

    this.clientUsers.set(client.id, user);
    this.logger.log(`Conectado: ${user.name} (${client.id})`);
  }

  handleDisconnect(client: Socket) {
    const user = this.clientUsers.get(client.id);
    if (user) this.logger.log(`Desconectado: ${user.name} (${client.id})`);
    this.clientUsers.delete(client.id);
    this.clientRooms.delete(client.id);
  }

  @SubscribeMessage('join_room')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; proposalId?: string; assignmentId?: string; interestId?: string },
  ) {
    const user = this.clientUsers.get(client.id);
    if (!user) { client.emit('error', { message: 'Não autenticado' }); return; }

    // Leave current room
    const prevRoom = this.clientRooms.get(client.id);
    if (prevRoom) client.leave(prevRoom);

    // Join new room
    client.join(data.roomId);
    this.clientRooms.set(client.id, data.roomId);

    // Send message history
    try {
      let messages: any[] = [];
      if (data.proposalId) {
        messages = await this.messagesService.getProposalMessages(data.proposalId, user.id);
      } else if (data.assignmentId) {
        messages = await this.messagesService.getAssignmentMessages(data.assignmentId, user.id);
      } else if (data.interestId) {
        messages = await this.messagesService.getInterestMessages(data.interestId, user.id);
      }
      client.emit('init_messages', { messages, roomId: data.roomId });
    } catch (err: any) {
      client.emit('error', { message: err.message ?? 'Sem permissão para acessar este chat' });
    }
  }

  @SubscribeMessage('send_message')
  async handleMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string; content: string; proposalId?: string; assignmentId?: string; interestId?: string },
  ) {
    const user = this.clientUsers.get(client.id);
    if (!user) { client.emit('error', { message: 'Não autenticado' }); return; }
    if (!data.content?.trim()) return;

    try {
      let msg: any;
      if (data.proposalId) {
        msg = await this.messagesService.sendProposalMessage(data.proposalId, user.id, data.content);
      } else if (data.assignmentId) {
        msg = await this.messagesService.sendAssignmentMessage(data.assignmentId, user.id, data.content);
      } else if (data.interestId) {
        msg = await this.messagesService.sendInterestMessage(data.interestId, user.id, data.content);
      }

      if (msg) {
        this.server.to(data.roomId).emit('new_message', msg);
      }
    } catch (err: any) {
      client.emit('error', { message: err.message ?? 'Erro ao enviar mensagem' });
    }
  }

  @SubscribeMessage('typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomId: string },
  ) {
    const user = this.clientUsers.get(client.id);
    if (!user || !data.roomId) return;
    client.broadcast.to(data.roomId).emit('user_typing', { userName: user.name });
  }

  @SubscribeMessage('leave_room')
  handleLeaveRoom(@ConnectedSocket() client: Socket, @MessageBody() data: { roomId: string }) {
    client.leave(data.roomId);
    this.clientRooms.delete(client.id);
  }
}
