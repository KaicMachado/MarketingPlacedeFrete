import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { db } from '@workspace/db';
import { proposalsTable, cargosTable, usersTable } from '@workspace/db/schema';
import { eq, desc, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { TransactionsService } from '../transactions/transactions.service.js';

interface CreateProposalDto {
  cargoId: string;
  value: number;
  message?: string;
}

@Injectable()
export class ProposalsService {
  constructor(@Inject(TransactionsService) private transactionsService: TransactionsService) {}

  async createProposal(dto: CreateProposalDto, userId: string) {
    if (!dto.cargoId || dto.value == null) {
      throw new BadRequestException('Campos obrigatórios: cargoId, value');
    }

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user || user.role !== 'transportadora') {
      throw new ForbiddenException('Apenas transportadoras podem enviar propostas a embarcadores. Motoristas recebem atribuições das transportadoras.');
    }

    const [cargo] = await db.select().from(cargosTable).where(eq(cargosTable.id, dto.cargoId)).limit(1);
    if (!cargo) throw new NotFoundException('Carga não encontrada');
    if (cargo.status !== 'open') {
      throw new BadRequestException('Esta carga não está disponível para propostas');
    }

    const id = randomUUID();
    const [proposal] = await db.insert(proposalsTable).values({
      id,
      cargoId: dto.cargoId,
      userId,
      value: Number(dto.value),
      message: dto.message ?? null,
      status: 'pending',
    }).returning();

    await db.update(cargosTable)
      .set({ proposalCount: sql`${cargosTable.proposalCount} + 1` })
      .where(eq(cargosTable.id, dto.cargoId));

    return {
      id: proposal.id,
      cargoId: proposal.cargoId,
      userId: proposal.userId,
      userName: user.name,
      userRole: user.role,
      company: user.company ?? null,
      value: proposal.value,
      message: proposal.message ?? null,
      status: proposal.status,
      createdAt: proposal.createdAt,
    };
  }

  async getMyProposals(userId: string) {
    const rows = await db
      .select({ proposal: proposalsTable, cargo: cargosTable, proposer: usersTable })
      .from(proposalsTable)
      .leftJoin(cargosTable, eq(proposalsTable.cargoId, cargosTable.id))
      .leftJoin(usersTable, eq(proposalsTable.userId, usersTable.id))
      .where(eq(proposalsTable.userId, userId))
      .orderBy(desc(proposalsTable.createdAt));

    return rows.map(r => ({
      id: r.proposal.id,
      cargoId: r.proposal.cargoId,
      userId: r.proposal.userId,
      userName: r.proposer?.name ?? 'Desconhecido',
      userRole: r.proposer?.role ?? 'transportadora',
      company: r.proposer?.company ?? null,
      value: r.proposal.value,
      message: r.proposal.message ?? null,
      status: r.proposal.status,
      createdAt: r.proposal.createdAt,
      cargoTitle: r.cargo?.title ?? 'Carga removida',
      cargoOrigin: r.cargo?.origin ?? '',
      cargoDestination: r.cargo?.destination ?? '',
    }));
  }

  async acceptProposal(proposalId: string, userId: string) {
    const rows = await db
      .select({ proposal: proposalsTable, cargo: cargosTable, proposer: usersTable })
      .from(proposalsTable)
      .leftJoin(cargosTable, eq(proposalsTable.cargoId, cargosTable.id))
      .leftJoin(usersTable, eq(proposalsTable.userId, usersTable.id))
      .where(eq(proposalsTable.id, proposalId))
      .limit(1);

    if (rows.length === 0) throw new NotFoundException('Proposta não encontrada');
    const { proposal, cargo, proposer } = rows[0];

    if (cargo?.shipperId !== userId) {
      throw new ForbiddenException('Acesso negado');
    }

    const [updated] = await db.update(proposalsTable)
      .set({ status: 'accepted' })
      .where(eq(proposalsTable.id, proposalId))
      .returning();

    await db.update(cargosTable)
      .set({ status: 'assigned' })
      .where(eq(cargosTable.id, proposal.cargoId));

    // Gerar cobrança de pagamento automaticamente (7% de comissão da plataforma)
    try {
      await this.transactionsService.createFreightPayment({
        cargoId: proposal.cargoId,
        amount: proposal.value,
        payerId: userId,           // embarcador paga
        receiverId: proposal.userId, // transportadora recebe
        cargoTitle: cargo?.title,
      });
    } catch (err) {
      // Não falha a aceitação se o pagamento falhar — apenas loga
      console.error('[ProposalsService] Erro ao criar cobrança de frete:', err);
    }

    return {
      id: updated.id,
      cargoId: updated.cargoId,
      userId: updated.userId,
      userName: proposer?.name ?? 'Desconhecido',
      userRole: proposer?.role ?? 'transportadora',
      company: proposer?.company ?? null,
      value: updated.value,
      message: updated.message ?? null,
      status: updated.status,
      createdAt: updated.createdAt,
    };
  }
}
