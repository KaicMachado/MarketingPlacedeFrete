import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { db } from '@workspace/db';
import { assignmentsTable, usersTable, cargosTable } from '@workspace/db/schema';
import { eq, desc } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { NotificationsService } from '../notifications/notifications.service.js';

interface CreateAssignmentDto {
  cargoId: string;
  proposalId: string;
  motoristaId: string;
  value?: number;
  message?: string;
}

@Injectable()
export class AssignmentsService {
  constructor(@Inject(NotificationsService) private notificationsService: NotificationsService) {}

  async create(dto: CreateAssignmentDto, transportadoraId: string) {
    const [caller] = await db.select({ role: usersTable.role, name: usersTable.name, company: usersTable.company })
      .from(usersTable).where(eq(usersTable.id, transportadoraId)).limit(1);

    if (!caller || caller.role !== 'transportadora') {
      throw new ForbiddenException('Apenas transportadoras podem atribuir motoristas');
    }

    const [motorista] = await db.select({ role: usersTable.role })
      .from(usersTable).where(eq(usersTable.id, dto.motoristaId)).limit(1);

    if (!motorista || motorista.role !== 'motorista') {
      throw new BadRequestException('Usuário selecionado não é um motorista');
    }

    const [cargo] = await db.select({ title: cargosTable.title })
      .from(cargosTable).where(eq(cargosTable.id, dto.cargoId)).limit(1);

    const [assignment] = await db.insert(assignmentsTable).values({
      id: randomUUID(),
      cargoId: dto.cargoId,
      proposalId: dto.proposalId,
      transportadoraId,
      motoristaId: dto.motoristaId,
      transportadoraName: caller.company ?? caller.name,
      motoristaName: 'Pendente',
      value: dto.value ? Number(dto.value) : null,
      message: dto.message ?? null,
      status: 'pending',
    }).returning();

    // Notificar motorista sobre a nova oferta
    this.notificationsService.create(
      dto.motoristaId,
      `Nova oferta de serviço: "${cargo?.title ?? 'Frete'}" — ${caller.company ?? caller.name}. Aceite ou recuse em Minhas Atribuições.`,
      'assignment',
      '/assignments',
    ).catch(() => {});

    return assignment;
  }

  async getMyAssignments(userId: string) {
    const [user] = await db.select({ role: usersTable.role })
      .from(usersTable).where(eq(usersTable.id, userId)).limit(1);

    if (!user) throw new ForbiddenException('Usuário não encontrado');

    let rows: any[] = [];

    if (user.role === 'motorista') {
      rows = await db
        .select({
          assignment: assignmentsTable,
          cargo: cargosTable,
          transportadora: usersTable,
        })
        .from(assignmentsTable)
        .leftJoin(cargosTable, eq(assignmentsTable.cargoId, cargosTable.id))
        .leftJoin(usersTable, eq(assignmentsTable.transportadoraId, usersTable.id))
        .where(eq(assignmentsTable.motoristaId, userId))
        .orderBy(desc(assignmentsTable.createdAt));

      return rows.map(r => ({
        id: r.assignment.id,
        cargoId: r.assignment.cargoId,
        proposalId: r.assignment.proposalId,
        transportadoraId: r.assignment.transportadoraId,
        motoristaId: r.assignment.motoristaId,
        transportadoraName: r.transportadora?.name ?? 'Desconhecido',
        motoristaName: 'Você',
        cargoTitle: r.cargo?.title ?? 'Carga removida',
        cargoOrigin: r.cargo?.origin ?? '',
        cargoDestination: r.cargo?.destination ?? '',
        value: r.assignment.value,
        message: r.assignment.message ?? null,
        status: r.assignment.status,
        createdAt: r.assignment.createdAt,
      }));
    }

    if (user.role === 'transportadora') {
      const assignRows = await db
        .select({ assignment: assignmentsTable, cargo: cargosTable })
        .from(assignmentsTable)
        .leftJoin(cargosTable, eq(assignmentsTable.cargoId, cargosTable.id))
        .where(eq(assignmentsTable.transportadoraId, userId))
        .orderBy(desc(assignmentsTable.createdAt));

      const result = await Promise.all(assignRows.map(async r => {
        const [motoristaUser] = await db.select({ name: usersTable.name })
          .from(usersTable).where(eq(usersTable.id, r.assignment.motoristaId)).limit(1);

        return {
          id: r.assignment.id,
          cargoId: r.assignment.cargoId,
          proposalId: r.assignment.proposalId,
          transportadoraId: r.assignment.transportadoraId,
          motoristaId: r.assignment.motoristaId,
          transportadoraName: 'Você',
          motoristaName: motoristaUser?.name ?? 'Desconhecido',
          cargoTitle: r.cargo?.title ?? 'Carga removida',
          cargoOrigin: r.cargo?.origin ?? '',
          cargoDestination: r.cargo?.destination ?? '',
          value: r.assignment.value,
          message: r.assignment.message ?? null,
          status: r.assignment.status,
          createdAt: r.assignment.createdAt,
        };
      }));

      return result;
    }

    return [];
  }

  async getMotoristas() {
    const motoristas = await db.select({
      id: usersTable.id,
      name: usersTable.name,
      city: usersTable.city,
      state: usersTable.state,
      vehicleType: usersTable.vehicleType,
      cnhCategory: usersTable.cnhCategory,
      antt: usersTable.antt,
    })
      .from(usersTable)
      .where(eq(usersTable.role, 'motorista'));

    return motoristas;
  }

  async acceptAssignment(assignmentId: string, userId: string) {
    return this.respond(assignmentId, userId, 'accepted');
  }

  async rejectAssignment(assignmentId: string, userId: string) {
    return this.respond(assignmentId, userId, 'rejected');
  }

  private async respond(assignmentId: string, userId: string, status: 'accepted' | 'rejected') {
    const [assignment] = await db.select().from(assignmentsTable)
      .where(eq(assignmentsTable.id, assignmentId)).limit(1);

    if (!assignment) throw new NotFoundException('Atribuição não encontrada');
    if (assignment.motoristaId !== userId) throw new ForbiddenException('Acesso negado');

    const [updated] = await db.update(assignmentsTable)
      .set({ status })
      .where(eq(assignmentsTable.id, assignmentId))
      .returning();

    // Buscar dados para notificação
    const [cargo] = await db.select({ title: cargosTable.title })
      .from(cargosTable).where(eq(cargosTable.id, assignment.cargoId)).limit(1);
    const [motorista] = await db.select({ name: usersTable.name })
      .from(usersTable).where(eq(usersTable.id, userId)).limit(1);

    const cargoTitle = cargo?.title ?? 'Frete';
    const motoristaName = motorista?.name ?? 'O motorista';

    if (status === 'accepted') {
      this.notificationsService.create(
        assignment.transportadoraId,
        `${motoristaName} aceitou a oferta para "${cargoTitle}". Inicie o chat para combinar os detalhes.`,
        'assignment',
        '/assignments',
      ).catch(() => {});
    } else {
      this.notificationsService.create(
        assignment.transportadoraId,
        `${motoristaName} recusou a oferta para "${cargoTitle}". Você pode oferecer para outro motorista.`,
        'assignment',
        '/assignments',
      ).catch(() => {});
    }

    return updated;
  }
}
