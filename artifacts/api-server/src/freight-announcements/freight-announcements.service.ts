import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Inject,
} from '@nestjs/common';
import { db } from '@workspace/db';
import {
  freightAnnouncementsTable,
  announcementInterestsTable,
  usersTable,
  proposalsTable,
} from '@workspace/db/schema';
import { eq, desc, and } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { NotificationsService } from '../notifications/notifications.service.js';

interface CreateAnnouncementDto {
  proposalId: string;
  cargoId: string;
  origin: string;
  destination: string;
  vehicleType?: string;
  weight?: number;
  freightValue?: number;
  notes?: string;
}

@Injectable()
export class FreightAnnouncementsService {
  constructor(@Inject(NotificationsService) private notificationsService: NotificationsService) {}

  async create(dto: CreateAnnouncementDto, userId: string) {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user || user.role !== 'transportadora') {
      throw new ForbiddenException('Apenas transportadoras podem criar anúncios de frete');
    }

    const [proposal] = await db.select().from(proposalsTable).where(eq(proposalsTable.id, dto.proposalId)).limit(1);
    if (!proposal) throw new NotFoundException('Proposta não encontrada');
    if (proposal.userId !== userId) throw new ForbiddenException('Esta proposta não é sua');
    if (proposal.status !== 'accepted') {
      throw new BadRequestException('Só é possível anunciar fretes de propostas aceitas');
    }

    const [ann] = await db.insert(freightAnnouncementsTable).values({
      id: randomUUID(),
      proposalId: dto.proposalId,
      cargoId: dto.cargoId,
      transportadoraId: userId,
      transportadoraName: user.name,
      transportadoraCompany: user.company ?? null,
      origin: dto.origin,
      destination: dto.destination,
      vehicleType: dto.vehicleType ?? null,
      weight: dto.weight ? Number(dto.weight) : null,
      freightValue: dto.freightValue ? Number(dto.freightValue) : null,
      notes: dto.notes ?? null,
      status: 'open',
    }).returning();

    return ann;
  }

  async findAll() {
    const rows = await db
      .select()
      .from(freightAnnouncementsTable)
      .where(eq(freightAnnouncementsTable.status, 'open'))
      .orderBy(desc(freightAnnouncementsTable.createdAt));
    return rows;
  }

  async findMy(userId: string) {
    const rows = await db
      .select()
      .from(freightAnnouncementsTable)
      .where(eq(freightAnnouncementsTable.transportadoraId, userId))
      .orderBy(desc(freightAnnouncementsTable.createdAt));
    return rows;
  }

  async findOne(id: string) {
    const [ann] = await db.select().from(freightAnnouncementsTable).where(eq(freightAnnouncementsTable.id, id)).limit(1);
    if (!ann) throw new NotFoundException('Anúncio não encontrado');
    return ann;
  }

  async close(announcementId: string, userId: string) {
    const [ann] = await db.select().from(freightAnnouncementsTable).where(eq(freightAnnouncementsTable.id, announcementId)).limit(1);
    if (!ann) throw new NotFoundException('Anúncio não encontrado');
    if (ann.transportadoraId !== userId) throw new ForbiddenException('Acesso negado');

    const [updated] = await db.update(freightAnnouncementsTable)
      .set({ status: 'closed' })
      .where(eq(freightAnnouncementsTable.id, announcementId))
      .returning();
    return updated;
  }

  async showInterest(announcementId: string, userId: string) {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user || user.role !== 'motorista') {
      throw new ForbiddenException('Apenas motoristas podem demonstrar interesse');
    }

    const [ann] = await db.select().from(freightAnnouncementsTable).where(eq(freightAnnouncementsTable.id, announcementId)).limit(1);
    if (!ann) throw new NotFoundException('Anúncio não encontrado');
    if (ann.status !== 'open') throw new BadRequestException('Este anúncio não está mais disponível');

    const [existing] = await db
      .select()
      .from(announcementInterestsTable)
      .where(and(
        eq(announcementInterestsTable.announcementId, announcementId),
        eq(announcementInterestsTable.motoristaId, userId),
      ))
      .limit(1);

    if (existing) throw new ConflictException('Você já demonstrou interesse neste frete');

    const [interest] = await db.insert(announcementInterestsTable).values({
      id: randomUUID(),
      announcementId,
      motoristaId: userId,
      motoristaName: user.name,
      transportadoraId: ann.transportadoraId,
      status: 'pending',
    }).returning();

    // Notificar a transportadora sobre o novo interesse
    this.notificationsService.create(
      ann.transportadoraId,
      `${user.name} demonstrou interesse no seu frete ${ann.origin} → ${ann.destination}. Acesse Meus Anúncios para conversar.`,
      'interest',
      '/freight-announcements',
    ).catch(() => {});

    return interest;
  }

  async getInterests(announcementId: string, userId: string) {
    const [ann] = await db.select().from(freightAnnouncementsTable).where(eq(freightAnnouncementsTable.id, announcementId)).limit(1);
    if (!ann) throw new NotFoundException('Anúncio não encontrado');
    if (ann.transportadoraId !== userId) throw new ForbiddenException('Acesso negado');

    const rows = await db
      .select({
        interest: announcementInterestsTable,
        motorista: usersTable,
      })
      .from(announcementInterestsTable)
      .leftJoin(usersTable, eq(announcementInterestsTable.motoristaId, usersTable.id))
      .where(eq(announcementInterestsTable.announcementId, announcementId))
      .orderBy(desc(announcementInterestsTable.createdAt));

    return rows.map(r => ({
      id: r.interest.id,
      announcementId: r.interest.announcementId,
      motoristaId: r.interest.motoristaId,
      motoristaName: r.motorista?.name ?? r.interest.motoristaName,
      vehicleType: r.motorista?.vehicleType ?? null,
      vehiclePlate: r.motorista?.vehiclePlate ?? null,
      city: r.motorista?.city ?? null,
      state: r.motorista?.state ?? null,
      cnhCategory: r.motorista?.cnhCategory ?? null,
      antt: r.motorista?.antt ?? null,
      status: r.interest.status,
      createdAt: r.interest.createdAt,
    }));
  }

  async getMyInterests(userId: string) {
    const rows = await db
      .select({
        interest: announcementInterestsTable,
        announcement: freightAnnouncementsTable,
      })
      .from(announcementInterestsTable)
      .leftJoin(freightAnnouncementsTable, eq(announcementInterestsTable.announcementId, freightAnnouncementsTable.id))
      .where(eq(announcementInterestsTable.motoristaId, userId))
      .orderBy(desc(announcementInterestsTable.createdAt));

    return rows.map(r => ({
      id: r.interest.id,
      announcementId: r.interest.announcementId,
      transportadoraId: r.interest.transportadoraId,
      transportadoraName: r.announcement?.transportadoraName ?? 'Desconhecido',
      transportadoraCompany: r.announcement?.transportadoraCompany ?? null,
      origin: r.announcement?.origin ?? '',
      destination: r.announcement?.destination ?? '',
      freightValue: r.announcement?.freightValue ?? null,
      vehicleType: r.announcement?.vehicleType ?? null,
      status: r.interest.status,
      createdAt: r.interest.createdAt,
    }));
  }
}
