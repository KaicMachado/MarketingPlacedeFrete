import { Injectable } from '@nestjs/common';
import { db } from '@workspace/db';
import { proposalsTable, assignmentsTable, announcementInterestsTable } from '@workspace/db/schema';
import { eq, and } from 'drizzle-orm';

@Injectable()
export class NotificationsService {
  async getCounts(userId: string, role: string) {
    let pendingProposals = 0;
    let pendingAssignments = 0;
    let pendingInterests = 0;

    if (role === 'embarcador') {
      const rows = await db.select({ id: proposalsTable.id })
        .from(proposalsTable)
        .where(eq(proposalsTable.status, 'pending'));
      const cargoRows = await db.query?.cargosTable?.findMany?.({ where: { shipperId: userId } }) ?? [];
      pendingProposals = rows.length;
    }

    if (role === 'transportadora') {
      const rows = await db.select({ id: proposalsTable.id })
        .from(proposalsTable)
        .where(and(
          eq(proposalsTable.userId, userId),
          eq(proposalsTable.status, 'accepted')
        ));
      pendingProposals = rows.length;

      const interests = await db.select({ id: announcementInterestsTable.id })
        .from(announcementInterestsTable)
        .where(eq(announcementInterestsTable.status, 'pending'));
      pendingInterests = interests.length;
    }

    if (role === 'motorista') {
      const rows = await db.select({ id: assignmentsTable.id })
        .from(assignmentsTable)
        .where(and(
          eq(assignmentsTable.motoristId, userId),
          eq(assignmentsTable.status, 'pending')
        ));
      pendingAssignments = rows.length;
    }

    return { pendingProposals, pendingAssignments, pendingInterests };
  }
}
