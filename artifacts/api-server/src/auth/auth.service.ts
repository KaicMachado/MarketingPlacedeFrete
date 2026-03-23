import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { db } from '@workspace/db';
import { usersTable } from '@workspace/db/schema';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';

interface RegisterDto {
  name: string;
  email: string;
  password: string;
  role: 'embarcador' | 'transportadora' | 'motorista';
  ddd?: string;
  phone?: string;
  company?: string;
  cnpj?: string;
  segment?: string;
  responsibleName?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  cnh?: string;
  cnhCategory?: string;
  cnhExpiry?: string;
  antt?: string;
  vehicleType?: string;
  vehicleBrand?: string;
  vehicleModel?: string;
  vehicleYear?: string;
  vehiclePlate?: string;
  vehicleTypes?: string[];
  operationStates?: string[];
  segments?: string[];
}

@Injectable()
export class AuthService {
  constructor(@Inject(JwtService) private jwtService: JwtService) {}

  async register(dto: RegisterDto) {
    if (!dto.name || !dto.email || !dto.password || !dto.role) {
      throw new BadRequestException('Campos obrigatórios: name, email, password, role');
    }

    const existing = await db.select({ id: usersTable.id }).from(usersTable)
      .where(eq(usersTable.email, dto.email.toLowerCase().trim()))
      .limit(1);

    if (existing.length > 0) throw new ConflictException('Este e-mail já está cadastrado');

    const hash = await bcrypt.hash(dto.password, 10);

    const [user] = await db.insert(usersTable).values({
      id: randomUUID(),
      name: dto.name.trim(),
      email: dto.email.toLowerCase().trim(),
      passwordHash: hash,
      role: dto.role,
      ddd: dto.ddd ?? null,
      phone: dto.phone ?? null,
      company: dto.company ?? null,
      cnpj: dto.cnpj ?? null,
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
      vehicleType: dto.vehicleType ?? (dto.vehicleTypes ? dto.vehicleTypes[0] : null),
      vehicleBrand: dto.vehicleBrand ?? null,
      vehicleModel: dto.vehicleModel ?? null,
      vehicleYear: dto.vehicleYear ?? null,
      vehiclePlate: dto.vehiclePlate ?? null,
    }).returning();

    const payload = { id: user.id, email: user.email, role: user.role, name: user.name };
    const token = this.jwtService.sign(payload);

    return { token, user: this.sanitize(user) };
  }

  async login(email: string, password: string) {
    if (!email || !password) throw new BadRequestException('E-mail e senha são obrigatórios');

    const [user] = await db.select().from(usersTable)
      .where(eq(usersTable.email, email.toLowerCase().trim()))
      .limit(1);

    if (!user) throw new UnauthorizedException('Credenciais inválidas');

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Credenciais inválidas');

    const payload = { id: user.id, email: user.email, role: user.role, name: user.name };
    const token = this.jwtService.sign(payload);

    return { token, user: this.sanitize(user) };
  }

  async getMe(userId: string) {
    const [user] = await db.select().from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!user) throw new UnauthorizedException('Usuário não encontrado');
    return this.sanitize(user);
  }

  async updateProfile(userId: string, dto: Partial<{
    name: string; ddd: string; phone: string; company: string; cnpj: string;
    segment: string; responsibleName: string; address: string; city: string;
    state: string; zipCode: string; cnh: string; cnhCategory: string; cnhExpiry: string;
    antt: string; vehicleType: string; vehicleBrand: string; vehicleModel: string;
    vehicleYear: string; vehiclePlate: string;
  }>) {
    const allowed: any = {};
    const fields = ['name','ddd','phone','company','cnpj','segment','responsibleName',
      'address','city','state','zipCode','cnh','cnhCategory','cnhExpiry','antt',
      'vehicleType','vehicleBrand','vehicleModel','vehicleYear','vehiclePlate'];
    for (const f of fields) {
      if (dto[f as keyof typeof dto] !== undefined) allowed[f] = dto[f as keyof typeof dto] ?? null;
    }
    if (Object.keys(allowed).length === 0) throw new BadRequestException('Nenhum campo para atualizar');
    await db.update(usersTable).set(allowed).where(eq(usersTable.id, userId));
    return this.getMe(userId);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    if (!currentPassword || !newPassword) throw new BadRequestException('Senha atual e nova senha são obrigatórias');
    if (newPassword.length < 6) throw new BadRequestException('Nova senha deve ter no mínimo 6 caracteres');
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) throw new UnauthorizedException('Usuário não encontrado');
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Senha atual incorreta');
    const hash = await bcrypt.hash(newPassword, 10);
    await db.update(usersTable).set({ passwordHash: hash }).where(eq(usersTable.id, userId));
    return { success: true };
  }

  private sanitize(u: any) {
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      ddd: u.ddd,
      phone: u.phone,
      company: u.company,
      cnpj: u.cnpj,
      logoUrl: u.logoUrl,
      segment: u.segment,
      responsibleName: u.responsibleName,
      address: u.address,
      city: u.city,
      state: u.state,
      zipCode: u.zipCode,
      cnh: u.cnh,
      cnhCategory: u.cnhCategory,
      cnhExpiry: u.cnhExpiry,
      antt: u.antt,
      vehicleType: u.vehicleType,
      vehicleBrand: u.vehicleBrand,
      vehicleModel: u.vehicleModel,
      vehicleYear: u.vehicleYear,
      vehiclePlate: u.vehiclePlate,
      profilePhotoUrl: u.profilePhotoUrl,
      vehiclePhotoUrl: u.vehiclePhotoUrl,
    };
  }
}
