import { Injectable, ForbiddenException, BadRequestException, Inject } from '@nestjs/common';
import { db } from '@workspace/db';
import { messagesTable, proposalsTable, cargosTable, usersTable, assignmentsTable } from '@workspace/db/schema';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';

@Injectable()
export class MessagesService {

  // Buscar mensagens de uma proposta (embarcador ↔ transportadora)
  async getProposalMessages(proposalId: string, userId: string) {
    await this.assertProposalAccess(proposalId, userId);
    return db.select().from(messagesTable).where(eq(messagesTable.proposalId, proposalId)).orderBy(messagesTable.createdAt);
  }

  // Buscar mensagens de uma atribuição (transportadora ↔ motorista)
  async getAssignmentMessages(assignmentId: string, userId: string) {
    await this.assertAssignmentAccess(assignmentId, userId);
    return db.select().from(messagesTable).where(eq(messagesTable.assignmentId, assignmentId)).orderBy(messagesTable.createdAt);
  }

  // Enviar mensagem em uma proposta (embarcador ↔ transportadora)
  async sendProposalMessage(proposalId: string, userId: string, content: string) {
    await this.assertProposalAccess(proposalId, userId);
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) throw new ForbiddenException('Usuário não encontrado');

    const [msg] = await db.insert(messagesTable).values({
      id: randomUUID(),
      proposalId,
      assignmentId: null,
      senderId: userId,
      senderName: user.name,
      senderRole: user.role,
      content: content.trim(),
    }).returning();
    return msg;
  }

  // Enviar mensagem em uma atribuição (transportadora ↔ motorista)
  async sendAssignmentMessage(assignmentId: string, userId: string, content: string) {
    await this.assertAssignmentAccess(assignmentId, userId);
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) throw new ForbiddenException('Usuário não encontrado');

    const [msg] = await db.insert(messagesTable).values({
      id: randomUUID(),
      proposalId: null,
      assignmentId,
      senderId: userId,
      senderName: user.name,
      senderRole: user.role,
      content: content.trim(),
    }).returning();
    return msg;
  }

  // Regra: apenas embarcador (dono da carga) e transportadora (autora da proposta) podem acessar o chat da proposta
  private async assertProposalAccess(proposalId: string, userId: string) {
    const [proposal] = await db.select().from(proposalsTable).where(eq(proposalsTable.id, proposalId)).limit(1);
    if (!proposal) throw new ForbiddenException('Proposta não encontrada');

    const [proposer] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, proposal.userId)).limit(1);
    if (!proposer || proposer.role !== 'transportadora') {
      throw new ForbiddenException('Este chat é exclusivo entre embarcador e transportadora');
    }

    if (proposal.userId === userId) return; // É a transportadora autora

    const [cargo] = await db.select({ shipperId: cargosTable.shipperId }).from(cargosTable).where(eq(cargosTable.id, proposal.cargoId)).limit(1);
    if (cargo?.shipperId === userId) return; // É o embarcador dono da carga

    throw new ForbiddenException('Sem permissão para acessar este chat');
  }

  // Regra: apenas a transportadora e o motorista envolvidos na atribuição podem acessar
  private async assertAssignmentAccess(assignmentId: string, userId: string) {
    const [assignment] = await db.select().from(assignmentsTable).where(eq(assignmentsTable.id, assignmentId)).limit(1);
    if (!assignment) throw new ForbiddenException('Atribuição não encontrada');

    if (assignment.transportadoraId === userId || assignment.motoristaId === userId) return;

    throw new ForbiddenException('Sem permissão para acessar este chat');
  }
}
