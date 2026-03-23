import { Injectable, ForbiddenException } from '@nestjs/common';
import { db } from '@workspace/db';
import {
  messagesTable, proposalsTable, cargosTable, usersTable,
  assignmentsTable, announcementInterestsTable,
} from '@workspace/db/schema';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';

@Injectable()
export class MessagesService {
  // Chat embarcador ↔ transportadora
  async getProposalMessages(proposalId: string, userId: string) {
    await this.assertProposalAccess(proposalId, userId);
    return db.select().from(messagesTable).where(eq(messagesTable.proposalId, proposalId)).orderBy(messagesTable.createdAt);
  }

  // Chat transportadora ↔ motorista (via assignment)
  async getAssignmentMessages(assignmentId: string, userId: string) {
    await this.assertAssignmentAccess(assignmentId, userId);
    return db.select().from(messagesTable).where(eq(messagesTable.assignmentId, assignmentId)).orderBy(messagesTable.createdAt);
  }

  // Chat transportadora ↔ motorista (via announcement interest)
  async getInterestMessages(interestId: string, userId: string) {
    await this.assertInterestAccess(interestId, userId);
    return db.select().from(messagesTable).where(eq(messagesTable.interestId, interestId)).orderBy(messagesTable.createdAt);
  }

  async sendProposalMessage(proposalId: string, userId: string, content: string) {
    await this.assertProposalAccess(proposalId, userId);
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) throw new ForbiddenException('Usuário não encontrado');

    const [msg] = await db.insert(messagesTable).values({
      id: randomUUID(),
      proposalId,
      assignmentId: null,
      interestId: null,
      senderId: userId,
      senderName: user.name,
      senderRole: user.role,
      content: content.trim(),
    }).returning();
    return msg;
  }

  async sendAssignmentMessage(assignmentId: string, userId: string, content: string) {
    await this.assertAssignmentAccess(assignmentId, userId);
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) throw new ForbiddenException('Usuário não encontrado');

    const [msg] = await db.insert(messagesTable).values({
      id: randomUUID(),
      proposalId: null,
      assignmentId,
      interestId: null,
      senderId: userId,
      senderName: user.name,
      senderRole: user.role,
      content: content.trim(),
    }).returning();
    return msg;
  }

  async sendInterestMessage(interestId: string, userId: string, content: string) {
    await this.assertInterestAccess(interestId, userId);
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) throw new ForbiddenException('Usuário não encontrado');

    const [msg] = await db.insert(messagesTable).values({
      id: randomUUID(),
      proposalId: null,
      assignmentId: null,
      interestId,
      senderId: userId,
      senderName: user.name,
      senderRole: user.role,
      content: content.trim(),
    }).returning();
    return msg;
  }

  // Apenas embarcador (dono da carga) e transportadora (autora da proposta)
  private async assertProposalAccess(proposalId: string, userId: string) {
    const [proposal] = await db.select().from(proposalsTable).where(eq(proposalsTable.id, proposalId)).limit(1);
    if (!proposal) throw new ForbiddenException('Proposta não encontrada');

    if (proposal.userId === userId) return;

    const [cargo] = await db.select({ shipperId: cargosTable.shipperId }).from(cargosTable).where(eq(cargosTable.id, proposal.cargoId)).limit(1);
    if (cargo?.shipperId === userId) return;

    throw new ForbiddenException('Sem permissão para acessar este chat');
  }

  // Apenas transportadora e motorista envolvidos na atribuição
  private async assertAssignmentAccess(assignmentId: string, userId: string) {
    const [assignment] = await db.select().from(assignmentsTable).where(eq(assignmentsTable.id, assignmentId)).limit(1);
    if (!assignment) throw new ForbiddenException('Atribuição não encontrada');

    if (assignment.transportadoraId === userId || assignment.motoristaId === userId) return;

    throw new ForbiddenException('Sem permissão para acessar este chat');
  }

  // Apenas transportadora e motorista envolvidos no interesse
  private async assertInterestAccess(interestId: string, userId: string) {
    const [interest] = await db.select().from(announcementInterestsTable).where(eq(announcementInterestsTable.id, interestId)).limit(1);
    if (!interest) throw new ForbiddenException('Interesse não encontrado');

    if (interest.transportadoraId === userId || interest.motoristaId === userId) return;

    throw new ForbiddenException('Sem permissão para acessar este chat');
  }
}
