import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { db } from '@workspace/db';
import { favoritesTable, cargosTable } from '@workspace/db/schema';
import { eq, and, desc } from 'drizzle-orm';

@Injectable()
export class FavoritesService {
  async addFavorite(userId: string, cargoId: string) {
    const [cargo] = await db.select({ id: cargosTable.id })
      .from(cargosTable).where(eq(cargosTable.id, cargoId)).limit(1);
    if (!cargo) throw new NotFoundException('Carga não encontrada');

    const existing = await db.select().from(favoritesTable)
      .where(and(eq(favoritesTable.userId, userId), eq(favoritesTable.cargoId, cargoId))).limit(1);
    if (existing.length > 0) throw new ConflictException('Carga já está nos favoritos');

    await db.insert(favoritesTable).values({ userId, cargoId });
    return { favorited: true, cargoId };
  }

  async removeFavorite(userId: string, cargoId: string) {
    await db.delete(favoritesTable)
      .where(and(eq(favoritesTable.userId, userId), eq(favoritesTable.cargoId, cargoId)));
    return { favorited: false, cargoId };
  }

  async toggleFavorite(userId: string, cargoId: string) {
    const existing = await db.select().from(favoritesTable)
      .where(and(eq(favoritesTable.userId, userId), eq(favoritesTable.cargoId, cargoId))).limit(1);

    if (existing.length > 0) {
      return this.removeFavorite(userId, cargoId);
    } else {
      return this.addFavorite(userId, cargoId);
    }
  }

  async getMyFavorites(userId: string) {
    const rows = await db
      .select({ cargo: cargosTable, createdAt: favoritesTable.createdAt })
      .from(favoritesTable)
      .innerJoin(cargosTable, eq(favoritesTable.cargoId, cargosTable.id))
      .where(eq(favoritesTable.userId, userId))
      .orderBy(desc(favoritesTable.createdAt));

    return rows.map(r => ({ ...r.cargo, favoritedAt: r.createdAt }));
  }

  async isFavorite(userId: string, cargoId: string) {
    const rows = await db.select({ cargoId: favoritesTable.cargoId })
      .from(favoritesTable)
      .where(and(eq(favoritesTable.userId, userId), eq(favoritesTable.cargoId, cargoId))).limit(1);
    return { favorited: rows.length > 0 };
  }

  async getUserFavoriteIds(userId: string): Promise<string[]> {
    const rows = await db.select({ cargoId: favoritesTable.cargoId })
      .from(favoritesTable)
      .where(eq(favoritesTable.userId, userId));
    return rows.map(r => r.cargoId);
  }
}
