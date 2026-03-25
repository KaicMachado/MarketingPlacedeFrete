import { Injectable } from '@nestjs/common';
import { db } from '@workspace/db';
import { cargosTable, proposalsTable, assignmentsTable, usersTable } from '@workspace/db/schema';
import { eq, inArray, count, sum } from 'drizzle-orm';

@Injectable()
export class DashboardService {
  async getStats(userId: string, _role?: string) {
    const [user] = await db.select({ role: usersTable.role })
      .from(usersTable).where(eq(usersTable.id, userId)).limit(1);

    if (!user) return this.emptyStats();

    if (user.role === 'embarcador') {
      const myCargos = await db.select({
        id: cargosTable.id,
        status: cargosTable.status,
        value: cargosTable.value,
      }).from(cargosTable).where(eq(cargosTable.shipperId, userId));

      const totalCargos = myCargos.length;
      const openCargos = myCargos.filter(c => c.status === 'open').length;
      const assignedCargos = myCargos.filter(c => c.status === 'assigned' || c.status === 'delivered').length;
      const totalValue = myCargos.reduce((acc, c) => acc + (c.value ?? 0), 0);

      const cargoIds = myCargos.map(c => c.id);
      let totalProposals = 0;
      let acceptedProposals = 0;
      let pendingProposals = 0;

      if (cargoIds.length > 0) {
        const proposals = await db.select({ status: proposalsTable.status })
          .from(proposalsTable).where(inArray(proposalsTable.cargoId, cargoIds));
        totalProposals = proposals.length;
        acceptedProposals = proposals.filter(p => p.status === 'accepted').length;
        pendingProposals = proposals.filter(p => p.status === 'pending').length;
      }

      return {
        totalCargos,
        openCargos,
        assignedCargos,
        totalProposals,
        pendingProposals,
        acceptedProposals,
        totalValue,
        totalAssignments: 0,
        pendingAssignments: 0,
        acceptedAssignments: 0,
      };
    }

    if (user.role === 'transportadora') {
      const proposals = await db.select({
        status: proposalsTable.status,
        value: proposalsTable.value,
        cargoId: proposalsTable.cargoId,
      }).from(proposalsTable).where(eq(proposalsTable.userId, userId));

      const totalProposals = proposals.length;
      const pendingProposals = proposals.filter(p => p.status === 'pending').length;
      const acceptedProposals = proposals.filter(p => p.status === 'accepted').length;
      const assignedCargos = acceptedProposals;

      const acceptedValues = proposals
        .filter(p => p.status === 'accepted')
        .reduce((acc, p) => acc + (p.value ?? 0), 0);

      const [{ value: openCargosCount }] = await db.select({ value: count() })
        .from(cargosTable).where(eq(cargosTable.status, 'open'));

      return {
        totalCargos: openCargosCount,
        openCargos: openCargosCount,
        assignedCargos,
        totalProposals,
        pendingProposals,
        acceptedProposals,
        totalValue: acceptedValues,
        totalAssignments: 0,
        pendingAssignments: 0,
        acceptedAssignments: 0,
      };
    }

    if (user.role === 'motorista') {
      const assignments = await db.select({
        status: assignmentsTable.status,
      }).from(assignmentsTable).where(eq(assignmentsTable.motoristaId, userId));

      const totalAssignments = assignments.length;
      const pendingAssignments = assignments.filter(a => a.status === 'pending').length;
      const acceptedAssignments = assignments.filter(a => a.status === 'accepted').length;

      const [{ value: openCargosCount }] = await db.select({ value: count() })
        .from(cargosTable).where(eq(cargosTable.status, 'open'));

      return {
        totalCargos: openCargosCount,
        openCargos: openCargosCount,
        assignedCargos: acceptedAssignments,
        totalProposals: totalAssignments,
        pendingProposals: pendingAssignments,
        acceptedProposals: acceptedAssignments,
        totalValue: 0,
        totalAssignments,
        pendingAssignments,
        acceptedAssignments,
      };
    }

    return this.emptyStats();
  }

  private emptyStats() {
    return {
      totalCargos: 0,
      openCargos: 0,
      assignedCargos: 0,
      totalProposals: 0,
      pendingProposals: 0,
      acceptedProposals: 0,
      totalValue: 0,
      totalAssignments: 0,
      pendingAssignments: 0,
      acceptedAssignments: 0,
    };
  }
}
