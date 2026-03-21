import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { db } from '@workspace/db';
import { cargosTable, usersTable, proposalsTable } from '@workspace/db/schema';
import { eq, desc, asc } from 'drizzle-orm';
import { randomUUID } from 'crypto';

interface CreateCargoDto {
  title: string;
  origin: string;
  destination: string;
  value: number;
  weight: number;
  description?: string;
  imageUrl?: string;
}

function mapCargo(c: any, shipperName: string) {
  return {
    id: c.id,
    title: c.title,
    origin: c.origin,
    destination: c.destination,
    value: c.value,
    weight: c.weight,
    description: c.description ?? null,
    status: c.status,
    shipperId: c.shipperId,
    shipperName,
    proposalCount: c.proposalCount,
    imageUrl: c.imageUrl ?? null,
    createdAt: c.createdAt,
  };
}

@Injectable()
export class CargosService {
  async listCargos(status?: string) {
    const query = db
      .select({ cargo: cargosTable, user: usersTable })
      .from(cargosTable)
      .leftJoin(usersTable, eq(cargosTable.shipperId, usersTable.id))
      .orderBy(desc(cargosTable.createdAt));

    const rows = await query;
    return rows
      .filter(r => !status || r.cargo.status === status)
      .map(r => mapCargo(r.cargo, r.user?.name ?? 'Desconhecido'));
  }

  async getMyCargos(userId: string) {
    const rows = await db
      .select({ cargo: cargosTable, user: usersTable })
      .from(cargosTable)
      .leftJoin(usersTable, eq(cargosTable.shipperId, usersTable.id))
      .where(eq(cargosTable.shipperId, userId))
      .orderBy(desc(cargosTable.createdAt));

    return rows.map(r => mapCargo(r.cargo, r.user?.name ?? 'Desconhecido'));
  }

  async createCargo(dto: CreateCargoDto, userId: string) {
    if (!dto.title || !dto.origin || !dto.destination || dto.value == null || dto.weight == null) {
      throw new BadRequestException('Campos obrigatórios: title, origin, destination, value, weight');
    }

    const id = randomUUID();
    const [cargo] = await db.insert(cargosTable).values({
      id,
      title: dto.title,
      origin: dto.origin,
      destination: dto.destination,
      value: Number(dto.value),
      weight: Number(dto.weight),
      description: dto.description ?? null,
      imageUrl: dto.imageUrl ?? null,
      status: 'open',
      shipperId: userId,
      proposalCount: 0,
    }).returning();

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);

    return mapCargo(cargo, user?.name ?? 'Desconhecido');
  }

  async getCargo(id: string) {
    const rows = await db
      .select({ cargo: cargosTable, user: usersTable })
      .from(cargosTable)
      .leftJoin(usersTable, eq(cargosTable.shipperId, usersTable.id))
      .where(eq(cargosTable.id, id))
      .limit(1);

    if (rows.length === 0) throw new NotFoundException('Carga não encontrada');
    const { cargo, user } = rows[0];

    const proposalRows = await db
      .select({ proposal: proposalsTable, proposer: usersTable })
      .from(proposalsTable)
      .leftJoin(usersTable, eq(proposalsTable.userId, usersTable.id))
      .where(eq(proposalsTable.cargoId, id))
      .orderBy(desc(proposalsTable.createdAt));

    return {
      ...mapCargo(cargo, user?.name ?? 'Desconhecido'),
      proposals: proposalRows.map(r => ({
        id: r.proposal.id,
        cargoId: r.proposal.cargoId,
        userId: r.proposal.userId,
        userName: r.proposer?.name ?? 'Desconhecido',
        userRole: r.proposer?.role ?? 'motorista',
        company: r.proposer?.company ?? null,
        value: r.proposal.value,
        message: r.proposal.message ?? null,
        status: r.proposal.status,
        createdAt: r.proposal.createdAt,
      })),
    };
  }
}
