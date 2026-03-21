import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { db, proposalsTable, cargosTable, usersTable } from '@workspace/db';
import { eq, sql } from 'drizzle-orm';

interface CreateProposalDto {
  cargoId: string;
  value: number;
  message?: string;
}

@Injectable()
export class ProposalsService {
  async createProposal(dto: CreateProposalDto, userId: string) {
    if (!dto.cargoId || dto.value == null) {
      throw new BadRequestException('Campos obrigatórios: cargoId, value');
    }

    const [cargo] = await db.select().from(cargosTable).where(eq(cargosTable.id, dto.cargoId));
    if (!cargo) throw new NotFoundException('Carga não encontrada');
    if (cargo.status !== 'open') {
      throw new BadRequestException('Esta carga não está disponível para propostas');
    }

    const id = randomUUID();
    const [proposal] = await db
      .insert(proposalsTable)
      .values({
        id,
        cargoId: dto.cargoId,
        userId,
        value: dto.value,
        message: dto.message ?? null,
        status: 'pending',
      })
      .returning();

    await db
      .update(cargosTable)
      .set({ proposalCount: sql`${cargosTable.proposalCount} + 1` })
      .where(eq(cargosTable.id, dto.cargoId));

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));

    return {
      ...proposal,
      userName: user?.name ?? 'Desconhecido',
      userRole: user?.role ?? 'motorista',
      company: user?.company ?? null,
    };
  }

  async getMyProposals(userId: string) {
    const results = await db
      .select({
        id: proposalsTable.id,
        cargoId: proposalsTable.cargoId,
        userId: proposalsTable.userId,
        userName: usersTable.name,
        userRole: usersTable.role,
        company: usersTable.company,
        value: proposalsTable.value,
        message: proposalsTable.message,
        status: proposalsTable.status,
        createdAt: proposalsTable.createdAt,
        cargoTitle: cargosTable.title,
        cargoOrigin: cargosTable.origin,
        cargoDestination: cargosTable.destination,
      })
      .from(proposalsTable)
      .leftJoin(usersTable, eq(proposalsTable.userId, usersTable.id))
      .leftJoin(cargosTable, eq(proposalsTable.cargoId, cargosTable.id))
      .where(eq(proposalsTable.userId, userId))
      .orderBy(sql`${proposalsTable.createdAt} DESC`);

    return results.map((r) => ({
      ...r,
      userName: r.userName ?? 'Desconhecido',
      userRole: r.userRole ?? 'motorista',
      cargoTitle: r.cargoTitle ?? 'Carga removida',
      cargoOrigin: r.cargoOrigin ?? '',
      cargoDestination: r.cargoDestination ?? '',
    }));
  }

  async acceptProposal(proposalId: string, userId: string) {
    const [proposal] = await db
      .select()
      .from(proposalsTable)
      .where(eq(proposalsTable.id, proposalId));
    if (!proposal) throw new NotFoundException('Proposta não encontrada');

    const [cargo] = await db
      .select()
      .from(cargosTable)
      .where(eq(cargosTable.id, proposal.cargoId));
    if (!cargo || cargo.shipperId !== userId) {
      throw new ForbiddenException('Acesso negado');
    }

    const [updated] = await db
      .update(proposalsTable)
      .set({ status: 'accepted' })
      .where(eq(proposalsTable.id, proposalId))
      .returning();

    await db
      .update(cargosTable)
      .set({ status: 'assigned' })
      .where(eq(cargosTable.id, proposal.cargoId));

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, proposal.userId));

    return {
      ...updated,
      userName: user?.name ?? 'Desconhecido',
      userRole: user?.role ?? 'motorista',
      company: user?.company ?? null,
    };
  }
}
