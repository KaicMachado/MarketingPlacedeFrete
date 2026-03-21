import { Injectable } from '@nestjs/common';
import { db } from '@workspace/db';
import { cargosTable, proposalsTable } from '@workspace/db/schema';
import { eq, inArray, count } from 'drizzle-orm';

@Injectable()
export class DashboardService {
  async getStats(userId: string, role: string) {
    if (role === 'embarcador') {
      const cargos = await db.select().from(cargosTable).where(eq(cargosTable.shipperId, userId));
      const cargoIds = cargos.map(c => c.id);
      const proposals = cargoIds.length > 0
        ? await db.select().from(proposalsTable).where(inArray(proposalsTable.cargoId, cargoIds))
        : [];

      return {
        totalCargos: cargos.length,
        openCargos: cargos.filter(c => c.status === 'open').length,
        assignedCargos: cargos.filter(c => c.status === 'assigned').length,
        deliveredCargos: cargos.filter(c => c.status === 'delivered').length,
        totalProposals: proposals.length,
        pendingProposals: proposals.filter(p => p.status === 'pending').length,
        acceptedProposals: proposals.filter(p => p.status === 'accepted').length,
        totalValue: cargos.reduce((sum, c) => sum + c.value, 0),
      };
    } else {
      const myProposals = await db.select().from(proposalsTable).where(eq(proposalsTable.userId, userId));
      const [{ openCount }] = await db
        .select({ openCount: count() })
        .from(cargosTable)
        .where(eq(cargosTable.status, 'open'));
      const accepted = myProposals.filter(p => p.status === 'accepted');

      return {
        totalCargos: Number(openCount),
        openCargos: Number(openCount),
        assignedCargos: 0,
        deliveredCargos: 0,
        totalProposals: myProposals.length,
        pendingProposals: myProposals.filter(p => p.status === 'pending').length,
        acceptedProposals: accepted.length,
        totalValue: accepted.reduce((sum, p) => sum + p.value, 0),
      };
    }
  }
}
