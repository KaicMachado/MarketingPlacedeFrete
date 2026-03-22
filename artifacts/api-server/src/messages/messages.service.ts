import { Injectable, ForbiddenException } from '@nestjs/common';
import { supabase } from '../config/supabase.js';
import { randomUUID } from 'crypto';

@Injectable()
export class MessagesService {
  // Chat embarcador ↔ transportadora
  async getProposalMessages(proposalId: string, userId: string) {
    await this.assertProposalAccess(proposalId, userId);

    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('proposal_id', proposalId)
      .order('created_at', { ascending: true });

    return (data ?? []).map(this.format);
  }

  // Chat transportadora ↔ motorista
  async getAssignmentMessages(assignmentId: string, userId: string) {
    await this.assertAssignmentAccess(assignmentId, userId);

    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('assignment_id', assignmentId)
      .order('created_at', { ascending: true });

    return (data ?? []).map(this.format);
  }

  async sendProposalMessage(proposalId: string, userId: string, content: string) {
    await this.assertProposalAccess(proposalId, userId);

    const { data: user } = await supabase
      .from('users')
      .select('name, role')
      .eq('id', userId)
      .single();

    if (!user) throw new ForbiddenException('Usuário não encontrado');

    const { data: msg, error } = await supabase
      .from('messages')
      .insert([{
        proposal_id: proposalId,
        assignment_id: null,
        sender_id: userId,
        sender_name: user.name,
        sender_role: user.role,
        content: content.trim(),
      }])
      .select()
      .single();

    if (error) throw new ForbiddenException(error.message);
    return this.format(msg);
  }

  async sendAssignmentMessage(assignmentId: string, userId: string, content: string) {
    await this.assertAssignmentAccess(assignmentId, userId);

    const { data: user } = await supabase
      .from('users')
      .select('name, role')
      .eq('id', userId)
      .single();

    if (!user) throw new ForbiddenException('Usuário não encontrado');

    const { data: msg, error } = await supabase
      .from('messages')
      .insert([{
        proposal_id: null,
        assignment_id: assignmentId,
        sender_id: userId,
        sender_name: user.name,
        sender_role: user.role,
        content: content.trim(),
      }])
      .select()
      .single();

    if (error) throw new ForbiddenException(error.message);
    return this.format(msg);
  }

  // Apenas embarcador (dono da carga) e transportadora (autora da proposta)
  private async assertProposalAccess(proposalId: string, userId: string) {
    const { data: proposal } = await supabase
      .from('proposals')
      .select('user_id, cargo_id, cargos:cargo_id(shipper_id)')
      .eq('id', proposalId)
      .single();

    if (!proposal) throw new ForbiddenException('Proposta não encontrada');

    if (proposal.user_id === userId) return; // transportadora autora

    const shipper = (proposal.cargos as any);
    if (shipper?.shipper_id === userId) return; // embarcador dono

    throw new ForbiddenException('Sem permissão para acessar este chat');
  }

  // Apenas transportadora e motorista envolvidos na atribuição
  private async assertAssignmentAccess(assignmentId: string, userId: string) {
    const { data: assignment } = await supabase
      .from('assignments')
      .select('transportadora_id, motorista_id')
      .eq('id', assignmentId)
      .single();

    if (!assignment) throw new ForbiddenException('Atribuição não encontrada');

    if (assignment.transportadora_id === userId || assignment.motorista_id === userId) return;

    throw new ForbiddenException('Sem permissão para acessar este chat');
  }

  private format(m: any) {
    return {
      id: m.id,
      proposalId: m.proposal_id,
      assignmentId: m.assignment_id,
      senderId: m.sender_id,
      senderName: m.sender_name,
      senderRole: m.sender_role,
      content: m.content,
      createdAt: m.created_at,
    };
  }
}
