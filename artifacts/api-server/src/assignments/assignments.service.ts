import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { db } from '@workspace/db';
import { assignmentsTable, usersTable, cargosTable } from '@workspace/db/schema';
import { eq, desc } from 'drizzle-orm';
import { randomUUID } from 'crypto';

interface CreateAssignmentDto {
  cargoId: string;
  proposalId: string;
  motoristaId: string;
  value?: number;
  message?: string;
}

@Injectable()
export class AssignmentsService {
  async create(dto: CreateAssignmentDto, transportadoraId: string) {
    const [caller] = await db.select({ role: usersTable.role })
      .from(usersTable).where(eq(usersTable.id, transportadoraId)).limit(1);

    if (!caller || caller.role !== 'transportadora') {
      throw new ForbiddenException('Apenas transportadoras podem atribuir motoristas');
    }

    const [motorista] = await db.select({ role: usersTable.role })
      .from(usersTable).where(eq(usersTable.id, dto.motoristaId)).limit(1);

    if (!motorista || motorista.role !== 'motorista') {
      throw new BadRequestException('Usuário selecionado não é um motorista');
    }

    const [assignment] = await db.insert(assignmentsTable).values({
      id: randomUUID(),
      cargoId: dto.cargoId,
      proposalId: dto.proposalId,
      transportadoraId,
      motoristaId: dto.motoristaId,
      value: dto.value ? Number(dto.value) : null,
      message: dto.message ?? null,
      status: 'pending',
    }).returning();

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
      // Buscar atribuições desta transportadora com dados do motorista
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

    return updated;
  }
}
