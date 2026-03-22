import { Injectable } from '@nestjs/common';
import { db } from '@workspace/db';
import { cargosTable, proposalsTable, assignmentsTable, usersTable } from '@workspace/db/schema';
import { eq, inArray, count } from 'drizzle-orm';

@Injectable()
export class DashboardService {
  async getStats(userId: string, _role?: string) {
    const [user] = await db.select({ role: usersTable.role })
      .from(usersTable).where(eq(usersTable.id, userId)).limit(1);

    if (!user) return { totalCargos: 0, totalProposals: 0, acceptedProposals: 0 };

    if (user.role === 'embarcador') {
      const myCargos = await db.select({ id: cargosTable.id })
        .from(cargosTable).where(eq(cargosTable.shipperId, userId));

      const cargoIds = myCargos.map(c => c.id);
      const totalCargos = cargoIds.length;

      if (cargoIds.length === 0) return { totalCargos, totalProposals: 0, acceptedProposals: 0 };

      const proposals = await db.select({ status: proposalsTable.status })
        .from(proposalsTable).where(inArray(proposalsTable.cargoId, cargoIds));

      return {
        totalCargos,
        totalProposals: proposals.length,
        acceptedProposals: proposals.filter(p => p.status === 'accepted').length,
      };
    }

    if (user.role === 'transportadora') {
      const proposals = await db.select({ status: proposalsTable.status })
        .from(proposalsTable).where(eq(proposalsTable.userId, userId));

      const [{ value: totalCargos }] = await db.select({ value: count() })
        .from(cargosTable).where(eq(cargosTable.status, 'open'));

      return {
        totalCargos,
        totalProposals: proposals.length,
        acceptedProposals: proposals.filter(p => p.status === 'accepted').length,
      };
    }

    if (user.role === 'motorista') {
      const assignments = await db.select({ status: assignmentsTable.status })
        .from(assignmentsTable).where(eq(assignmentsTable.motoristaId, userId));

      const [{ value: totalCargos }] = await db.select({ value: count() })
        .from(cargosTable).where(eq(cargosTable.status, 'open'));

      return {
        totalCargos,
        totalProposals: assignments.length,
        acceptedProposals: assignments.filter(a => a.status === 'accepted').length,
      };
    }

    return { totalCargos: 0, totalProposals: 0, acceptedProposals: 0 };
  }
}
