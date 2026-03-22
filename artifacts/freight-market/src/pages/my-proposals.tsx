import { useState } from "react";
import { useGetMyProposals } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, FileText, ArrowRight, Truck, MessageSquare } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChatModal } from "@/components/ui/chat-modal";

export default function MyProposals() {
  const { data: proposals, isLoading } = useGetMyProposals({ request: getAuthOptions() });
  const [chatProposal, setChatProposal] = useState<{
    id: string; cargoTitle: string; cargoOrigin: string; cargoDestination: string; value: number;
  } | null>(null);

  if (isLoading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <Loader2 className="w-12 h-12 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-display font-bold text-foreground">Minhas Propostas</h1>
        <p className="text-muted-foreground mt-2 text-lg">Acompanhe o status dos fretes e negocie diretamente com os embarcadores.</p>
      </div>

      {(!proposals || proposals.length === 0) ? (
        <Card className="py-24 bg-slate-50/50 border-dashed rounded-3xl">
          <div className="text-center text-slate-500">
            <div className="w-24 h-24 bg-white shadow-sm border border-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <FileText className="w-10 h-10 text-primary/40" />
            </div>
            <h3 className="text-2xl font-display font-bold text-foreground mb-2">Você ainda não enviou propostas</h3>
            <p className="text-lg max-w-md mx-auto mb-8">Busque cargas disponíveis e faça suas ofertas para começar a faturar.</p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {proposals.map(proposal => (
            <Card key={proposal.id} className="flex flex-col h-full rounded-3xl border-border/60 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden">
              <div className="p-6 border-b border-border/40 bg-slate-50/50 flex-1 relative">
                {proposal.status === 'accepted' && (
                  <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
                )}
                <div className="flex justify-between items-start mb-5 relative">
                  {proposal.status === "pending" && <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 border-none px-3 py-1 font-bold">Em Análise</Badge>}
                  {proposal.status === "accepted" && <Badge variant="success" className="border-none px-3 py-1 font-bold">Lance Aceito</Badge>}
                  {proposal.status === "rejected" && <Badge variant="destructive" className="border-none px-3 py-1 font-bold">Recusada</Badge>}
                  <span className="text-xs font-semibold text-slate-400 bg-white px-2 py-1 rounded border border-slate-100">
                    {format(new Date(proposal.createdAt), "dd MMM", { locale: ptBR })}
                  </span>
                </div>

                <h3 className="font-display font-bold text-xl text-foreground mb-5 line-clamp-2">{proposal.cargoTitle}</h3>

                <div className="flex items-center gap-3 text-sm text-slate-600 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm relative">
                  <span className="truncate flex-1 font-bold">{proposal.cargoOrigin}</span>
                  <ArrowRight className="w-5 h-5 text-slate-300 shrink-0" />
                  <span className="truncate flex-1 font-bold text-right">{proposal.cargoDestination}</span>
                </div>
              </div>

              <div className="p-6 bg-white border-t border-slate-100">
                <div className="flex justify-between items-end mb-4">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400 tracking-wider mb-1">Seu Lance</p>
                    <p className="font-display font-bold text-3xl text-foreground">{formatCurrency(proposal.value).replace('R$\u00a0', '')}</p>
                  </div>
                  <div className="w-12 h-12 bg-primary/5 rounded-2xl flex items-center justify-center">
                    <Truck className="w-6 h-6 text-primary" />
                  </div>
                </div>

                {/* Chat button */}
                <Button
                  variant="outline"
                  className="w-full rounded-xl border-primary/30 text-primary hover:bg-primary/5 mb-3"
                  onClick={() => setChatProposal({
                    id: proposal.id,
                    cargoTitle: proposal.cargoTitle,
                    cargoOrigin: proposal.cargoOrigin,
                    cargoDestination: proposal.cargoDestination,
                    value: proposal.value,
                  })}
                >
                  <MessageSquare className="w-4 h-4 mr-2" />
                  Abrir Chat de Negociação
                </Button>

                {proposal.status === "accepted" && (
                  <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 text-sm text-emerald-800 font-bold flex items-center gap-3">
                    <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center shrink-0">
                      <Truck className="w-4 h-4 text-emerald-600" />
                    </div>
                    Parabéns! O embarcador aceitou sua proposta. Prepare o veículo.
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Chat Modal */}
      {chatProposal && (
        <ChatModal
          open={!!chatProposal}
          onOpenChange={(open) => !open && setChatProposal(null)}
          proposalId={chatProposal.id}
          cargoTitle={chatProposal.cargoTitle}
          cargoOrigin={chatProposal.cargoOrigin}
          cargoDestination={chatProposal.cargoDestination}
          proposalValue={chatProposal.value}
          otherPartyName="Embarcador"
        />
      )}
    </div>
  );
}
