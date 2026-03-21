import { Injectable } from '@nestjs/common';
import { db, cargosTable, proposalsTable } from '@workspace/db';
import { eq, count } from 'drizzle-orm';

@Injectable()
export class DashboardService {
  async getStats(userId: string, role: string) {
    if (role === 'embarcador') {
      const cargos = await db.select().from(cargosTable).where(eq(cargosTable.shipperId, userId));
      const cargoIds = cargos.map((c) => c.id);
      const allProposals = cargoIds.length > 0 ? await db.select().from(proposalsTable) : [];
      const myCargoProposals = allProposals.filter((p) => cargoIds.includes(p.cargoId));

      return {
        totalCargos: cargos.length,
        openCargos: cargos.filter((c) => c.status === 'open').length,
        assignedCargos: cargos.filter((c) => c.status === 'assigned').length,
        deliveredCargos: cargos.filter((c) => c.status === 'delivered').length,
        totalProposals: myCargoProposals.length,
        pendingProposals: myCargoProposals.filter((p) => p.status === 'pending').length,
        acceptedProposals: myCargoProposals.filter((p) => p.status === 'accepted').length,
        totalValue: cargos.reduce((sum, c) => sum + c.value, 0),
      };
    } else {
      const myProposals = await db
        .select()
        .from(proposalsTable)
        .where(eq(proposalsTable.userId, userId));
      const acceptedProposals = myProposals.filter((p) => p.status === 'accepted');
      const [openResult] = await db
        .select({ total: count() })
        .from(cargosTable)
        .where(eq(cargosTable.status, 'open'));

      return {
        totalCargos: openResult?.total ?? 0,
        openCargos: openResult?.total ?? 0,
        assignedCargos: 0,
        deliveredCargos: 0,
        totalProposals: myProposals.length,
        pendingProposals: myProposals.filter((p) => p.status === 'pending').length,
        acceptedProposals: acceptedProposals.length,
        totalValue: acceptedProposals.reduce((sum, p) => sum + p.value, 0),
      };
    }
  }
}
