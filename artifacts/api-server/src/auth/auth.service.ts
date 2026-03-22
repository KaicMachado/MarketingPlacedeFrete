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

  // Contato
  ddd?: string;
  phone?: string;

  // Empresa (embarcador + transportadora)
  company?: string;
  cnpj?: string;
  logoUrl?: string;
  segment?: string;
  responsibleName?: string;

  // Endereço (todos)
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;

  // Motorista - Documentos
  cnh?: string;
  cnhCategory?: string;
  cnhExpiry?: string;
  antt?: string;

  // Motorista - Veículo
  vehicleType?: string;
  vehicleBrand?: string;
  vehicleModel?: string;
  vehicleYear?: string;
  vehiclePlate?: string;

  // Fotos
  profilePhotoUrl?: string;
  vehiclePhotoUrl?: string;
}

interface LoginDto {
  email: string;
  password: string;
}

function buildUserResponse(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    ddd: user.ddd ?? null,
    phone: user.phone ?? null,
    company: user.company ?? null,
    cnpj: user.cnpj ?? null,
    logoUrl: user.logoUrl ?? null,
    segment: user.segment ?? null,
    responsibleName: user.responsibleName ?? null,
    address: user.address ?? null,
    city: user.city ?? null,
    state: user.state ?? null,
    zipCode: user.zipCode ?? null,
    cnh: user.cnh ?? null,
    cnhCategory: user.cnhCategory ?? null,
    cnhExpiry: user.cnhExpiry ?? null,
    antt: user.antt ?? null,
    vehicleType: user.vehicleType ?? null,
    vehicleBrand: user.vehicleBrand ?? null,
    vehicleModel: user.vehicleModel ?? null,
    vehicleYear: user.vehicleYear ?? null,
    vehiclePlate: user.vehiclePlate ?? null,
    profilePhotoUrl: user.profilePhotoUrl ?? null,
    vehiclePhotoUrl: user.vehiclePhotoUrl ?? null,
  };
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
      ddd: dto.ddd ?? null,
      phone: dto.phone ?? null,
      company: dto.company ?? null,
      cnpj: dto.cnpj ?? null,
      logoUrl: dto.logoUrl ?? null,
      segment: dto.segment ?? null,
      responsibleName: dto.responsibleName ?? null,
      address: dto.address ?? null,
      city: dto.city ?? null,
      state: dto.state ?? null,
      zipCode: dto.zipCode ?? null,
      cnh: dto.cnh ?? null,
      cnhCategory: dto.cnhCategory ?? null,
      cnhExpiry: dto.cnhExpiry ?? null,
      antt: dto.antt ?? null,
      vehicleType: dto.vehicleType ?? null,
      vehicleBrand: dto.vehicleBrand ?? null,
      vehicleModel: dto.vehicleModel ?? null,
      vehicleYear: dto.vehicleYear ?? null,
      vehiclePlate: dto.vehiclePlate ?? null,
      profilePhotoUrl: dto.profilePhotoUrl ?? null,
      vehiclePhotoUrl: dto.vehiclePhotoUrl ?? null,
    }).returning();

    const token = this.jwtService.sign({ id: user.id, email: user.email, role: user.role, name: user.name });
    return { token, user: buildUserResponse(user) };
  }

  async login(dto: LoginDto) {
    if (!dto.email || !dto.password) {
      throw new BadRequestException('E-mail e senha são obrigatórios');
    }

    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, dto.email)).limit(1);
    if (!user) throw new UnauthorizedException('E-mail ou senha inválidos');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('E-mail ou senha inválidos');

    const token = this.jwtService.sign({ id: user.id, email: user.email, role: user.role, name: user.name });
    return { token, user: buildUserResponse(user) };
  }

  async getMe(userId: string) {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) throw new UnauthorizedException('Usuário não encontrado');
    return buildUserResponse(user);
  }
}
