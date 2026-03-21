import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { db, cargosTable, usersTable, proposalsTable } from '@workspace/db';
import { eq, sql } from 'drizzle-orm';

interface CreateCargoDto {
  title: string;
  origin: string;
  destination: string;
  value: number;
  weight: number;
  description?: string;
}

@Injectable()
export class CargosService {
  async listCargos(status?: string) {
    const query = db
      .select({
        id: cargosTable.id,
        title: cargosTable.title,
        origin: cargosTable.origin,
        destination: cargosTable.destination,
        value: cargosTable.value,
        weight: cargosTable.weight,
        description: cargosTable.description,
        status: cargosTable.status,
        shipperId: cargosTable.shipperId,
        shipperName: usersTable.name,
        proposalCount: cargosTable.proposalCount,
        createdAt: cargosTable.createdAt,
      })
      .from(cargosTable)
      .leftJoin(usersTable, eq(cargosTable.shipperId, usersTable.id))
      .orderBy(sql`${cargosTable.createdAt} DESC`);

    const results = status
      ? await query.where(eq(cargosTable.status, status as 'open' | 'assigned' | 'delivered'))
      : await query;

    return results.map((r) => ({ ...r, shipperName: r.shipperName ?? 'Desconhecido' }));
  }

  async getMyCargos(userId: string) {
    const results = await db
      .select({
        id: cargosTable.id,
        title: cargosTable.title,
        origin: cargosTable.origin,
        destination: cargosTable.destination,
        value: cargosTable.value,
        weight: cargosTable.weight,
        description: cargosTable.description,
        status: cargosTable.status,
        shipperId: cargosTable.shipperId,
        shipperName: usersTable.name,
        proposalCount: cargosTable.proposalCount,
        createdAt: cargosTable.createdAt,
      })
      .from(cargosTable)
      .leftJoin(usersTable, eq(cargosTable.shipperId, usersTable.id))
      .where(eq(cargosTable.shipperId, userId))
      .orderBy(sql`${cargosTable.createdAt} DESC`);

    return results.map((r) => ({ ...r, shipperName: r.shipperName ?? 'Desconhecido' }));
  }

  async createCargo(dto: CreateCargoDto, userId: string) {
    if (!dto.title || !dto.origin || !dto.destination || dto.value == null || dto.weight == null) {
      throw new BadRequestException('Campos obrigatórios: title, origin, destination, value, weight');
    }

    const id = randomUUID();
    const [cargo] = await db
      .insert(cargosTable)
      .values({
        id,
        title: dto.title,
        origin: dto.origin,
        destination: dto.destination,
        value: dto.value,
        weight: dto.weight,
        description: dto.description ?? null,
        status: 'open',
        shipperId: userId,
        proposalCount: 0,
      })
      .returning();

    const [shipper] = await db
      .select({ name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, userId));

    return { ...cargo, shipperName: shipper?.name ?? 'Desconhecido' };
  }

  async getCargo(id: string) {
    const [cargo] = await db
      .select({
        id: cargosTable.id,
        title: cargosTable.title,
        origin: cargosTable.origin,
        destination: cargosTable.destination,
        value: cargosTable.value,
        weight: cargosTable.weight,
        description: cargosTable.description,
        status: cargosTable.status,
        shipperId: cargosTable.shipperId,
        shipperName: usersTable.name,
        proposalCount: cargosTable.proposalCount,
        createdAt: cargosTable.createdAt,
      })
      .from(cargosTable)
      .leftJoin(usersTable, eq(cargosTable.shipperId, usersTable.id))
      .where(eq(cargosTable.id, id));

    if (!cargo) throw new NotFoundException('Carga não encontrada');

    const proposals = await db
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
      })
      .from(proposalsTable)
      .leftJoin(usersTable, eq(proposalsTable.userId, usersTable.id))
      .where(eq(proposalsTable.cargoId, id))
      .orderBy(sql`${proposalsTable.createdAt} DESC`);

    return {
      ...cargo,
      shipperName: cargo.shipperName ?? 'Desconhecido',
      proposals: proposals.map((p) => ({
        ...p,
        userName: p.userName ?? 'Desconhecido',
        userRole: p.userRole ?? 'motorista',
      })),
    };
  }
}
