import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { supabase } from '../config/supabase.js';

interface CreateCargoDto {
  title: string;
  description?: string;
  origin: string;
  destination: string;
  weight: number;
  value: number;
}

@Injectable()
export class CargosService {
  async create(userId: string, dto: CreateCargoDto) {
    if (!dto.title || !dto.origin || !dto.destination || dto.weight == null || dto.value == null) {
      throw new BadRequestException('Campos obrigatórios: title, origin, destination, weight, value');
    }

    const { data: user } = await supabase
      .from('users')
      .select('name')
      .eq('id', userId)
      .single();

    const { data: cargo, error } = await supabase
      .from('cargos')
      .insert([{
        shipper_id: userId,
        shipper_name: user?.name ?? null,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? null,
        origin: dto.origin.trim(),
        destination: dto.destination.trim(),
        weight: Number(dto.weight),
        value: Number(dto.value),
        status: 'open',
        proposal_count: 0,
      }])
      .select()
      .single();

    if (error || !cargo) throw new BadRequestException(error?.message ?? 'Erro ao criar carga');

    return this.format(cargo);
  }

  async findAll(status?: string) {
    let query = supabase.from('cargos').select('*').order('created_at', { ascending: false });
    if (status) query = query.eq('status', status);

    const { data } = await query;
    return (data ?? []).map(this.format);
  }

  async findMy(userId: string) {
    const { data } = await supabase
      .from('cargos')
      .select('*')
      .eq('shipper_id', userId)
      .order('created_at', { ascending: false });

    return (data ?? []).map(this.format);
  }

  async findOne(id: string) {
    const { data: cargo } = await supabase
      .from('cargos')
      .select('*')
      .eq('id', id)
      .single();

    if (!cargo) throw new NotFoundException('Carga não encontrada');

    // Buscar propostas com dados do usuário
    const { data: proposals } = await supabase
      .from('proposals')
      .select('*, users:user_id(name, role, company)')
      .eq('cargo_id', id)
      .order('created_at', { ascending: false });

    return {
      ...this.format(cargo),
      proposals: (proposals ?? []).map((p: any) => ({
        id: p.id,
        cargoId: p.cargo_id,
        userId: p.user_id,
        userName: p.users?.name ?? 'Desconhecido',
        userRole: p.users?.role ?? 'transportadora',
        company: p.users?.company ?? null,
        value: Number(p.value),
        message: p.message ?? null,
        status: p.status,
        createdAt: p.created_at,
      })),
    };
  }

  private format(cargo: any) {
    return {
      id: cargo.id,
      shipperId: cargo.shipper_id,
      shipperName: cargo.shipper_name ?? null,
      title: cargo.title,
      description: cargo.description ?? null,
      origin: cargo.origin,
      destination: cargo.destination,
      weight: Number(cargo.weight),
      value: Number(cargo.value),
      status: cargo.status,
      proposalCount: cargo.proposal_count ?? 0,
      createdAt: cargo.created_at,
    };
  }
}
