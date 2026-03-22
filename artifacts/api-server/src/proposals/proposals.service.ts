import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { supabase } from '../config/supabase.js';

interface CreateProposalDto {
  cargoId: string;
  value: number;
  message?: string;
}

@Injectable()
export class ProposalsService {
  async createProposal(dto: CreateProposalDto, userId: string) {
    if (!dto.cargoId || dto.value == null) {
      throw new BadRequestException('Campos obrigatórios: cargoId, value');
    }

    // Apenas transportadoras podem submeter propostas para embarcadores
    const { data: user } = await supabase
      .from('users')
      .select('name, role, company')
      .eq('id', userId)
      .single();

    if (!user || user.role !== 'transportadora') {
      throw new ForbiddenException('Apenas transportadoras podem enviar propostas a embarcadores. Motoristas recebem atribuições das transportadoras.');
    }

    const { data: cargo } = await supabase
      .from('cargos')
      .select('id, status')
      .eq('id', dto.cargoId)
      .single();

    if (!cargo) throw new NotFoundException('Carga não encontrada');
    if (cargo.status !== 'open') throw new BadRequestException('Esta carga não está disponível para propostas');

    const { data: proposal, error } = await supabase
      .from('proposals')
      .insert([{
        cargo_id: dto.cargoId,
        user_id: userId,
        value: Number(dto.value),
        message: dto.message ?? null,
        status: 'pending',
      }])
      .select()
      .single();

    if (error || !proposal) throw new BadRequestException(error?.message ?? 'Erro ao criar proposta');

    // Incrementar contador de propostas
    const { data: currentCargo } = await supabase
      .from('cargos')
      .select('proposal_count')
      .eq('id', dto.cargoId)
      .single();

    await supabase
      .from('cargos')
      .update({ proposal_count: (currentCargo?.proposal_count ?? 0) + 1 })
      .eq('id', dto.cargoId);

    return {
      id: proposal.id,
      cargoId: proposal.cargo_id,
      userId: proposal.user_id,
      userName: user.name,
      userRole: user.role,
      company: user.company ?? null,
      value: Number(proposal.value),
      message: proposal.message ?? null,
      status: proposal.status,
      createdAt: proposal.created_at,
    };
  }

  async getMyProposals(userId: string) {
    const { data } = await supabase
      .from('proposals')
      .select('*, cargos:cargo_id(title, origin, destination), users:user_id(name, role, company)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    return (data ?? []).map((p: any) => ({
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
      cargoTitle: p.cargos?.title ?? 'Carga removida',
      cargoOrigin: p.cargos?.origin ?? '',
      cargoDestination: p.cargos?.destination ?? '',
    }));
  }

  async acceptProposal(proposalId: string, userId: string) {
    const { data: proposal } = await supabase
      .from('proposals')
      .select('*, cargos:cargo_id(shipper_id), users:user_id(name, role, company)')
      .eq('id', proposalId)
      .single();

    if (!proposal) throw new NotFoundException('Proposta não encontrada');

    if (proposal.cargos?.shipper_id !== userId) {
      throw new ForbiddenException('Acesso negado');
    }

    const { data: updated } = await supabase
      .from('proposals')
      .update({ status: 'accepted' })
      .eq('id', proposalId)
      .select()
      .single();

    await supabase
      .from('cargos')
      .update({ status: 'assigned' })
      .eq('id', proposal.cargo_id);

    return {
      id: updated.id,
      cargoId: updated.cargo_id,
      userId: updated.user_id,
      userName: proposal.users?.name ?? 'Desconhecido',
      userRole: proposal.users?.role ?? 'transportadora',
      company: proposal.users?.company ?? null,
      value: Number(updated.value),
      message: updated.message ?? null,
      status: updated.status,
      createdAt: updated.created_at,
    };
  }
}
