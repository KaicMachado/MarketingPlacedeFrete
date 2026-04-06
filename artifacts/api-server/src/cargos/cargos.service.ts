import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { db } from '@workspace/db';
import { cargosTable, proposalsTable, usersTable } from '@workspace/db/schema';
import { eq, desc, or, ilike, and, ne } from 'drizzle-orm';
import { randomUUID } from 'crypto';

interface CreateCargoDto {
  title: string;
  description?: string;
  origin: string;
  destination: string;
  weight: number;
  value: number;
  cargoValue?: number;
  suggestedFreightValue?: number;
  vehicleType?: string;
  bodyType?: string;
  isUrgent?: boolean;
  isTrackable?: boolean;
  freightNegotiable?: boolean;
  pickupDate?: string;
  deliveryDate?: string;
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
      cargoValue: dto.cargoValue ? Number(dto.cargoValue) : null,
      suggestedFreightValue: dto.suggestedFreightValue ? Number(dto.suggestedFreightValue) : null,
      vehicleType: dto.vehicleType ?? null,
      bodyType: dto.bodyType ?? null,
      isUrgent: dto.isUrgent ? 1 : 0,
      isTrackable: dto.isTrackable ? 1 : 0,
      freightNegotiable: dto.freightNegotiable ? 1 : 0,
      pickupDate: dto.pickupDate ?? null,
      deliveryDate: dto.deliveryDate ?? null,
      imageUrl: dto.imageUrl ?? null,
      status: 'open',
      proposalCount: 0,
    }).returning();

    return cargo;
  }

  async listCargos(filters?: {
    status?: string;
    vehicleType?: string;
    bodyType?: string;
    originState?: string;
    destinationState?: string;
    search?: string;
    negotiable?: string;
    urgent?: string;
  }) {
    const conditions: any[] = [];

    const status = filters?.status ?? 'open';
    conditions.push(eq(cargosTable.status, status as any));

    if (filters?.vehicleType) conditions.push(eq(cargosTable.vehicleType, filters.vehicleType));
    if (filters?.bodyType) conditions.push(eq(cargosTable.bodyType, filters.bodyType));
    if (filters?.negotiable === '1') conditions.push(eq(cargosTable.freightNegotiable, 1));
    if (filters?.urgent === '1') conditions.push(eq(cargosTable.isUrgent, 1));

    if (filters?.originState) conditions.push(ilike(cargosTable.origin, `%${filters.originState}%`));
    if (filters?.destinationState) conditions.push(ilike(cargosTable.destination, `%${filters.destinationState}%`));

    if (filters?.search) {
      const term = `%${filters.search}%`;
      conditions.push(or(
        ilike(cargosTable.title, term),
        ilike(cargosTable.origin, term),
        ilike(cargosTable.destination, term),
      ));
    }

    return db.select().from(cargosTable)
      .where(and(...conditions))
      .orderBy(desc(cargosTable.isUrgent), desc(cargosTable.createdAt));
  }

  async getMyCargos(userId: string) {
    return db.select().from(cargosTable)
      .where(eq(cargosTable.shipperId, userId))
      .orderBy(desc(cargosTable.createdAt));
  }

  async getRecommendedCargos(userId: string) {
    const [user] = await db.select({ city: usersTable.city, state: usersTable.state })
      .from(usersTable).where(eq(usersTable.id, userId)).limit(1);

    const city = user?.city?.trim();
    const state = user?.state?.trim();

    const hasLocation = !!(city || state);

    if (hasLocation) {
      const conditions: any[] = [];
      if (city) {
        conditions.push(ilike(cargosTable.origin, `%${city}%`));
        conditions.push(ilike(cargosTable.destination, `%${city}%`));
      }
      if (state) {
        conditions.push(ilike(cargosTable.origin, `%${state}%`));
        conditions.push(ilike(cargosTable.destination, `%${state}%`));
      }

      const regionMatches = await db.select()
        .from(cargosTable)
        .where(and(eq(cargosTable.status, 'open'), or(...conditions)))
        .orderBy(desc(cargosTable.isUrgent), desc(cargosTable.createdAt))
        .limit(8);

      if (regionMatches.length > 0) {
        return { cargos: regionMatches, matchedBy: city ?? state, hasLocation: true };
      }
    }

    // Fallback: urgentes e mais recentes quando sem localização ou sem matches
    const fallback = await db.select()
      .from(cargosTable)
      .where(eq(cargosTable.status, 'open'))
      .orderBy(desc(cargosTable.isUrgent), desc(cargosTable.createdAt))
      .limit(8);

    return { cargos: fallback, matchedBy: null, hasLocation };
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
