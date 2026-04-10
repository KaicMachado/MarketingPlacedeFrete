import { Injectable } from '@nestjs/common';
import { db } from '@workspace/db';
import { carrierRoutesTable, cargosTable, usersTable } from '@workspace/db/schema';
import { eq, and, ne, ilike } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { NotificationsService } from '../notifications/notifications.service.js';

@Injectable()
export class ReturnFreightService {
  constructor(private notificationsService: NotificationsService) {}

  // ── Helpers ──────────────────────────────────────────────────────────────

  private extractState(location: string): string {
    const parts = location.split(',');
    const raw = parts.length > 1 ? parts[parts.length - 1].trim() : location.trim();
    return raw.replace(/^[-\s]+/, '').toUpperCase().slice(0, 2);
  }

  // ── CRUD ─────────────────────────────────────────────────────────────────

  async registerRoute(transportadoraId: string, dto: any) {
    const originState = this.extractState(dto.origin);
    const destinationState = this.extractState(dto.destination);
    const returnOrigin = dto.returnOrigin || dto.destination;
    const returnOriginState = this.extractState(returnOrigin);
    const returnDestination = dto.returnDestination || dto.origin;
    const returnDestinationState = this.extractState(returnDestination);

    const [route] = await db.insert(carrierRoutesTable).values({
      id: randomUUID(),
      transportadoraId,
      origin: dto.origin,
      originState,
      destination: dto.destination,
      destinationState,
      departureDate: dto.departureDate ?? null,
      arrivalDate: dto.arrivalDate ?? null,
      vehicleType: dto.vehicleType,
      vehicleCapacity: dto.vehicleCapacity ?? null,
      vehiclePlate: dto.vehiclePlate ?? null,
      returnAvailable: dto.returnAvailable !== false ? 1 : 0,
      returnOrigin,
      returnOriginState,
      returnDestination,
      returnDestinationState,
      returnAvailableFrom: dto.returnAvailableFrom ?? null,
      returnAvailableUntil: dto.returnAvailableUntil ?? null,
      acceptedCargoTypes: dto.acceptedCargoTypes ? JSON.stringify(dto.acceptedCargoTypes) : null,
      returnNotes: dto.returnNotes ?? null,
      expectedReturnValue: dto.expectedReturnValue ?? null,
      status: 'available',
    }).returning();

    if (route.returnAvailable) {
      await this.runMatchingForRoute(route).catch(() => {});
    }

    return route;
  }

  async listMyRoutes(transportadoraId: string) {
    return db.select().from(carrierRoutesTable)
      .where(eq(carrierRoutesTable.transportadoraId, transportadoraId))
      .orderBy(carrierRoutesTable.createdAt);
  }

  async deleteRoute(transportadoraId: string, routeId: string) {
    await db.delete(carrierRoutesTable)
      .where(and(eq(carrierRoutesTable.id, routeId), eq(carrierRoutesTable.transportadoraId, transportadoraId)));
    return { success: true };
  }

  async updateStatus(transportadoraId: string, routeId: string, status: string) {
    await db.update(carrierRoutesTable)
      .set({ status })
      .where(and(eq(carrierRoutesTable.id, routeId), eq(carrierRoutesTable.transportadoraId, transportadoraId)));
    return { success: true };
  }

  // ── Matches para transportadora ──────────────────────────────────────────

  async getMatchesForCarrier(transportadoraId: string) {
    const routes = await db.select().from(carrierRoutesTable)
      .where(and(
        eq(carrierRoutesTable.transportadoraId, transportadoraId),
        eq(carrierRoutesTable.returnAvailable, 1),
      ));

    const results = [];
    for (const route of routes) {
      const matchingCargos = await this.findMatchingCargos(route);
      const complementaryCarriers = await this.findComplementaryCarriers(route, transportadoraId);
      results.push({ route, matchingCargos, complementaryCarriers });
    }
    return results;
  }

  // ── Board público de retornos disponíveis ────────────────────────────────

  async listPublicReturnBoard(filters?: { originState?: string; destinationState?: string }) {
    const conditions: any[] = [
      eq(carrierRoutesTable.status, 'available'),
      eq(carrierRoutesTable.returnAvailable, 1),
    ];
    if (filters?.originState) {
      conditions.push(ilike(carrierRoutesTable.returnOriginState, `%${filters.originState}%`));
    }
    if (filters?.destinationState) {
      conditions.push(ilike(carrierRoutesTable.returnDestinationState, `%${filters.destinationState}%`));
    }

    return db.select({
      id: carrierRoutesTable.id,
      transportadoraId: carrierRoutesTable.transportadoraId,
      origin: carrierRoutesTable.origin,
      destination: carrierRoutesTable.destination,
      departureDate: carrierRoutesTable.departureDate,
      arrivalDate: carrierRoutesTable.arrivalDate,
      vehicleType: carrierRoutesTable.vehicleType,
      vehicleCapacity: carrierRoutesTable.vehicleCapacity,
      returnOrigin: carrierRoutesTable.returnOrigin,
      returnDestination: carrierRoutesTable.returnDestination,
      returnOriginState: carrierRoutesTable.returnOriginState,
      returnDestinationState: carrierRoutesTable.returnDestinationState,
      returnAvailableFrom: carrierRoutesTable.returnAvailableFrom,
      returnAvailableUntil: carrierRoutesTable.returnAvailableUntil,
      expectedReturnValue: carrierRoutesTable.expectedReturnValue,
      returnNotes: carrierRoutesTable.returnNotes,
      acceptedCargoTypes: carrierRoutesTable.acceptedCargoTypes,
      status: carrierRoutesTable.status,
      createdAt: carrierRoutesTable.createdAt,
      name: usersTable.name,
      company: usersTable.company,
      phone: usersTable.phone,
      avatarUrl: usersTable.profilePhotoUrl,
    })
      .from(carrierRoutesTable)
      .innerJoin(usersTable, eq(carrierRoutesTable.transportadoraId, usersTable.id))
      .where(and(...conditions))
      .orderBy(carrierRoutesTable.createdAt);
  }

  // ── Chamado pelo CargosService ao criar nova carga ───────────────────────

  async notifyCarriersForNewCargo(cargo: any) {
    try {
      const originState = this.extractState(cargo.origin);
      const destinationState = this.extractState(cargo.destination);

      const rows = await db.select({ routeId: carrierRoutesTable.id, tid: carrierRoutesTable.transportadoraId })
        .from(carrierRoutesTable)
        .where(and(
          eq(carrierRoutesTable.status, 'available'),
          eq(carrierRoutesTable.returnAvailable, 1),
          ilike(carrierRoutesTable.returnOriginState, `%${originState}%`),
          ilike(carrierRoutesTable.returnDestinationState, `%${destinationState}%`),
        ));

      for (const { tid } of rows) {
        const msg = `🔄 Oportunidade de retorno! Nova carga "${cargo.title}" de ${cargo.origin} → ${cargo.destination} combina com seu frete retorno. Não deixe seu veículo voltar vazio!`;
        await this.notificationsService.create(tid, msg, 'return_freight', '/frete-retorno');
      }
    } catch {
      // best-effort
    }
  }

  // ── Matching privado ─────────────────────────────────────────────────────

  private async findMatchingCargos(route: any) {
    if (!route.returnOriginState || !route.returnDestinationState) return [];

    return db.select({
      id: cargosTable.id,
      title: cargosTable.title,
      origin: cargosTable.origin,
      destination: cargosTable.destination,
      weight: cargosTable.weight,
      vehicleType: cargosTable.vehicleType,
      pickupDate: cargosTable.pickupDate,
      suggestedFreightValue: cargosTable.suggestedFreightValue,
      isUrgent: cargosTable.isUrgent,
      shipperId: cargosTable.shipperId,
      shipperName: usersTable.name,
      shipperCompany: usersTable.company,
    })
      .from(cargosTable)
      .innerJoin(usersTable, eq(cargosTable.shipperId, usersTable.id))
      .where(and(
        eq(cargosTable.status, 'open'),
        ilike(cargosTable.origin, `%, ${route.returnOriginState}%`),
        ilike(cargosTable.destination, `%, ${route.returnDestinationState}%`),
      ));
  }

  private async findComplementaryCarriers(route: any, excludeId: string) {
    return db.select({
      id: carrierRoutesTable.id,
      transportadoraId: carrierRoutesTable.transportadoraId,
      origin: carrierRoutesTable.origin,
      destination: carrierRoutesTable.destination,
      vehicleType: carrierRoutesTable.vehicleType,
      vehicleCapacity: carrierRoutesTable.vehicleCapacity,
      departureDate: carrierRoutesTable.departureDate,
      returnAvailableFrom: carrierRoutesTable.returnAvailableFrom,
      name: usersTable.name,
      company: usersTable.company,
      phone: usersTable.phone,
    })
      .from(carrierRoutesTable)
      .innerJoin(usersTable, eq(carrierRoutesTable.transportadoraId, usersTable.id))
      .where(and(
        eq(carrierRoutesTable.status, 'available'),
        ne(carrierRoutesTable.transportadoraId, excludeId),
        ilike(carrierRoutesTable.originState, `%${route.destinationState}%`),
        ilike(carrierRoutesTable.destinationState, `%${route.originState}%`),
      ));
  }

  private async runMatchingForRoute(route: any) {
    const [carrier] = await db.select({ name: usersTable.name })
      .from(usersTable).where(eq(usersTable.id, route.transportadoraId));

    const matchingCargos = await this.findMatchingCargos(route);
    const complementaryCarriers = await this.findComplementaryCarriers(route, route.transportadoraId);
    const total = matchingCargos.length + complementaryCarriers.length;

    if (total > 0) {
      const msg = `🔄 ${total} oportunidade${total > 1 ? 's' : ''} de frete retorno encontrada${total > 1 ? 's' : ''} para sua rota ${route.origin} → ${route.destination}! Confira no painel de Frete Retorno.`;
      await this.notificationsService.create(route.transportadoraId, msg, 'return_freight', '/frete-retorno');
    }

    for (const cargo of matchingCargos) {
      const name = carrier?.name ?? 'Uma transportadora';
      const msg = `🚛 Transportadora com retorno disponível para sua carga! ${name} estará em ${route.destination} com ${route.vehicleType} disponível para "${cargo.title}". Ótima oportunidade de reduzir custo!`;
      await this.notificationsService.create(cargo.shipperId, msg, 'return_freight', '/frete-retorno');
    }

    for (const cc of complementaryCarriers) {
      const name = carrier?.name ?? 'Uma transportadora';
      const msg = `🤝 Parceria de rota complementar! ${name} faz ${route.origin} → ${route.destination} e pode ser uma parceira ideal para a sua rota ${cc.origin} → ${cc.destination}.`;
      await this.notificationsService.create(cc.transportadoraId, msg, 'return_freight', '/frete-retorno');
    }
  }
}
