import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { db } from '@workspace/db';
import { transactionsTable, usersTable } from '@workspace/db/schema';
import { eq, or, desc } from 'drizzle-orm';
import { randomUUID } from 'crypto';

interface CreateTransactionDto {
  amount: number;
  receiverId: string;
  cargoId?: string;
  description?: string;
}

@Injectable()
export class TransactionsService {
  async createTransaction(dto: CreateTransactionDto, payerId: string) {
    if (!dto.amount || dto.amount <= 0) throw new BadRequestException('Valor inválido');
    if (!dto.receiverId) throw new BadRequestException('Destinatário é obrigatório');
    if (dto.receiverId === payerId) throw new BadRequestException('Não pode transferir para si mesmo');

    const [tx] = await db.insert(transactionsTable).values({
      id: randomUUID(),
      amount: Number(dto.amount),
      status: 'pending',
      payerId,
      receiverId: dto.receiverId,
      cargoId: dto.cargoId ?? null,
      description: dto.description ?? null,
    }).returning();

    return tx;
  }

  async getMyTransactions(userId: string) {
    const rows = await db
      .select({
        tx: transactionsTable,
        payerName: usersTable.name,
      })
      .from(transactionsTable)
      .leftJoin(usersTable, eq(transactionsTable.payerId, usersTable.id))
      .where(or(eq(transactionsTable.payerId, userId), eq(transactionsTable.receiverId, userId)))
      .orderBy(desc(transactionsTable.createdAt));

    return rows.map(r => ({ ...r.tx, payerName: r.payerName }));
  }

  async getTransaction(id: string, userId: string) {
    const [row] = await db.select().from(transactionsTable)
      .where(eq(transactionsTable.id, id)).limit(1);
    if (!row) throw new NotFoundException('Transação não encontrada');
    if (row.payerId !== userId && row.receiverId !== userId) throw new ForbiddenException('Acesso negado');
    return row;
  }

  async updateStatus(id: string, status: string, userId: string) {
    const [row] = await db.select().from(transactionsTable)
      .where(eq(transactionsTable.id, id)).limit(1);
    if (!row) throw new NotFoundException('Transação não encontrada');
    if (row.payerId !== userId && row.receiverId !== userId) throw new ForbiddenException('Acesso negado');

    const valid = ['pending', 'paid', 'failed', 'refunded'];
    if (!valid.includes(status)) throw new BadRequestException('Status inválido');

    const [updated] = await db.update(transactionsTable)
      .set({ status })
      .where(eq(transactionsTable.id, id))
      .returning();
    return updated;
  }

  async getStats(userId: string) {
    const rows = await db.select().from(transactionsTable)
      .where(or(eq(transactionsTable.payerId, userId), eq(transactionsTable.receiverId, userId)));

    const totalPaid = rows.filter(r => r.status === 'paid' && r.payerId === userId)
      .reduce((acc, r) => acc + r.amount, 0);
    const totalReceived = rows.filter(r => r.status === 'paid' && r.receiverId === userId)
      .reduce((acc, r) => acc + r.amount, 0);
    const pending = rows.filter(r => r.status === 'pending').length;

    return { totalPaid, totalReceived, pending, total: rows.length };
  }
}
