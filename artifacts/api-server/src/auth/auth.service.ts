import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  NotFoundException,
  Inject,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { db, usersTable } from '@workspace/db';
import { eq } from 'drizzle-orm';

interface RegisterDto {
  name: string;
  email: string;
  password: string;
  role: 'embarcador' | 'transportadora' | 'motorista';
  company?: string;
  phone?: string;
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
      throw new Error('Campos obrigatórios: name, email, password, role');
    }

    const existing = await db.select().from(usersTable).where(eq(usersTable.email, dto.email));
    if (existing.length > 0) {
      throw new ConflictException('E-mail já cadastrado');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const id = randomUUID();

    const [user] = await db
      .insert(usersTable)
      .values({
        id,
        name: dto.name,
        email: dto.email,
        passwordHash,
        role: dto.role,
        company: dto.company ?? null,
        phone: dto.phone ?? null,
      })
      .returning();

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
        company: user.company,
        phone: user.phone,
        createdAt: user.createdAt,
      },
    };
  }

  async login(dto: LoginDto) {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, dto.email));
    if (!user) {
      throw new UnauthorizedException('E-mail ou senha incorretos');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('E-mail ou senha incorretos');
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
        company: user.company,
        phone: user.phone,
        createdAt: user.createdAt,
      },
    };
  }

  async getMe(userId: string) {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
    if (!user) throw new NotFoundException('Usuário não encontrado');
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      company: user.company,
      phone: user.phone,
      createdAt: user.createdAt,
    };
  }
}
