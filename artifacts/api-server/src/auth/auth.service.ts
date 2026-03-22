import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { supabase } from '../config/supabase.js';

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

    const { data: existing } = await supabase
      .from('users')
      .select('id')
      .eq('email', dto.email.toLowerCase().trim())
      .maybeSingle();

    if (existing) throw new ConflictException('Este e-mail já está cadastrado');

    const hash = await bcrypt.hash(dto.password, 10);

    const { data: user, error } = await supabase
      .from('users')
      .insert([{
        name: dto.name.trim(),
        email: dto.email.toLowerCase().trim(),
        password: hash,
        role: dto.role,
        ddd: dto.ddd ?? null,
        phone: dto.phone ?? null,
        company: dto.company ?? null,
        cnpj: dto.cnpj ?? null,
        segment: dto.segment ?? null,
        responsible_name: dto.responsibleName ?? null,
        address: dto.address ?? null,
        city: dto.city ?? null,
        state: dto.state ?? null,
        zip_code: dto.zipCode ?? null,
        cnh: dto.cnh ?? null,
        cnh_category: dto.cnhCategory ?? null,
        cnh_expiry: dto.cnhExpiry ?? null,
        antt: dto.antt ?? null,
        vehicle_type: dto.vehicleType ?? (dto.vehicleTypes ? dto.vehicleTypes[0] : null),
        vehicle_brand: dto.vehicleBrand ?? null,
        vehicle_model: dto.vehicleModel ?? null,
        vehicle_year: dto.vehicleYear ?? null,
        vehicle_plate: dto.vehiclePlate ?? null,
      }])
      .select()
      .single();

    if (error || !user) throw new BadRequestException(error?.message ?? 'Erro ao criar conta');

    const payload = { id: user.id, email: user.email, role: user.role, name: user.name };
    const token = this.jwtService.sign(payload);

    return { token, user: this.sanitize(user) };
  }

  async login(email: string, password: string) {
    if (!email || !password) throw new BadRequestException('E-mail e senha são obrigatórios');

    const { data: user } = await supabase
      .from('users')
      .select('*')
      .eq('email', email.toLowerCase().trim())
      .single();

    if (!user) throw new UnauthorizedException('Credenciais inválidas');

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) throw new UnauthorizedException('Credenciais inválidas');

    const payload = { id: user.id, email: user.email, role: user.role, name: user.name };
    const token = this.jwtService.sign(payload);

    return { token, user: this.sanitize(user) };
  }

  async getMe(userId: string) {
    const { data: user } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    if (!user) throw new UnauthorizedException('Usuário não encontrado');
    return this.sanitize(user);
  }

  private sanitize(u: any) {
    const { password, ...rest } = u;
    return {
      id: rest.id,
      name: rest.name,
      email: rest.email,
      role: rest.role,
      ddd: rest.ddd,
      phone: rest.phone,
      company: rest.company,
      cnpj: rest.cnpj,
      logoUrl: rest.logo_url,
      segment: rest.segment,
      responsibleName: rest.responsible_name,
      address: rest.address,
      city: rest.city,
      state: rest.state,
      zipCode: rest.zip_code,
      cnh: rest.cnh,
      cnhCategory: rest.cnh_category,
      cnhExpiry: rest.cnh_expiry,
      antt: rest.antt,
      vehicleType: rest.vehicle_type,
      vehicleBrand: rest.vehicle_brand,
      vehicleModel: rest.vehicle_model,
      vehicleYear: rest.vehicle_year,
      vehiclePlate: rest.vehicle_plate,
      profilePhotoUrl: rest.profile_photo_url,
      vehiclePhotoUrl: rest.vehicle_photo_url,
    };
  }
}
