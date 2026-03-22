import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { supabase } from '../config/supabase.js';

interface CreateAssignmentDto {
  cargoId: string;
  proposalId: string;
  motoristaId: string;
  value?: number;
  message?: string;
}

@Injectable()
export class AssignmentsService {
  async create(dto: CreateAssignmentDto, transportadoraId: string) {
    // Verificar que o caller é transportadora
    const { data: caller } = await supabase
      .from('users')
      .select('role')
      .eq('id', transportadoraId)
      .single();

    if (!caller || caller.role !== 'transportadora') {
      throw new ForbiddenException('Apenas transportadoras podem atribuir motoristas');
    }

    // Verificar motorista
    const { data: motorista } = await supabase
      .from('users')
      .select('role')
      .eq('id', dto.motoristaId)
      .single();

    if (!motorista || motorista.role !== 'motorista') {
      throw new BadRequestException('Usuário selecionado não é um motorista');
    }

    const { data: assignment, error } = await supabase
      .from('assignments')
      .insert([{
        cargo_id: dto.cargoId,
        proposal_id: dto.proposalId,
        transportadora_id: transportadoraId,
        motorista_id: dto.motoristaId,
        value: dto.value ? Number(dto.value) : null,
        message: dto.message ?? null,
        status: 'pending',
      }])
      .select()
      .single();

    if (error || !assignment) throw new BadRequestException(error?.message ?? 'Erro ao criar atribuição');

    return this.formatOne(assignment);
  }

  async getMyAssignments(userId: string) {
    const { data: user } = await supabase
      .from('users')
      .select('role')
      .eq('id', userId)
      .single();

    if (!user) throw new ForbiddenException('Usuário não encontrado');

    let query = supabase
      .from('assignments')
      .select(`
        *,
        cargos:cargo_id(title, origin, destination),
        transportadora:transportadora_id(name),
        motorista:motorista_id(name)
      `)
      .order('created_at', { ascending: false });

    if (user.role === 'motorista') {
      query = query.eq('motorista_id', userId);
    } else if (user.role === 'transportadora') {
      query = query.eq('transportadora_id', userId);
    } else {
      return [];
    }

    const { data } = await query;

    return (data ?? []).map((a: any) => ({
      id: a.id,
      cargoId: a.cargo_id,
      proposalId: a.proposal_id,
      transportadoraId: a.transportadora_id,
      motoristaId: a.motorista_id,
      transportadoraName: (a.transportadora as any)?.name ?? 'Desconhecido',
      motoristaName: (a.motorista as any)?.name ?? 'Desconhecido',
      cargoTitle: a.cargos?.title ?? 'Carga removida',
      cargoOrigin: a.cargos?.origin ?? '',
      cargoDestination: a.cargos?.destination ?? '',
      value: a.value ? Number(a.value) : null,
      message: a.message ?? null,
      status: a.status,
      createdAt: a.created_at,
    }));
  }

  async getMotoristas() {
    const { data } = await supabase
      .from('users')
      .select('id, name, city, state, vehicle_type, cnh_category, antt')
      .eq('role', 'motorista')
      .order('name');

    return (data ?? []).map((u: any) => ({
      id: u.id,
      name: u.name,
      city: u.city,
      state: u.state,
      vehicleType: u.vehicle_type,
      cnhCategory: u.cnh_category,
      antt: u.antt,
    }));
  }

  async acceptAssignment(assignmentId: string, userId: string) {
    return this.respond(assignmentId, userId, 'accepted');
  }

  async rejectAssignment(assignmentId: string, userId: string) {
    return this.respond(assignmentId, userId, 'rejected');
  }

  private async respond(assignmentId: string, userId: string, status: 'accepted' | 'rejected') {
    const { data: assignment } = await supabase
      .from('assignments')
      .select('*')
      .eq('id', assignmentId)
      .single();

    if (!assignment) throw new NotFoundException('Atribuição não encontrada');
    if (assignment.motorista_id !== userId) throw new ForbiddenException('Acesso negado');

    const { data: updated } = await supabase
      .from('assignments')
      .update({ status })
      .eq('id', assignmentId)
      .select()
      .single();

    return this.formatOne(updated);
  }

  private formatOne(a: any) {
    return {
      id: a.id,
      cargoId: a.cargo_id,
      proposalId: a.proposal_id,
      transportadoraId: a.transportadora_id,
      motoristaId: a.motorista_id,
      value: a.value ? Number(a.value) : null,
      message: a.message ?? null,
      status: a.status,
      createdAt: a.created_at,
    };
  }
}
