import { useParams, Link } from "wouter";
import { useGetCargo, useAcceptProposal } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency, formatWeight } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, MapPin, Scale, DollarSign, Calendar, Check, MessageSquare, Truck, User } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

export default function CargoDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: cargo, isLoading } = useGetCargo(id!, { request: getAuthOptions() });
  
  const { mutate: accept, isPending: isAccepting } = useAcceptProposal({
    mutation: {
      onSuccess: () => {
        toast({ title: "Sucesso!", description: "Proposta aceita. O transportador foi notificado." });
        queryClient.invalidateQueries({ queryKey: [`/api/cargos/${id}`] });
      },
      onError: (err: any) => {
        toast({ title: "Erro", description: err.message, variant: "destructive" });
      }
    }
  });

  if (isLoading) return <div className="p-8 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (!cargo) return <div>Carga não encontrada.</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-4 mb-8">
        <Link href="/my-cargos">
          <Button variant="ghost" size="icon" className="rounded-full bg-white shadow-sm border border-slate-200">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-display font-bold text-slate-900">{cargo.title}</h1>
            {cargo.status === "open" && <Badge variant="secondary" className="bg-blue-100 text-blue-700">Aberta</Badge>}
            {cargo.status === "assigned" && <Badge variant="success">Alocada</Badge>}
          </div>
          <p className="text-slate-500 mt-1 flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            Publicada em {format(new Date(cargo.createdAt), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Details */}
        <div className="lg:col-span-1 space-y-6">
          <Card>
            <CardContent className="p-6">
              <h3 className="font-semibold text-lg text-slate-900 mb-4">Rota</h3>
              <div className="space-y-4">
                <div className="flex gap-4">
                  <div className="mt-1"><div className="w-3 h-3 rounded-full bg-slate-300 ring-4 ring-slate-100" /></div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Origem</p>
                    <p className="font-medium text-slate-900 mt-0.5">{cargo.origin}</p>
                  </div>
                </div>
                <div className="pl-1.5 py-1">
                  <div className="w-0.5 h-6 bg-slate-200" />
                </div>
                <div className="flex gap-4">
                  <div className="mt-1"><div className="w-3 h-3 rounded-full bg-primary ring-4 ring-primary/20" /></div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Destino</p>
                    <p className="font-medium text-slate-900 mt-0.5">{cargo.destination}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-5">
              <h3 className="font-semibold text-lg text-slate-900">Especificações</h3>
              
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                  <DollarSign className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-slate-500 font-medium">Valor Ofertado</p>
                  <p className="font-bold text-slate-900 text-lg">{formatCurrency(cargo.value)}</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600">
                  <Scale className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-slate-500 font-medium">Peso Bruto</p>
                  <p className="font-semibold text-slate-900 text-lg">{formatWeight(cargo.weight)}</p>
                </div>
              </div>
              
              {cargo.description && (
                <div className="pt-4 border-t border-slate-100">
                  <p className="text-sm text-slate-500 font-medium mb-1">Observações</p>
                  <p className="text-sm text-slate-700 leading-relaxed">{cargo.description}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Proposals */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-xl font-display font-bold text-slate-900 mb-2">Propostas Recebidas ({cargo.proposals?.length || 0})</h2>
          
          {(!cargo.proposals || cargo.proposals.length === 0) ? (
            <Card className="py-12 bg-slate-50 border-dashed">
              <div className="text-center text-slate-500">
                <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-20" />
                <p>Nenhuma proposta recebida ainda.</p>
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {cargo.proposals.map(proposal => (
                <Card key={proposal.id} className={`transition-all ${proposal.status === 'accepted' ? 'border-emerald-300 shadow-md shadow-emerald-100/50 bg-emerald-50/20' : ''}`}>
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                      
                      <div className="space-y-3 flex-1">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
                            {proposal.userRole === "transportadora" ? <Truck className="w-5 h-5 text-slate-500" /> : <User className="w-5 h-5 text-slate-500" />}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">{proposal.userName}</p>
                            <div className="flex items-center gap-2 text-sm text-slate-500 capitalize">
                              <span>{proposal.userRole}</span>
                              {proposal.company && <><span className="w-1 h-1 rounded-full bg-slate-300" /><span>{proposal.company}</span></>}
                            </div>
                          </div>
                        </div>

                        {proposal.message && (
                          <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-sm text-slate-700 italic">
                            "{proposal.message}"
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-3 sm:min-w-[150px]">
                        <div className="text-right">
                          <p className="text-xs font-semibold uppercase text-slate-400 tracking-wider">Valor Proposto</p>
                          <p className={`font-bold text-xl ${proposal.status === 'accepted' ? 'text-emerald-600' : 'text-slate-900'}`}>
                            {formatCurrency(proposal.value)}
                          </p>
                        </div>
                        
                        {cargo.status === "open" && proposal.status === "pending" && (
                          <Button 
                            variant="default" 
                            size="sm" 
                            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20"
                            onClick={() => accept({ id: proposal.id })}
                            disabled={isAccepting}
                          >
                            <Check className="w-4 h-4 mr-1.5" /> Aceitar
                          </Button>
                        )}
                        
                        {proposal.status === "accepted" && (
                          <Badge variant="success" className="w-full justify-center py-1.5"><Check className="w-3.5 h-3.5 mr-1" /> Aceita</Badge>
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
    </div>
  );
}
