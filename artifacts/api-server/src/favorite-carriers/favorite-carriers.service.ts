import { Injectable, ForbiddenException } from '@nestjs/common';
import { db } from '@workspace/db';
import { favoriteCarriersTable, cargosTable, proposalsTable, ratingsTable, usersTable } from '@workspace/db/schema';
import { eq, and, desc } from 'drizzle-orm';

@Injectable()
export class FavoriteCarriersService {

  async getCompletedCarriers(embarcadorId: string) {
    const rows = await db
      .select({
        transportadoraId: proposalsTable.userId,
        cargoId: cargosTable.id,
        cargoTitle: cargosTable.title,
        deliveredAt: cargosTable.createdAt,
        proposalValue: proposalsTable.value,
      })
      .from(proposalsTable)
      .innerJoin(cargosTable, and(
        eq(proposalsTable.cargoId, cargosTable.id),
        eq(cargosTable.shipperId, embarcadorId),
        eq(cargosTable.status, 'delivered'),
        eq(proposalsTable.status, 'accepted'),
      ))
      .orderBy(desc(cargosTable.createdAt));

    if (rows.length === 0) return [];

    const transportadoraIds = [...new Set(rows.map(r => r.transportadoraId))];

    const [users, favorites, ratingRows] = await Promise.all([
      db.select({
        id: usersTable.id,
        name: usersTable.name,
        company: usersTable.company,
        city: usersTable.city,
        state: usersTable.state,
        phone: usersTable.phone,
        avatarUrl: usersTable.avatarUrl,
      }).from(usersTable).where(eq(usersTable.role, 'transportadora')),

      db.select({ transportadoraId: favoriteCarriersTable.transportadoraId })
        .from(favoriteCarriersTable)
        .where(eq(favoriteCarriersTable.embarcadorId, embarcadorId)),

      db.select({ toUserId: ratingsTable.toUserId, score: ratingsTable.score })
        .from(ratingsTable)
        .where(eq(ratingsTable.fromUserId, embarcadorId)),
    ]);

    const favSet = new Set(favorites.map(f => f.transportadoraId));

    const userMap = new Map(users.map(u => [u.id, u]));

    const ratingMap = new Map<string, { sum: number; count: number }>();
    for (const r of ratingRows) {
      const cur = ratingMap.get(r.toUserId) ?? { sum: 0, count: 0 };
      cur.sum += r.score; cur.count++;
      ratingMap.set(r.toUserId, cur);
    }

    const grouped = new Map<string, { freights: typeof rows; user: typeof users[0] | undefined }>();
    for (const row of rows) {
      if (!transportadoraIds.includes(row.transportadoraId)) continue;
      const existing = grouped.get(row.transportadoraId);
      if (existing) {
        existing.freights.push(row);
      } else {
        grouped.set(row.transportadoraId, { freights: [row], user: userMap.get(row.transportadoraId) });
      }
    }

    return Array.from(grouped.entries()).map(([transportadoraId, data]) => {
      const rat = ratingMap.get(transportadoraId);
      return {
        transportadoraId,
        name: data.user?.name ?? 'Transportadora',
        company: data.user?.company ?? null,
        city: data.user?.city ?? null,
        state: data.user?.state ?? null,
        phone: data.user?.phone ?? null,
        avatarUrl: data.user?.avatarUrl ?? null,
        isFavorited: favSet.has(transportadoraId),
        completedFreights: data.freights.length,
        lastCargoTitle: data.freights[0]?.cargoTitle ?? null,
        myRating: rat ? Math.round((rat.sum / rat.count) * 10) / 10 : null,
        myRatingCount: rat?.count ?? 0,
      };
    });
  }

  async toggleFavorite(embarcadorId: string, transportadoraId: string, userRole: string) {
    if (userRole !== 'embarcador') throw new ForbiddenException('Apenas embarcadores podem favoritar transportadoras');

    const [existing] = await db.select()
      .from(favoriteCarriersTable)
      .where(and(
        eq(favoriteCarriersTable.embarcadorId, embarcadorId),
        eq(favoriteCarriersTable.transportadoraId, transportadoraId),
      )).limit(1);

    if (existing) {
      await db.delete(favoriteCarriersTable)
        .where(and(
          eq(favoriteCarriersTable.embarcadorId, embarcadorId),
          eq(favoriteCarriersTable.transportadoraId, transportadoraId),
        ));
      return { favorited: false };
    } else {
      await db.insert(favoriteCarriersTable).values({ embarcadorId, transportadoraId });
      return { favorited: true };
    }
  }

  async getFavoritedOnly(embarcadorId: string) {
    const rows = await db.select({ transportadoraId: favoriteCarriersTable.transportadoraId })
      .from(favoriteCarriersTable)
      .where(eq(favoriteCarriersTable.embarcadorId, embarcadorId));

    if (rows.length === 0) return [];

    const ids = rows.map(r => r.transportadoraId);
    const all = await this.getCompletedCarriers(embarcadorId);
    return all.filter(c => ids.includes(c.transportadoraId));
  }
}
