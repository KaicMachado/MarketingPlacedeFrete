import { useGetMyProposals } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, FileText, ArrowRight } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function MyProposals() {
  const { data: proposals, isLoading } = useGetMyProposals({ request: getAuthOptions() });

  if (isLoading) return <div className="p-8 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-display font-bold text-slate-900">Minhas Propostas</h1>
        <p className="text-slate-500 mt-1">Acompanhe o status dos fretes que você negociou.</p>
      </div>

      {(!proposals || proposals.length === 0) ? (
        <Card className="py-16 bg-slate-50 border-dashed">
          <div className="text-center text-slate-500">
            <FileText className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p className="font-medium text-slate-700">Você ainda não enviou propostas.</p>
            <p className="text-sm mt-1">Busque cargas disponíveis e faça suas ofertas.</p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {proposals.map(proposal => (
            <Card key={proposal.id} className="flex flex-col h-full hover:shadow-md transition-shadow">
              <div className="p-5 border-b border-slate-100 bg-slate-50 flex-1">
                <div className="flex justify-between items-start mb-3">
                  {proposal.status === "pending" && <Badge variant="secondary" className="bg-amber-100 text-amber-800">Em Análise</Badge>}
                  {proposal.status === "accepted" && <Badge variant="success">Aceita</Badge>}
                  {proposal.status === "rejected" && <Badge variant="destructive">Recusada</Badge>}
                  <span className="text-xs font-medium text-slate-400">
                    {format(new Date(proposal.createdAt), "dd/MM/yyyy", { locale: ptBR })}
                  </span>
                </div>
                
                <h3 className="font-display font-bold text-slate-900 mb-4 line-clamp-2">{proposal.cargoTitle}</h3>
                
                <div className="flex items-center gap-2 text-sm text-slate-600 bg-white p-3 rounded-lg border border-slate-200">
                  <span className="truncate flex-1 font-medium">{proposal.cargoOrigin}</span>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="truncate flex-1 font-medium text-right">{proposal.cargoDestination}</span>
                </div>
              </div>
              
              <div className="p-5 bg-white border-t border-slate-100">
                <p className="text-xs font-semibold uppercase text-slate-400 tracking-wider mb-1">Seu Lance</p>
                <p className="font-bold text-xl text-slate-900">{formatCurrency(proposal.value)}</p>
                
                {proposal.status === "accepted" && (
                  <div className="mt-4 p-3 bg-emerald-50 rounded-lg border border-emerald-100 text-sm text-emerald-800 font-medium">
                    Parabéns! O embarcador aceitou sua proposta.
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
