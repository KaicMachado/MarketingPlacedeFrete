import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { db } from '@workspace/db';
import { cargosTable, proposalsTable, usersTable } from '@workspace/db/schema';
import { eq, desc } from 'drizzle-orm';
import { randomUUID } from 'crypto';

interface CreateCargoDto {
  title: string;
  description?: string;
  origin: string;
  destination: string;
  weight: number;
  value: number;
  vehicleType?: string;
  isUrgent?: boolean;
  imageUrl?: string;
}

@Injectable()
export class CargosService {
  async createCargo(dto: CreateCargoDto, userId: string) {
    if (!dto.title || !dto.origin || !dto.destination || dto.weight == null || dto.value == null) {
      throw new BadRequestException('Campos obrigatórios: title, origin, destination, weight, value');
    }

    const [user] = await db.select({ name: usersTable.name })
      .from(usersTable).where(eq(usersTable.id, userId)).limit(1);

    const [cargo] = await db.insert(cargosTable).values({
      id: randomUUID(),
      shipperId: userId,
      shipperName: user?.name ?? null,
      title: dto.title.trim(),
      description: dto.description?.trim() ?? null,
      origin: dto.origin.trim(),
      destination: dto.destination.trim(),
      weight: Number(dto.weight),
      value: Number(dto.value),
      vehicleType: dto.vehicleType ?? null,
      isUrgent: dto.isUrgent ? 1 : 0,
      imageUrl: dto.imageUrl ?? null,
      status: 'open',
      proposalCount: 0,
    }).returning();

    return cargo;
  }

  async listCargos(status?: string) {
    if (status) {
      return db.select().from(cargosTable)
        .where(eq(cargosTable.status, status as any))
        .orderBy(desc(cargosTable.createdAt));
    }
    return db.select().from(cargosTable).orderBy(desc(cargosTable.createdAt));
  }

  async getMyCargos(userId: string) {
    return db.select().from(cargosTable)
      .where(eq(cargosTable.shipperId, userId))
      .orderBy(desc(cargosTable.createdAt));
  }

  async deliverCargo(id: string, userId: string) {
    const [cargo] = await db.select().from(cargosTable)
      .where(eq(cargosTable.id, id)).limit(1);
    if (!cargo) throw new NotFoundException('Carga não encontrada');
    if (cargo.shipperId !== userId) throw new ForbiddenException('Apenas o embarcador pode finalizar a carga');
    if (cargo.status !== 'assigned') throw new BadRequestException('Apenas cargas alocadas podem ser finalizadas');

    const [updated] = await db.update(cargosTable)
      .set({ status: 'delivered' })
      .where(eq(cargosTable.id, id))
      .returning();
    return updated;
  }

  async getCargo(id: string) {
    const [cargo] = await db.select().from(cargosTable)
      .where(eq(cargosTable.id, id)).limit(1);

    if (!cargo) throw new NotFoundException('Carga não encontrada');

    const rows = await db
      .select({ proposal: proposalsTable, proposer: usersTable })
      .from(proposalsTable)
      .leftJoin(usersTable, eq(proposalsTable.userId, usersTable.id))
      .where(eq(proposalsTable.cargoId, id))
      .orderBy(desc(proposalsTable.createdAt));

    return {
      ...cargo,
      proposals: rows.map(r => ({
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
      })),
    };
  }
}
