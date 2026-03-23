import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { db } from '@workspace/db';
import { ratingsTable, cargosTable, proposalsTable, assignmentsTable, usersTable } from '@workspace/db/schema';
import { eq, and, avg, count } from 'drizzle-orm';
import { randomUUID } from 'crypto';

// ─── Trust Score ─────────────────────────────────────────────────────────────

function docScore(user: Record<string, any>): { earned: number; max: number; fields: { label: string; ok: boolean }[] } {
  const role = user.role as string;

  const checks: { label: string; ok: boolean; pts: number }[] = [
    { label: 'Telefone',     ok: !!user.phone,    pts: role === 'motorista' ? 4 : 7 },
    { label: 'Cidade',       ok: !!user.city,     pts: role === 'motorista' ? 3 : role === 'transportadora' ? 5 : 7 },
    { label: 'Estado',       ok: !!user.state,    pts: role === 'motorista' ? 2 : role === 'transportadora' ? 4 : 6 },
    ...(role === 'motorista' ? [
      { label: 'Categoria CNH',   ok: !!user.cnhCategory,  pts: 4 },
      { label: 'ANTT',            ok: !!user.antt,         pts: 4 },
      { label: 'Tipo de veículo', ok: !!user.vehicleType,  pts: 2 },
      { label: 'Placa',           ok: !!user.vehiclePlate, pts: 1 },
    ] : []),
    ...(role === 'transportadora' ? [
      { label: 'Empresa', ok: !!user.company, pts: 4 },
    ] : []),
  ];

  const earned = checks.reduce((acc, c) => acc + (c.ok ? c.pts : 0), 0);
  const max    = checks.reduce((acc, c) => acc + c.pts, 0);

  return { earned, max, fields: checks.map(c => ({ label: c.label, ok: c.ok })) };
}

function tier(score: number): { label: string; color: string; emoji: string } {
  if (score >= 91) return { label: 'Elite',           color: 'violet', emoji: '⭐' };
  if (score >= 76) return { label: 'Verificado',      color: 'green',  emoji: '✅' };
  if (score >= 61) return { label: 'Confiável',       color: 'blue',   emoji: '🔵' };
  if (score >= 41) return { label: 'Em progresso',    color: 'yellow', emoji: '🟡' };
  if (score >= 21) return { label: 'Iniciante',       color: 'orange', emoji: '🟠' };
  return              { label: 'Novo',             color: 'gray',   emoji: '⚪' };
}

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

  async getTrustScore(userId: string) {
    // 1. Dados do usuário (documentação)
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) throw new NotFoundException('Usuário não encontrado');

    // 2. Avaliações → até 40 pts
    const ratingRows = await db.select({ score: ratingsTable.score })
      .from(ratingsTable).where(eq(ratingsTable.toUserId, userId));

    const ratingCount  = ratingRows.length;
    const ratingAvg    = ratingCount > 0
      ? ratingRows.reduce((acc, r) => acc + r.score, 0) / ratingCount
      : 0;
    const ratingPts    = Math.round((ratingAvg / 5) * 40);

    // 3. Fretes concluídos → até 40 pts (2 pts por frete, max 20 fretes)
    let completedFreights = 0;
    if (user.role === 'embarcador') {
      const rows = await db.select({ id: cargosTable.id }).from(cargosTable)
        .where(and(eq(cargosTable.shipperId, userId), eq(cargosTable.status, 'delivered')));
      completedFreights = rows.length;
    } else if (user.role === 'transportadora') {
      const rows = await db
        .select({ id: proposalsTable.id })
        .from(proposalsTable)
        .leftJoin(cargosTable, eq(proposalsTable.cargoId, cargosTable.id))
        .where(and(eq(proposalsTable.userId, userId), eq(proposalsTable.status, 'accepted'), eq(cargosTable.status, 'delivered')));
      completedFreights = rows.length;
    } else if (user.role === 'motorista') {
      const rows = await db
        .select({ id: assignmentsTable.id })
        .from(assignmentsTable)
        .leftJoin(cargosTable, eq(assignmentsTable.cargoId, cargosTable.id))
        .where(and(eq(assignmentsTable.motoristaId, userId), eq(assignmentsTable.status, 'accepted'), eq(cargosTable.status, 'delivered')));
      completedFreights = rows.length;
    }
    const freightPts = Math.min(completedFreights, 20) * 2;

    // 4. Documentação → até 20 pts
    const doc = docScore(user as Record<string, any>);
    const docPts = Math.round((doc.earned / doc.max) * 20);

    // Score final
    const score = Math.min(ratingPts + freightPts + docPts, 100);
    const t = tier(score);

    return {
      userId,
      score,
      tier: t.label,
      tierColor: t.color,
      tierEmoji: t.emoji,
      breakdown: {
        ratings:   { points: ratingPts,  max: 40, avgRating: Math.round(ratingAvg * 10) / 10, ratingCount },
        freights:  { points: freightPts, max: 40, completedFreights },
        docs:      { points: docPts,     max: 20, earned: doc.earned, maxRaw: doc.max, fields: doc.fields },
      },
    };
  }
}
