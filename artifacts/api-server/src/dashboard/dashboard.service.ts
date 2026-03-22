import { Injectable } from '@nestjs/common';
import { supabase } from '../config/supabase.js';

@Injectable()
export class DashboardService {
  async getStats(userId: string) {
    const { data: user } = await supabase
      .from('users')
      .select('role')
      .eq('id', userId)
      .single();

    if (!user) return { totalCargos: 0, totalProposals: 0, acceptedProposals: 0 };

    if (user.role === 'embarcador') {
      const { data: cargos } = await supabase
        .from('cargos')
        .select('id')
        .eq('shipper_id', userId);

      const cargoIds = (cargos ?? []).map((c: any) => c.id);
      const totalCargos = cargoIds.length;

      let totalProposals = 0;
      let acceptedProposals = 0;

      if (cargoIds.length > 0) {
        const { data: proposals } = await supabase
          .from('proposals')
          .select('status')
          .in('cargo_id', cargoIds);

        totalProposals = proposals?.length ?? 0;
        acceptedProposals = (proposals ?? []).filter((p: any) => p.status === 'accepted').length;
      }

      return { totalCargos, totalProposals, acceptedProposals };
    }

    if (user.role === 'transportadora') {
      const { data: proposals } = await supabase
        .from('proposals')
        .select('status')
        .eq('user_id', userId);

      const totalProposals = proposals?.length ?? 0;
      const acceptedProposals = (proposals ?? []).filter((p: any) => p.status === 'accepted').length;

      const { data: cargos } = await supabase
        .from('cargos')
        .select('id')
        .eq('status', 'open');

      return { totalCargos: cargos?.length ?? 0, totalProposals, acceptedProposals };
    }

    if (user.role === 'motorista') {
      const { data: assignments } = await supabase
        .from('assignments')
        .select('status')
        .eq('motorista_id', userId);

      const total = assignments?.length ?? 0;
      const accepted = (assignments ?? []).filter((a: any) => a.status === 'accepted').length;

      const { data: cargos } = await supabase
        .from('cargos')
        .select('id')
        .eq('status', 'open');

      return {
        totalCargos: cargos?.length ?? 0,
        totalProposals: total,
        acceptedProposals: accepted,
      };
    }

    return { totalCargos: 0, totalProposals: 0, acceptedProposals: 0 };
  }
}
