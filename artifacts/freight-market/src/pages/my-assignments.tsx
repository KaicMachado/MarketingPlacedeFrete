import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, ArrowRight, Truck, MessageSquare, Check, X, ClipboardList } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChatModal } from "@/components/ui/chat-modal";
import { useToast } from "@/hooks/use-toast";

async function fetchAssignments() {
  const res = await fetch("/api/assignments", { headers: getAuthOptions().headers });
  if (!res.ok) return [];
  return res.json();
}

async function respondAssignment(id: string, action: "accept" | "reject") {
  const res = await fetch(`/api/assignments/${id}/${action}`, {
    method: "POST",
    headers: getAuthOptions().headers,
  });
  if (!res.ok) throw new Error((await res.json()).message);
  return res.json();
}

export default function MyAssignments() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [chatAssignment, setChatAssignment] = useState<any | null>(null);

  const { data: assignments = [], isLoading } = useQuery({
    queryKey: ["/api/assignments"],
    queryFn: fetchAssignments,
  });

  const { mutate: respond, isPending: isResponding } = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "accept" | "reject" }) => respondAssignment(id, action),
    onSuccess: (_, vars) => {
      toast({
        title: vars.action === "accept" ? "Atribuição aceita!" : "Atribuição recusada",
        description: vars.action === "accept" ? "Você foi confirmado para esta entrega." : "A transportadora foi notificada.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/assignments"] });
    },
    onError: (err: any) => {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    },
  });

  const isMotorista = user?.role === "motorista";

  if (isLoading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <Loader2 className="w-12 h-12 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-display font-bold text-foreground">
          {isMotorista ? "Minhas Atribuições" : "Motoristas Atribuídos"}
        </h1>
        <p className="text-muted-foreground mt-2 text-lg">
          {isMotorista
            ? "Viagens que você foi designado para realizar por transportadoras."
            : "Motoristas que você atribuiu para realizar entregas."}
        </p>
      </div>

      {assignments.length === 0 ? (
        <Card className="py-24 bg-slate-50/50 border-dashed rounded-3xl">
          <div className="text-center text-slate-500">
            <div className="w-24 h-24 bg-white shadow-sm border border-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <ClipboardList className="w-10 h-10 text-primary/40" />
            </div>
            <h3 className="text-2xl font-display font-bold text-foreground mb-2">
              {isMotorista ? "Nenhuma atribuição ainda" : "Nenhum motorista atribuído"}
            </h3>
            <p className="text-lg max-w-md mx-auto">
              {isMotorista
                ? "Quando uma transportadora te designar para uma entrega, aparecerá aqui."
                : "Após uma proposta ser aceita por um embarcador, atribua motoristas para realizar as entregas."}
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {assignments.map((a: any) => (
            <Card key={a.id} className="flex flex-col rounded-3xl border-border/60 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden">
              <div className="p-6 border-b border-border/40 bg-slate-50/50 flex-1">
                <div className="flex justify-between items-start mb-4">
                  {a.status === "pending" && <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 border-none font-bold px-3 py-1">Aguardando</Badge>}
                  {a.status === "accepted" && <Badge variant="success" className="border-none font-bold px-3 py-1">Confirmado</Badge>}
                  {a.status === "rejected" && <Badge variant="destructive" className="border-none font-bold px-3 py-1">Recusado</Badge>}
                  <span className="text-xs text-slate-400 font-semibold">
                    {format(new Date(a.createdAt), "dd MMM", { locale: ptBR })}
                  </span>
                </div>

                <h3 className="font-display font-bold text-xl text-foreground mb-4 line-clamp-1">{a.cargoTitle}</h3>

                <div className="flex items-center gap-3 text-sm text-slate-600 bg-white p-3 rounded-2xl border border-slate-100 shadow-sm mb-4">
                  <span className="truncate flex-1 font-bold">{a.cargoOrigin}</span>
                  <ArrowRight className="w-4 h-4 text-slate-300 shrink-0" />
                  <span className="truncate flex-1 font-bold text-right">{a.cargoDestination}</span>
                </div>

                {/* Info da outra parte */}
                <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-100">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Truck className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      {isMotorista ? "Transportadora" : "Motorista"}
                    </p>
                    <p className="font-bold text-sm text-foreground">
                      {isMotorista ? a.transportadoraName : a.motoristaName}
                    </p>
                  </div>
                </div>

                {a.message && (
                  <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-100 text-sm text-slate-600 italic">
                    "{a.message}"
                  </div>
                )}
              </div>

              <div className="p-5 bg-white border-t border-slate-100 space-y-3">
                {a.value != null && (
                  <div className="flex justify-between items-center">
                    <p className="text-xs font-bold uppercase text-slate-400 tracking-wider">Valor do Frete</p>
                    <p className="font-display font-bold text-2xl text-foreground">{formatCurrency(a.value)}</p>
                  </div>
                )}

                {/* Botão de chat: transportadora ↔ motorista */}
                <Button
                  variant="outline"
                  className="w-full rounded-xl border-primary/30 text-primary hover:bg-primary/5"
                  onClick={() => setChatAssignment(a)}
                >
                  <MessageSquare className="w-4 h-4 mr-2" />
                  {isMotorista ? "Chat com Transportadora" : "Chat com Motorista"}
                </Button>

                {/* Motorista pode aceitar/rejeitar atribuições pendentes */}
                {isMotorista && a.status === "pending" && (
                  <div className="flex gap-2">
                    <Button
                      className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/20"
                      onClick={() => respond({ id: a.id, action: "accept" })}
                      disabled={isResponding}
                    >
                      <Check className="w-4 h-4 mr-1" /> Aceitar
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1 rounded-xl border-red-200 text-red-600 hover:bg-red-50"
                      onClick={() => respond({ id: a.id, action: "reject" })}
                      disabled={isResponding}
                    >
                      <X className="w-4 h-4 mr-1" /> Recusar
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Chat Modal: transportadora ↔ motorista */}
      {chatAssignment && (
        <ChatModal
          open={!!chatAssignment}
          onOpenChange={(open) => !open && setChatAssignment(null)}
          assignmentId={chatAssignment.id}
          cargoTitle={chatAssignment.cargoTitle}
          cargoOrigin={chatAssignment.cargoOrigin}
          cargoDestination={chatAssignment.cargoDestination}
          proposalValue={chatAssignment.value}
          otherPartyName={isMotorista ? chatAssignment.transportadoraName : chatAssignment.motoristaName}
          chatLabel={isMotorista ? "Transportadora → Você" : "Você → Motorista"}
        />
      )}
    </div>
  );
}
