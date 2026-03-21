import { Injectable } from '@nestjs/common';
import { supabase } from '../supabase.js';

@Injectable()
export class DashboardService {
  async getStats(userId: string, role: string) {
    if (role === 'embarcador') {
      const { data: cargos } = await supabase
        .from('cargos')
        .select('id, status, value')
        .eq('shipper_id', userId);

      const cargoIds = (cargos ?? []).map((c: any) => c.id);

      const { data: proposals } = cargoIds.length > 0
        ? await supabase.from('proposals').select('status').in('cargo_id', cargoIds)
        : { data: [] };

      return {
        totalCargos: (cargos ?? []).length,
        openCargos: (cargos ?? []).filter((c: any) => c.status === 'open').length,
        assignedCargos: (cargos ?? []).filter((c: any) => c.status === 'assigned').length,
        deliveredCargos: (cargos ?? []).filter((c: any) => c.status === 'delivered').length,
        totalProposals: (proposals ?? []).length,
        pendingProposals: (proposals ?? []).filter((p: any) => p.status === 'pending').length,
        acceptedProposals: (proposals ?? []).filter((p: any) => p.status === 'accepted').length,
        totalValue: (cargos ?? []).reduce((sum: number, c: any) => sum + Number(c.value), 0),
      };
    } else {
      const { data: myProposals } = await supabase
        .from('proposals')
        .select('status, value')
        .eq('user_id', userId);

      const { count: openCargos } = await supabase
        .from('cargos')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'open');

      const accepted = (myProposals ?? []).filter((p: any) => p.status === 'accepted');

      return {
        totalCargos: openCargos ?? 0,
        openCargos: openCargos ?? 0,
        assignedCargos: 0,
        deliveredCargos: 0,
        totalProposals: (myProposals ?? []).length,
        pendingProposals: (myProposals ?? []).filter((p: any) => p.status === 'pending').length,
        acceptedProposals: accepted.length,
        totalValue: accepted.reduce((sum: number, p: any) => sum + Number(p.value), 0),
      };
    }
  }
}
