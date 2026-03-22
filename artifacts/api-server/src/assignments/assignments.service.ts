import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { db } from '@workspace/db';
import {
  assignmentsTable,
  cargosTable,
  proposalsTable,
  usersTable,
} from '@workspace/db/schema';
import { eq, or } from 'drizzle-orm';
import { randomUUID } from 'crypto';

@Injectable()
export class AssignmentsService {
  async createAssignment(
    transportadoraId: string,
    dto: { cargoId: string; proposalId: string; motoristaId: string; value?: number; message?: string },
  ) {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, transportadoraId)).limit(1);
    if (!user || user.role !== 'transportadora') {
      throw new ForbiddenException('Apenas transportadoras podem atribuir motoristas');
    }

    // Verificar que a proposta pertence a esta transportadora
    const [proposal] = await db.select().from(proposalsTable).where(eq(proposalsTable.id, dto.proposalId)).limit(1);
    if (!proposal) throw new NotFoundException('Proposta não encontrada');
    if (proposal.userId !== transportadoraId) throw new ForbiddenException('Esta proposta não é sua');

    // Verificar que o motorista existe
    const [motorista] = await db.select().from(usersTable).where(eq(usersTable.id, dto.motoristaId)).limit(1);
    if (!motorista || motorista.role !== 'motorista') {
      throw new BadRequestException('Motorista não encontrado');
    }

    const [assignment] = await db.insert(assignmentsTable).values({
      id: randomUUID(),
      cargoId: dto.cargoId,
      proposalId: dto.proposalId,
      transportadoraId,
      transportadoraName: user.name,
      motoristaId: dto.motoristaId,
      motoristaName: motorista.name,
      status: 'pending',
      value: dto.value ?? proposal.value,
      message: dto.message ?? null,
    }).returning();

    return this.formatAssignment(assignment);
  }

  async getMyAssignments(userId: string) {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) throw new ForbiddenException('Usuário não encontrado');

    let rows: any[];
    if (user.role === 'transportadora') {
      rows = await db.select().from(assignmentsTable).where(eq(assignmentsTable.transportadoraId, userId));
    } else if (user.role === 'motorista') {
      rows = await db.select().from(assignmentsTable).where(eq(assignmentsTable.motoristaId, userId));
    } else {
      throw new ForbiddenException('Apenas transportadoras e motoristas podem ver atribuições');
    }

    return Promise.all(rows.map(async a => {
      const [cargo] = await db.select({ title: cargosTable.title, origin: cargosTable.origin, destination: cargosTable.destination })
        .from(cargosTable).where(eq(cargosTable.id, a.cargoId)).limit(1);
      return { ...this.formatAssignment(a), cargoTitle: cargo?.title ?? '', cargoOrigin: cargo?.origin ?? '', cargoDestination: cargo?.destination ?? '' };
    }));
  }

  async respondAssignment(assignmentId: string, motoristaId: string, action: 'accept' | 'reject') {
    const [assignment] = await db.select().from(assignmentsTable).where(eq(assignmentsTable.id, assignmentId)).limit(1);
    if (!assignment) throw new NotFoundException('Atribuição não encontrada');
    if (assignment.motoristaId !== motoristaId) throw new ForbiddenException('Acesso negado');
    if (assignment.status !== 'pending') throw new BadRequestException('Esta atribuição já foi respondida');

    const [updated] = await db.update(assignmentsTable)
      .set({ status: action === 'accept' ? 'accepted' : 'rejected' })
      .where(eq(assignmentsTable.id, assignmentId))
      .returning();

    return this.formatAssignment(updated);
  }

  async getMotoristas() {
    const rows = await db.select({ id: usersTable.id, name: usersTable.name, vehicleType: usersTable.vehicleType, city: usersTable.city, state: usersTable.state })
      .from(usersTable)
      .where(eq(usersTable.role, 'motorista'));
    return rows;
  }

  private formatAssignment(a: typeof assignmentsTable.$inferSelect) {
    return {
      id: a.id,
      cargoId: a.cargoId,
      proposalId: a.proposalId,
      transportadoraId: a.transportadoraId,
      transportadoraName: a.transportadoraName,
      motoristaId: a.motoristaId,
      motoristaName: a.motoristaName,
      status: a.status,
      value: a.value,
      message: a.message,
      createdAt: a.createdAt,
    };
  }
}
