import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { db } from '@workspace/db';
import { ratingsTable, cargosTable, proposalsTable, assignmentsTable, usersTable } from '@workspace/db/schema';
import { eq, and, avg, count } from 'drizzle-orm';
import { randomUUID } from 'crypto';

interface CreateRatingDto {
  cargoId: string;
  toUserId: string;
  score: number;
  comment?: string;
}

@Injectable()
export class RatingsService {
  async createRating(dto: CreateRatingDto, fromUserId: string, fromRole: string) {
    if (dto.score < 1 || dto.score > 5) {
      throw new BadRequestException('Nota deve ser entre 1 e 5');
    }

    const [cargo] = await db.select().from(cargosTable)
      .where(eq(cargosTable.id, dto.cargoId)).limit(1);
    if (!cargo) throw new NotFoundException('Carga não encontrada');
    if (cargo.status !== 'delivered') {
      throw new BadRequestException('Só é possível avaliar fretes finalizados');
    }

    const existing = await db.select().from(ratingsTable)
      .where(and(
        eq(ratingsTable.cargoId, dto.cargoId),
        eq(ratingsTable.fromUserId, fromUserId)
      )).limit(1);
    if (existing.length > 0) {
      throw new BadRequestException('Você já avaliou este frete');
    }

    const [rating] = await db.insert(ratingsTable).values({
      id: randomUUID(),
      cargoId: dto.cargoId,
      fromUserId,
      toUserId: dto.toUserId,
      fromRole,
      score: dto.score,
      comment: dto.comment ?? null,
    }).returning();

    return rating;
  }

  async getUserRatings(userId: string) {
    const rows = await db
      .select({
        id: ratingsTable.id,
        cargoId: ratingsTable.cargoId,
        fromRole: ratingsTable.fromRole,
        score: ratingsTable.score,
        comment: ratingsTable.comment,
        createdAt: ratingsTable.createdAt,
        fromUserName: usersTable.name,
      })
      .from(ratingsTable)
      .leftJoin(usersTable, eq(ratingsTable.fromUserId, usersTable.id))
      .where(eq(ratingsTable.toUserId, userId))
      .orderBy(ratingsTable.createdAt);

    return rows;
  }

  async getUserRatingStats(userId: string) {
    const rows = await db
      .select({ score: ratingsTable.score })
      .from(ratingsTable)
      .where(eq(ratingsTable.toUserId, userId));

    if (rows.length === 0) return { average: null, count: 0 };

    const total = rows.reduce((acc, r) => acc + r.score, 0);
    return {
      average: Math.round((total / rows.length) * 10) / 10,
      count: rows.length,
    };
  }

  async getCargoRatings(cargoId: string) {
    return db.select().from(ratingsTable)
      .where(eq(ratingsTable.cargoId, cargoId));
  }

  async hasRated(cargoId: string, fromUserId: string) {
    const rows = await db.select({ id: ratingsTable.id })
      .from(ratingsTable)
      .where(and(
        eq(ratingsTable.cargoId, cargoId),
        eq(ratingsTable.fromUserId, fromUserId)
      )).limit(1);
    return rows.length > 0;
  }
}
