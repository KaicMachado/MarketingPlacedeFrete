import { Injectable } from '@nestjs/common';
import { db } from '@workspace/db';
import {
  proposalsTable,
  assignmentsTable,
  announcementInterestsTable,
  storedNotificationsTable,
} from '@workspace/db/schema';
import { eq, and, desc } from 'drizzle-orm';
import { randomUUID } from 'crypto';

@Injectable()
export class NotificationsService {
  async getCounts(userId: string, role: string) {
    let pendingProposals = 0;
    let pendingAssignments = 0;
    let pendingInterests = 0;

    if (role === 'transportadora') {
      const rows = await db.select({ id: proposalsTable.id })
        .from(proposalsTable)
        .where(and(eq(proposalsTable.userId, userId), eq(proposalsTable.status, 'accepted')));
      pendingProposals = rows.length;

      const interests = await db.select({ id: announcementInterestsTable.id })
        .from(announcementInterestsTable)
        .where(eq(announcementInterestsTable.status, 'pending'));
      pendingInterests = interests.length;
    }

    if (role === 'motorista') {
      const rows = await db.select({ id: assignmentsTable.id })
        .from(assignmentsTable)
        .where(and(eq(assignmentsTable.motoristId, userId), eq(assignmentsTable.status, 'pending')));
      pendingAssignments = rows.length;
    }

    const unreadStored = await db.select({ id: storedNotificationsTable.id })
      .from(storedNotificationsTable)
      .where(and(eq(storedNotificationsTable.userId, userId), eq(storedNotificationsTable.read, false)));

    return {
      pendingProposals,
      pendingAssignments,
      pendingInterests,
      unread: unreadStored.length,
    };
  }

  async getAll(userId: string) {
    return db.select()
      .from(storedNotificationsTable)
      .where(eq(storedNotificationsTable.userId, userId))
      .orderBy(desc(storedNotificationsTable.createdAt))
      .limit(50);
  }

  async markAsRead(id: string, userId: string) {
    const [updated] = await db.update(storedNotificationsTable)
      .set({ read: true })
      .where(and(eq(storedNotificationsTable.id, id), eq(storedNotificationsTable.userId, userId)))
      .returning();
    return updated;
  }

  async markAllAsRead(userId: string) {
    await db.update(storedNotificationsTable)
      .set({ read: true })
      .where(eq(storedNotificationsTable.userId, userId));
    return { success: true };
  }

  async create(userId: string, message: string, type?: string, link?: string) {
    const [notif] = await db.insert(storedNotificationsTable).values({
      id: randomUUID(),
      userId,
      message,
      read: false,
      type: type ?? null,
      link: link ?? null,
    }).returning();
    return notif;
  }

  async delete(id: string, userId: string) {
    await db.delete(storedNotificationsTable)
      .where(and(eq(storedNotificationsTable.id, id), eq(storedNotificationsTable.userId, userId)));
    return { success: true };
  }
}
