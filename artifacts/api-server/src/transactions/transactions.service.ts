import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { db } from '@workspace/db';
import { transactionsTable, usersTable, cargosTable } from '@workspace/db/schema';
import { eq, or, desc, and, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { NotificationsService } from '../notifications/notifications.service.js';

const PLATFORM_FEE_RATE = 0.07; // 7% de comissão da plataforma

function generatePixKey(txId: string): string {
  return `pix.frete+${txId.slice(0, 8)}@fretemkt.com.br`;
}

function fmt(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

@Injectable()
export class TransactionsService {
  constructor(@Inject(NotificationsService) private notificationsService: NotificationsService) {}

  // Criado automaticamente quando uma proposta é aceita pelo embarcador
  async createFreightPayment(opts: {
    cargoId: string;
    amount: number;
    payerId: string;    // embarcador
    receiverId: string; // transportadora
    cargoTitle?: string;
  }) {
    const commission = Number((opts.amount * PLATFORM_FEE_RATE).toFixed(2));
    const netAmount = Number((opts.amount - commission).toFixed(2));
    const id = randomUUID();
    const pixKey = generatePixKey(id);

    const [tx] = await db.insert(transactionsTable).values({
      id,
      type: 'freight_payment',
      amount: opts.amount,
      commission,
      netAmount,
      feeRate: PLATFORM_FEE_RATE,
      status: 'pending',
      payerId: opts.payerId,
      receiverId: opts.receiverId,
      cargoId: opts.cargoId,
      pixKey,
      description: opts.cargoTitle ? `Frete: ${opts.cargoTitle}` : 'Pagamento de frete',
    }).returning();

    return tx;
  }

  // Embarcador confirma que pagou o PIX → plataforma retém comissão e libera saldo
  async confirmPixPayment(txId: string, userId: string) {
    const [tx] = await db.select().from(transactionsTable)
      .where(eq(transactionsTable.id, txId)).limit(1);

    if (!tx) throw new NotFoundException('Transação não encontrada');
    if (tx.payerId !== userId) throw new ForbiddenException('Apenas o pagador pode confirmar este pagamento');
    if (tx.status !== 'pending') throw new BadRequestException('Esta transação já foi processada');
    if (tx.type !== 'freight_payment') throw new BadRequestException('Tipo de transação inválido');

    // Marca o pagamento principal como pago
    const [updated] = await db.update(transactionsTable)
      .set({ status: 'paid' })
      .where(eq(transactionsTable.id, txId))
      .returning();

    // Cria registro de comissão retida pela plataforma
    await db.insert(transactionsTable).values({
      id: randomUUID(),
      type: 'commission',
      amount: tx.commission,
      commission: 0,
      netAmount: tx.commission,
      feeRate: tx.feeRate,
      status: 'paid',
      payerId: tx.receiverId,  // transportadora paga a comissão
      receiverId: 'platform',
      cargoId: tx.cargoId,
      pixKey: null,
      description: `Comissão da plataforma (${Math.round((tx.feeRate ?? 0.07) * 100)}%) — ${tx.description ?? 'frete'}`,
    });

    // Cria registro de repasse líquido para a transportadora
    await db.insert(transactionsTable).values({
      id: randomUUID(),
      type: 'payout',
      amount: tx.netAmount,
      commission: 0,
      netAmount: tx.netAmount,
      feeRate: 0,
      status: 'paid',
      payerId: 'platform',
      receiverId: tx.receiverId,
      cargoId: tx.cargoId,
      pixKey: null,
      description: `Repasse líquido — ${tx.description ?? 'frete'}`,
    });

    // Notificar a transportadora que o pagamento foi recebido
    this.notificationsService.create(
      tx.receiverId,
      `Pagamento recebido! ${fmt(tx.netAmount)} creditados na sua carteira — ${tx.description ?? 'frete'}. Comissão da plataforma: ${fmt(tx.commission)}.`,
      'cargo',
      '/transactions',
    ).catch(() => {});

    return updated;
  }

  async createTransaction(dto: { amount: number; receiverId: string; cargoId?: string; description?: string }, payerId: string) {
    if (!dto.amount || dto.amount <= 0) throw new BadRequestException('Valor inválido');
    if (!dto.receiverId) throw new BadRequestException('Destinatário é obrigatório');
    if (dto.receiverId === payerId) throw new BadRequestException('Não pode transferir para si mesmo');

    const commission = Number((dto.amount * PLATFORM_FEE_RATE).toFixed(2));
    const netAmount = Number((dto.amount - commission).toFixed(2));
    const id = randomUUID();

    const [tx] = await db.insert(transactionsTable).values({
      id,
      type: 'freight_payment',
      amount: Number(dto.amount),
      commission,
      netAmount,
      feeRate: PLATFORM_FEE_RATE,
      status: 'pending',
      payerId,
      receiverId: dto.receiverId,
      cargoId: dto.cargoId ?? null,
      pixKey: generatePixKey(id),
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
      .where(
        and(
          or(eq(transactionsTable.payerId, userId), eq(transactionsTable.receiverId, userId)),
          // Excluir registros internos de commission/payout que envolvem 'platform'
          sql`${transactionsTable.type} = 'freight_payment' OR (${transactionsTable.type} = 'payout' AND ${transactionsTable.receiverId} = ${userId})`
        )
      )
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

    const paid = rows.filter(r => r.status === 'paid');
    const totalPaid = paid
      .filter(r => r.payerId === userId && r.type === 'freight_payment')
      .reduce((acc, r) => acc + r.amount, 0);

    const totalReceived = paid
      .filter(r => r.receiverId === userId && r.type === 'payout')
      .reduce((acc, r) => acc + r.netAmount, 0);

    const totalCommission = paid
      .filter(r => r.payerId === userId && r.type === 'freight_payment')
      .reduce((acc, r) => acc + r.commission, 0);

    const pending = rows.filter(r => r.status === 'pending' && r.type === 'freight_payment').length;

    const pendingAmount = rows
      .filter(r => r.status === 'pending' && r.type === 'freight_payment' && r.payerId === userId)
      .reduce((acc, r) => acc + r.amount, 0);

    return {
      totalPaid,
      totalReceived,
      totalCommission,
      pendingAmount,
      pending,
      total: rows.filter(r => r.type === 'freight_payment').length,
    };
  }

  async getPlatformStats() {
    const rows = await db.select().from(transactionsTable)
      .where(eq(transactionsTable.status, 'paid'));

    const totalCommission = rows
      .filter(r => r.type === 'commission')
      .reduce((acc, r) => acc + r.amount, 0);

    const totalVolume = rows
      .filter(r => r.type === 'freight_payment')
      .reduce((acc, r) => acc + r.amount, 0);

    const totalPayouts = rows
      .filter(r => r.type === 'payout')
      .reduce((acc, r) => acc + r.amount, 0);

    const totalTransactions = await db.select({ count: sql<number>`count(*)` })
      .from(transactionsTable)
      .where(eq(transactionsTable.type, 'freight_payment'));

    return {
      totalCommission,
      totalVolume,
      totalPayouts,
      totalTransactions: Number(totalTransactions[0]?.count ?? 0),
      feeRate: PLATFORM_FEE_RATE,
    };
  }
}
