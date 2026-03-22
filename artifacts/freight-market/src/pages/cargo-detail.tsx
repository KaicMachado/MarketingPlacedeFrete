import { useState } from "react";
import { useParams, Link } from "wouter";
import { useGetCargo, useAcceptProposal } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency, formatWeight } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, DollarSign, Scale, Calendar, Check, MessageSquare, Truck, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { ChatModal } from "@/components/ui/chat-modal";
import { useAuth } from "@/contexts/auth-context";

export default function CargoDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [chatProposal, setChatProposal] = useState<{ id: string; userName: string; value: number } | null>(null);

  const { data: cargo, isLoading } = useGetCargo(id!, { request: getAuthOptions() });

  const { mutate: accept, isPending: isAccepting } = useAcceptProposal({
    request: getAuthOptions(),
    mutation: {
      onSuccess: () => {
        toast({ title: "Sucesso!", description: "Proposta aceita. A transportadora foi notificada." });
        queryClient.invalidateQueries({ queryKey: [`/api/cargos/${id}`] });
      },
      onError: (err: any) => {
        toast({ title: "Erro", description: err.message, variant: "destructive" });
      }
    }
  });

  if (isLoading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <Loader2 className="w-12 h-12 animate-spin text-primary" />
    </div>
  );

  if (!cargo) return <div>Carga não encontrada.</div>;

  // Filtrar: embarcadores veem chat apenas com transportadoras
  const proposals = (cargo.proposals ?? []).filter((p: any) => p.userRole === "transportadora");
  const hasOtherRoleProposals = (cargo.proposals ?? []).some((p: any) => p.userRole !== "transportadora");

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4 mb-4">
        <Link href="/my-cargos">
          <Button variant="outline" size="icon" className="rounded-xl bg-white shadow-sm border-slate-200 hover:bg-slate-50 hover:text-primary">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div className="flex flex-col">
          <span className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-1">ID: #{cargo.id.split('-')[0]}</span>
          <div className="flex flex-wrap items-center gap-4">
            <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground">{cargo.title}</h1>
            {cargo.status === "open" && <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 border-none px-3 py-1 text-sm">Aberta</Badge>}
            {cargo.status === "assigned" && <Badge variant="success" className="border-none px-3 py-1 text-sm">Alocada</Badge>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="rounded-3xl border-border/60 shadow-sm overflow-hidden">
            <div className="bg-slate-50/80 px-6 py-5 border-b border-border/40">
              <h3 className="font-display font-bold text-xl text-foreground">Rota da Viagem</h3>
            </div>
            <CardContent className="p-6">
              <div className="relative">
                <div className="absolute left-[19px] top-8 bottom-8 w-0.5 bg-slate-200" />
                <div className="flex items-start gap-5 mb-8 relative z-10">
                  <div className="w-10 h-10 rounded-full bg-white border-4 border-slate-100 shadow-sm flex items-center justify-center mt-1">
                    <div className="w-3 h-3 rounded-full bg-slate-400" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Origem / Coleta</p>
                    <p className="font-bold text-lg text-foreground">{cargo.origin}</p>
                  </div>
                </div>
                <div className="flex items-start gap-5 relative z-10">
                  <div className="w-10 h-10 rounded-full bg-white border-4 border-primary/20 shadow-sm flex items-center justify-center mt-1">
                    <div className="w-3 h-3 rounded-full bg-primary" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-primary/60 uppercase tracking-wider mb-1">Destino / Entrega</p>
                    <p className="font-bold text-lg text-foreground">{cargo.destination}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-border/60 shadow-sm overflow-hidden">
            <div className="bg-slate-50/80 px-6 py-5 border-b border-border/40">
              <h3 className="font-display font-bold text-xl text-foreground">Especificações</h3>
            </div>
            <CardContent className="p-0">
              <div className="grid grid-cols-2 divide-x divide-slate-100 border-b border-slate-100">
                <div className="p-6">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 mb-4"><DollarSign className="w-6 h-6" /></div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Valor Original</p>
                  <p className="font-display font-bold text-foreground text-2xl">{formatCurrency(cargo.value)}</p>
                </div>
                <div className="p-6">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 mb-4"><Scale className="w-6 h-6" /></div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Peso Bruto</p>
                  <p className="font-display font-bold text-foreground text-2xl">{formatWeight(cargo.weight)}</p>
                </div>
              </div>
              <div className="p-6 bg-slate-50/30">
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <Calendar className="w-4 h-4" />
                  <span className="font-medium">Publicada em {format(new Date(cargo.createdAt), "dd MMM, yyyy", { locale: ptBR })}</span>
                </div>
                {cargo.description && (
                  <div className="mt-4 pt-4 border-t border-slate-200">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Observações</p>
                    <p className="text-sm text-slate-700 leading-relaxed bg-white p-4 rounded-xl border border-slate-100 shadow-sm">{cargo.description}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Regras do canal */}
          <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex gap-3">
            <AlertCircle className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
            <div className="text-sm text-blue-700">
              <p className="font-bold mb-1">Canal de Negociação</p>
              <p>Como embarcador, você negocia <strong>exclusivamente com transportadoras</strong>. As transportadoras são responsáveis por designar os motoristas.</p>
            </div>
          </div>
        </div>

        {/* Right Column - Proposals */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-display font-bold text-foreground flex items-center gap-3">
              Propostas de Transportadoras
              <Badge className="bg-primary text-white hover:bg-primary text-sm px-2.5 py-0.5">{proposals.length}</Badge>
            </h2>
          </div>

          {proposals.length === 0 ? (
            <Card className="py-20 bg-slate-50/50 border-dashed rounded-3xl">
              <div className="text-center text-muted-foreground">
                <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100 shadow-sm">
                  <Truck className="w-10 h-10 text-slate-300" />
                </div>
                <h3 className="text-lg font-bold text-foreground mb-1">Nenhuma proposta de transportadora</h3>
                <p>Propostas de transportadoras aparecem aqui quando enviadas.</p>
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {proposals.map(proposal => (
                <Card
                  key={proposal.id}
                  className={`rounded-3xl border transition-all duration-300 ${proposal.status === 'accepted' ? 'border-emerald-300 shadow-lg shadow-emerald-100 bg-emerald-50/30' : 'border-border/60 hover:shadow-md'}`}
                >
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row justify-between gap-6">
                      <div className="space-y-4 flex-1">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 rounded-2xl bg-purple-50 flex items-center justify-center border border-purple-100">
                            <Truck className="w-7 h-7 text-purple-500" />
                          </div>
                          <div>
                            <p className="font-display font-bold text-lg text-foreground leading-tight">{proposal.userName}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded text-xs font-bold">Transportadora</span>
                              {proposal.company && <span className="text-sm text-slate-500">{proposal.company}</span>}
                            </div>
                          </div>
                        </div>
                        {proposal.message && (
                          <div className="bg-white p-4 rounded-2xl border border-slate-100 text-sm text-slate-600 italic shadow-sm relative">
                            <div className="absolute top-0 left-6 -mt-1.5 w-3 h-3 bg-white border-t border-l border-slate-100 transform rotate-45" />
                            "{proposal.message}"
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-start sm:items-end justify-between sm:min-w-[200px] bg-slate-50/50 sm:bg-transparent p-4 sm:p-0 rounded-2xl sm:rounded-none gap-3">
                        <div className="text-left sm:text-right w-full">
                          <p className="text-xs font-bold uppercase text-slate-400 tracking-wider mb-1">Lance Ofertado</p>
                          <p className={`font-display font-bold text-3xl ${proposal.status === 'accepted' ? 'text-emerald-600' : 'text-foreground'}`}>
                            {formatCurrency(proposal.value)}
                          </p>
                        </div>

                        {/* Chat embarcador ↔ transportadora */}
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full rounded-xl border-primary/30 text-primary hover:bg-primary/5"
                          onClick={() => setChatProposal({ id: proposal.id, userName: proposal.userName, value: proposal.value })}
                        >
                          <MessageSquare className="w-4 h-4 mr-2" />
                          Negociar / Chat
                        </Button>

                        {cargo.status === "open" && proposal.status === "pending" && (
                          <Button
                            size="sm"
                            className="w-full bg-foreground hover:bg-foreground/90 text-white shadow-xl shadow-foreground/10 rounded-xl"
                            onClick={() => accept({ id: proposal.id })}
                            disabled={isAccepting}
                          >
                            <Check className="w-4 h-4 mr-2 text-emerald-400" />
                            Aceitar Proposta
                          </Button>
                        )}

                        {proposal.status === "accepted" && (
                          <div className="w-full flex items-center justify-center gap-2 bg-emerald-100 text-emerald-700 py-2.5 rounded-xl font-bold border border-emerald-200 text-sm">
                            <Check className="w-4 h-4" /> Proposta Aceita
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Chat Modal: embarcador ↔ transportadora */}
      {chatProposal && (
        <ChatModal
          open={!!chatProposal}
          onOpenChange={(open) => !open && setChatProposal(null)}
          proposalId={chatProposal.id}
          cargoTitle={cargo.title}
          cargoOrigin={cargo.origin}
          cargoDestination={cargo.destination}
          proposalValue={chatProposal.value}
          otherPartyName={chatProposal.userName}
          chatLabel="Negociação"
        />
      )}
    </div>
  );
}
