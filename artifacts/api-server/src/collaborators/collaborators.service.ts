import { Injectable, BadRequestException, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { db } from '@workspace/db';
import { collaboratorsTable } from '@workspace/db/schema';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'crypto';

const ACCESS_LEVELS = ['admin', 'operacional', 'visualizacao'];

@Injectable()
export class CollaboratorsService {

  async listCollaborators(ownerId: string) {
    const rows = await db.select({
      id: collaboratorsTable.id,
      name: collaboratorsTable.name,
      email: collaboratorsTable.email,
      accessLevel: collaboratorsTable.accessLevel,
      isActive: collaboratorsTable.isActive,
      createdAt: collaboratorsTable.createdAt,
    }).from(collaboratorsTable).where(eq(collaboratorsTable.ownerId, ownerId));
    return rows;
  }

  async createCollaborator(ownerId: string, dto: { name: string; email: string; password: string; accessLevel: string }) {
    if (!dto.name || !dto.email || !dto.password) throw new BadRequestException('Nome, e-mail e senha são obrigatórios');
    if (!ACCESS_LEVELS.includes(dto.accessLevel)) throw new BadRequestException('Nível de acesso inválido');

    const existing = await db.select({ id: collaboratorsTable.id })
      .from(collaboratorsTable).where(eq(collaboratorsTable.email, dto.email.toLowerCase().trim())).limit(1);
    if (existing.length > 0) throw new ConflictException('Este e-mail já está em uso');

    const hash = await bcrypt.hash(dto.password, 10);
    const [row] = await db.insert(collaboratorsTable).values({
      id: randomUUID(),
      ownerId,
      name: dto.name.trim(),
      email: dto.email.toLowerCase().trim(),
      passwordHash: hash,
      accessLevel: dto.accessLevel,
      isActive: 1,
    }).returning();

    const { passwordHash: _, ...safe } = row;
    return safe;
  }

  async updateAccessLevel(ownerId: string, collaboratorId: string, accessLevel: string) {
    if (!ACCESS_LEVELS.includes(accessLevel)) throw new BadRequestException('Nível de acesso inválido');
    const [row] = await db.select().from(collaboratorsTable)
      .where(and(eq(collaboratorsTable.id, collaboratorId), eq(collaboratorsTable.ownerId, ownerId))).limit(1);
    if (!row) throw new NotFoundException('Colaborador não encontrado');

    await db.update(collaboratorsTable).set({ accessLevel }).where(eq(collaboratorsTable.id, collaboratorId));
    return { success: true };
  }

  async toggleActive(ownerId: string, collaboratorId: string) {
    const [row] = await db.select().from(collaboratorsTable)
      .where(and(eq(collaboratorsTable.id, collaboratorId), eq(collaboratorsTable.ownerId, ownerId))).limit(1);
    if (!row) throw new NotFoundException('Colaborador não encontrado');

    const newState = row.isActive === 1 ? 0 : 1;
    await db.update(collaboratorsTable).set({ isActive: newState }).where(eq(collaboratorsTable.id, collaboratorId));
    return { isActive: newState === 1 };
  }

  async deleteCollaborator(ownerId: string, collaboratorId: string) {
    const [row] = await db.select({ id: collaboratorsTable.id }).from(collaboratorsTable)
      .where(and(eq(collaboratorsTable.id, collaboratorId), eq(collaboratorsTable.ownerId, ownerId))).limit(1);
    if (!row) throw new NotFoundException('Colaborador não encontrado');
    await db.delete(collaboratorsTable).where(eq(collaboratorsTable.id, collaboratorId));
    return { success: true };
  }

  async resetPassword(ownerId: string, collaboratorId: string, newPassword: string) {
    if (!newPassword || newPassword.length < 6) throw new BadRequestException('Senha deve ter no mínimo 6 caracteres');
    const [row] = await db.select().from(collaboratorsTable)
      .where(and(eq(collaboratorsTable.id, collaboratorId), eq(collaboratorsTable.ownerId, ownerId))).limit(1);
    if (!row) throw new NotFoundException('Colaborador não encontrado');
    const hash = await bcrypt.hash(newPassword, 10);
    await db.update(collaboratorsTable).set({ passwordHash: hash }).where(eq(collaboratorsTable.id, collaboratorId));
    return { success: true };
  }
}
