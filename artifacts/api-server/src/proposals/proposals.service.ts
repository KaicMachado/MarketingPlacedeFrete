import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { supabase } from '../supabase.js';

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

    const { data: cargo, error: cargoError } = await supabase
      .from('cargos')
      .select('id, status')
      .eq('id', dto.cargoId)
      .single();

    if (cargoError || !cargo) throw new NotFoundException('Carga não encontrada');
    if (cargo.status !== 'open') {
      throw new BadRequestException('Esta carga não está disponível para propostas');
    }

    const { data: proposal, error } = await supabase
      .from('proposals')
      .insert({
        cargo_id: dto.cargoId,
        user_id: userId,
        value: dto.value,
        message: dto.message ?? null,
        status: 'pending',
      })
      .select('*, profiles(name, role, company)')
      .single();

    if (error) throw new BadRequestException(error.message);

    await supabase.rpc('increment_proposal_count', { cargo_id: dto.cargoId });

    return {
      id: proposal.id,
      cargoId: proposal.cargo_id,
      userId: proposal.user_id,
      userName: (proposal as any).profiles?.name ?? 'Desconhecido',
      userRole: (proposal as any).profiles?.role ?? 'motorista',
      company: (proposal as any).profiles?.company ?? null,
      value: proposal.value,
      message: proposal.message,
      status: proposal.status,
      createdAt: proposal.created_at,
    };
  }

  async getMyProposals(userId: string) {
    const { data, error } = await supabase
      .from('proposals')
      .select('*, profiles(name, role, company), cargos(title, origin, destination)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw new BadRequestException(error.message);

    return (data ?? []).map((p: any) => ({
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
      cargoTitle: p.cargos?.title ?? 'Carga removida',
      cargoOrigin: p.cargos?.origin ?? '',
      cargoDestination: p.cargos?.destination ?? '',
    }));
  }

  async acceptProposal(proposalId: string, userId: string) {
    const { data: proposal, error: pErr } = await supabase
      .from('proposals')
      .select('*, cargos(shipper_id)')
      .eq('id', proposalId)
      .single();

    if (pErr || !proposal) throw new NotFoundException('Proposta não encontrada');
    if ((proposal as any).cargos?.shipper_id !== userId) {
      throw new ForbiddenException('Acesso negado');
    }

    const { data: updated, error } = await supabase
      .from('proposals')
      .update({ status: 'accepted' })
      .eq('id', proposalId)
      .select('*, profiles(name, role, company)')
      .single();

    if (error) throw new BadRequestException(error.message);

    await supabase
      .from('cargos')
      .update({ status: 'assigned' })
      .eq('id', proposal.cargo_id);

    return {
      id: updated.id,
      cargoId: updated.cargo_id,
      userId: updated.user_id,
      userName: (updated as any).profiles?.name ?? 'Desconhecido',
      userRole: (updated as any).profiles?.role ?? 'motorista',
      company: (updated as any).profiles?.company ?? null,
      value: updated.value,
      message: updated.message,
      status: updated.status,
      createdAt: updated.created_at,
    };
  }
}
