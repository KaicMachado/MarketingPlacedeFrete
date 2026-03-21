import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Inject } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { db } from '@workspace/db';
import { usersTable } from '@workspace/db/schema';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';

interface RegisterDto {
  name: string;
  email: string;
  password: string;
  role: string;
  company?: string;
}

interface LoginDto {
  email: string;
  password: string;
}

@Injectable()
export class AuthService {
  constructor(@Inject(JwtService) private jwtService: JwtService) {}

  async register(dto: RegisterDto) {
    if (!dto.name || !dto.email || !dto.password || !dto.role) {
      throw new BadRequestException('Campos obrigatórios: name, email, password, role');
    }
    if (!['embarcador', 'transportadora', 'motorista'].includes(dto.role)) {
      throw new BadRequestException('Role inválido. Use: embarcador, transportadora, motorista');
    }

    const existing = await db.select().from(usersTable).where(eq(usersTable.email, dto.email)).limit(1);
    if (existing.length > 0) {
      throw new ConflictException('E-mail já cadastrado');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const id = randomUUID();

    const [user] = await db.insert(usersTable).values({
      id,
      name: dto.name,
      email: dto.email,
      passwordHash,
      role: dto.role as any,
      company: dto.company ?? null,
    }).returning();

    const token = this.jwtService.sign({
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        company: user.company ?? null,
      },
    };
  }

  async login(dto: LoginDto) {
    if (!dto.email || !dto.password) {
      throw new BadRequestException('E-mail e senha são obrigatórios');
    }

    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, dto.email)).limit(1);
    if (!user) {
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }

    const token = this.jwtService.sign({
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        company: user.company ?? null,
      },
    };
  }

  async getMe(userId: string) {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) throw new UnauthorizedException('Usuário não encontrado');
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      company: user.company ?? null,
    };
  }
}
