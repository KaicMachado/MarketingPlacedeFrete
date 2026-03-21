import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { supabase } from '../supabase.js';

interface CreateCargoDto {
  title: string;
  origin: string;
  destination: string;
  value: number;
  weight: number;
  description?: string;
  imageUrl?: string;
}

@Injectable()
export class CargosService {
  async listCargos(status?: string) {
    let query = supabase
      .from('cargos')
      .select('*, profiles(name)')
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;
    if (error) throw new BadRequestException(error.message);

    return (data ?? []).map((c: any) => ({
      id: c.id,
      title: c.title,
      origin: c.origin,
      destination: c.destination,
      value: c.value,
      weight: c.weight,
      description: c.description,
      status: c.status,
      shipperId: c.shipper_id,
      shipperName: c.profiles?.name ?? 'Desconhecido',
      proposalCount: c.proposal_count,
      imageUrl: c.image_url ?? null,
      createdAt: c.created_at,
    }));
  }

  async getMyCargos(userId: string) {
    const { data, error } = await supabase
      .from('cargos')
      .select('*, profiles(name)')
      .eq('shipper_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw new BadRequestException(error.message);

    return (data ?? []).map((c: any) => ({
      id: c.id,
      title: c.title,
      origin: c.origin,
      destination: c.destination,
      value: c.value,
      weight: c.weight,
      description: c.description,
      status: c.status,
      shipperId: c.shipper_id,
      shipperName: c.profiles?.name ?? 'Desconhecido',
      proposalCount: c.proposal_count,
      imageUrl: c.image_url ?? null,
      createdAt: c.created_at,
    }));
  }

  async createCargo(dto: CreateCargoDto, userId: string) {
    if (!dto.title || !dto.origin || !dto.destination || dto.value == null || dto.weight == null) {
      throw new BadRequestException('Campos obrigatórios: title, origin, destination, value, weight');
    }

    const { data, error } = await supabase
      .from('cargos')
      .insert({
        title: dto.title,
        origin: dto.origin,
        destination: dto.destination,
        value: dto.value,
        weight: dto.weight,
        description: dto.description ?? null,
        image_url: dto.imageUrl ?? null,
        status: 'open',
        shipper_id: userId,
        proposal_count: 0,
      })
      .select('*, profiles(name)')
      .single();

    if (error) throw new BadRequestException(error.message);

    return {
      id: data.id,
      title: data.title,
      origin: data.origin,
      destination: data.destination,
      value: data.value,
      weight: data.weight,
      description: data.description,
      status: data.status,
      shipperId: data.shipper_id,
      shipperName: (data as any).profiles?.name ?? 'Desconhecido',
      proposalCount: data.proposal_count,
      imageUrl: data.image_url ?? null,
      createdAt: data.created_at,
    };
  }

  async getCargo(id: string) {
    const { data: cargo, error } = await supabase
      .from('cargos')
      .select('*, profiles(name)')
      .eq('id', id)
      .single();

    if (error || !cargo) throw new NotFoundException('Carga não encontrada');

    const { data: proposals } = await supabase
      .from('proposals')
      .select('*, profiles(name, role, company)')
      .eq('cargo_id', id)
      .order('created_at', { ascending: false });

    return {
      id: cargo.id,
      title: cargo.title,
      origin: cargo.origin,
      destination: cargo.destination,
      value: cargo.value,
      weight: cargo.weight,
      description: cargo.description,
      status: cargo.status,
      shipperId: cargo.shipper_id,
      shipperName: (cargo as any).profiles?.name ?? 'Desconhecido',
      proposalCount: cargo.proposal_count,
      imageUrl: cargo.image_url ?? null,
      createdAt: cargo.created_at,
      proposals: (proposals ?? []).map((p: any) => ({
        id: p.id,
        cargoId: p.cargo_id,
        userId: p.user_id,
        userName: p.profiles?.name ?? 'Desconhecido',
        userRole: p.profiles?.role ?? 'motorista',
        company: p.profiles?.company ?? null,
        value: p.value,
        message: p.message,
        status: p.status,
        createdAt: p.created_at,
      })),
    };
  }
}
