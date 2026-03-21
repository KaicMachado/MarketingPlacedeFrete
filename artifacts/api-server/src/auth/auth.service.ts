import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { supabase } from '../supabase.js';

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
  async register(dto: RegisterDto) {
    if (!dto.name || !dto.email || !dto.password || !dto.role) {
      throw new BadRequestException('Campos obrigatórios: name, email, password, role');
    }
    if (!['embarcador', 'transportadora', 'motorista'].includes(dto.role)) {
      throw new BadRequestException('Role inválido. Use: embarcador, transportadora, motorista');
    }

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: dto.email,
      password: dto.password,
      email_confirm: true,
    });

    if (authError) {
      if (authError.message.toLowerCase().includes('already')) {
        throw new ConflictException('E-mail já cadastrado');
      }
      throw new BadRequestException(authError.message);
    }

    const { error: profileError } = await supabase.from('profiles').insert({
      id: authData.user.id,
      name: dto.name,
      role: dto.role,
      company: dto.company ?? null,
    });

    if (profileError) {
      await supabase.auth.admin.deleteUser(authData.user.id);
      throw new BadRequestException(profileError.message);
    }

    const { data: session, error: signInError } = await supabase.auth.signInWithPassword({
      email: dto.email,
      password: dto.password,
    });

    if (signInError || !session.session) {
      throw new BadRequestException('Usuário criado mas falha ao gerar token');
    }

    return {
      token: session.session.access_token,
      user: {
        id: authData.user.id,
        name: dto.name,
        email: dto.email,
        role: dto.role,
        company: dto.company ?? null,
      },
    };
  }

  async login(dto: LoginDto) {
    if (!dto.email || !dto.password) {
      throw new BadRequestException('E-mail e senha são obrigatórios');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: dto.email,
      password: dto.password,
    });

    if (error || !data.session) {
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('name, role, company')
      .eq('id', data.user.id)
      .single();

    return {
      token: data.session.access_token,
      user: {
        id: data.user.id,
        name: profile?.name ?? '',
        email: data.user.email,
        role: profile?.role ?? 'motorista',
        company: profile?.company ?? null,
      },
    };
  }

  async getMe(userId: string) {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('id, name, role, company')
      .eq('id', userId)
      .single();

    if (error || !profile) throw new UnauthorizedException('Usuário não encontrado');
    return profile;
  }
}
