import { Injectable, ForbiddenException, Inject } from '@nestjs/common';
import { db } from '@workspace/db';
import { messagesTable, proposalsTable, cargosTable, usersTable } from '@workspace/db/schema';
import { eq, or } from 'drizzle-orm';
import { randomUUID } from 'crypto';

@Injectable()
export class MessagesService {
  async getMessages(proposalId: string, userId: string) {
    await this.assertAccess(proposalId, userId);
    return db
      .select()
      .from(messagesTable)
      .where(eq(messagesTable.proposalId, proposalId))
      .orderBy(messagesTable.createdAt);
  }

  async sendMessage(proposalId: string, userId: string, content: string) {
    await this.assertAccess(proposalId, userId);

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) throw new ForbiddenException('Usuário não encontrado');

    const [msg] = await db.insert(messagesTable).values({
      id: randomUUID(),
      proposalId,
      senderId: userId,
      senderName: user.name,
      senderRole: user.role,
      content: content.trim(),
    }).returning();

    return msg;
  }

  async listMyChats(userId: string) {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) throw new ForbiddenException('Usuário não encontrado');

    let proposals: any[];

    if (user.role === 'embarcador') {
      // Embarcador: cargas cujo shipperId === userId
      const myCargos = await db
        .select({ id: cargosTable.id })
        .from(cargosTable)
        .where(eq(cargosTable.shipperId, userId));

      const cargoIds = myCargos.map(c => c.id);
      if (cargoIds.length === 0) return [];

      proposals = await db
        .select()
        .from(proposalsTable)
        .where(
          cargoIds.length === 1
            ? eq(proposalsTable.cargoId, cargoIds[0])
            : or(...cargoIds.map(id => eq(proposalsTable.cargoId, id)))
        );
    } else {
      // Motorista / Transportadora
      proposals = await db
        .select()
        .from(proposalsTable)
        .where(eq(proposalsTable.userId, userId));
    }

    const result = await Promise.all(proposals.map(async (p) => {
      const [cargo] = await db
        .select({ id: cargosTable.id, title: cargosTable.title, origin: cargosTable.origin, destination: cargosTable.destination, shipperId: cargosTable.shipperId })
        .from(cargosTable)
        .where(eq(cargosTable.id, p.cargoId))
        .limit(1);

      const lastMsgs = await db
        .select()
        .from(messagesTable)
        .where(eq(messagesTable.proposalId, p.id))
        .orderBy(messagesTable.createdAt)
        .limit(1);

      let otherUser: any = null;
      if (user.role === 'embarcador') {
        const [u] = await db
          .select({ id: usersTable.id, name: usersTable.name, role: usersTable.role })
          .from(usersTable)
          .where(eq(usersTable.id, p.userId))
          .limit(1);
        otherUser = u;
      } else {
        if (cargo?.shipperId) {
          const [u] = await db
            .select({ id: usersTable.id, name: usersTable.name, role: usersTable.role })
            .from(usersTable)
            .where(eq(usersTable.id, cargo.shipperId))
            .limit(1);
          otherUser = u;
        }
      }

      return {
        proposalId: p.id,
        cargoTitle: cargo?.title ?? '',
        cargoOrigin: cargo?.origin ?? '',
        cargoDestination: cargo?.destination ?? '',
        proposalValue: p.value,
        proposalStatus: p.status,
        otherUser,
        lastMessage: lastMsgs[0] ?? null,
      };
    }));

    return result;
  }

  private async assertAccess(proposalId: string, userId: string) {
    const [proposal] = await db
      .select()
      .from(proposalsTable)
      .where(eq(proposalsTable.id, proposalId))
      .limit(1);

    if (!proposal) throw new ForbiddenException('Proposta não encontrada');

    // Proposta pertence ao usuário (motorista/transportadora)
    if (proposal.userId === userId) return;

    // Usuário é o embarcador dono da carga
    const [cargo] = await db
      .select({ shipperId: cargosTable.shipperId })
      .from(cargosTable)
      .where(eq(cargosTable.id, proposal.cargoId))
      .limit(1);

    if (cargo?.shipperId === userId) return;

    throw new ForbiddenException('Sem permissão para acessar este chat');
  }
}
