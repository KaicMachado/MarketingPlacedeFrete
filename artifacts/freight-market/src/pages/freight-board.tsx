import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChatModal } from "@/components/ui/chat-modal";
import { useToast } from "@/hooks/use-toast";
import {
  Loader2, ArrowRight, Truck, MapPin, Weight,
  MessageSquare, Megaphone, HandshakeIcon, Search,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

async function fetchAnnouncements() {
  const res = await fetch("/api/freight-announcements", { headers: getAuthOptions().headers });
  if (!res.ok) return [];
  return res.json();
}

async function fetchMyInterests() {
  const res = await fetch("/api/freight-announcements/my-interests", { headers: getAuthOptions().headers });
  if (!res.ok) return [];
  return res.json();
}

export default function FreightBoard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [chatInterest, setChatInterest] = useState<{ id: string; origin: string; destination: string; transportadoraName: string; freightValue?: number | null } | null>(null);

  const { data: announcements = [], isLoading } = useQuery({
    queryKey: ["/api/freight-announcements"],
    queryFn: fetchAnnouncements,
    refetchInterval: 30000,
  });

  const { data: myInterests = [] } = useQuery({
    queryKey: ["/api/freight-announcements/my-interests"],
    queryFn: fetchMyInterests,
    enabled: user?.role === "motorista",
  });

  const { mutate: showInterest, isPending: isShowingInterest } = useMutation({
    mutationFn: async (announcementId: string) => {
      const res = await fetch(`/api/freight-announcements/${announcementId}/interest`, {
        method: "POST",
        headers: getAuthOptions().headers,
      });
      if (!res.ok) throw new Error((await res.json()).message);
      return res.json();
    },
    onSuccess: (interest, announcementId) => {
      toast({ title: "Interesse registrado!", description: "A transportadora foi notificada. Agora você pode conversar com ela." });
      queryClient.invalidateQueries({ queryKey: ["/api/freight-announcements/my-interests"] });
      const ann = announcements.find((a: any) => a.id === announcementId);
      if (ann) {
        setChatInterest({
          id: interest.id,
          origin: ann.origin,
          destination: ann.destination,
          transportadoraName: ann.transportadoraCompany || ann.transportadoraName,
          freightValue: ann.freightValue,
        });
      }
    },
    onError: (err: any) => {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    },
  });

  const myInterestIds = new Set(myInterests.map((i: any) => i.announcementId));
  const myInterestByAnn = Object.fromEntries(myInterests.map((i: any) => [i.announcementId, i]));

  const filtered = announcements.filter((a: any) => {
    const q = search.toLowerCase();
    return !q || a.origin.toLowerCase().includes(q) || a.destination.toLowerCase().includes(q) ||
      a.vehicleType?.toLowerCase().includes(q) || a.transportadoraName?.toLowerCase().includes(q);
  });

  const isMotorista = user?.role === "motorista";

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-display font-bold text-foreground">Quadro de Fretes</h1>
        <p className="text-muted-foreground mt-2 text-lg">
          {isMotorista
            ? "Encontre fretes disponíveis e entre em contato com as transportadoras."
            : "Fretes anunciados por transportadoras para motoristas."}
        </p>
      </div>

      {/* Busca */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-11 pr-4 py-3 rounded-2xl border border-input bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 shadow-sm"
          placeholder="Buscar por origem, destino, tipo de veículo..."
        />
      </div>

      {isLoading ? (
        <div className="h-[40vh] flex items-center justify-center">
          <Loader2 className="w-10 h-10 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <Card className="py-24 bg-slate-50/50 border-dashed rounded-3xl">
          <div className="text-center text-slate-500">
            <div className="w-24 h-24 bg-white shadow-sm border border-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <Megaphone className="w-10 h-10 text-primary/40" />
            </div>
            <h3 className="text-2xl font-display font-bold text-foreground mb-2">
              {search ? "Nenhum frete encontrado" : "Nenhum frete disponível"}
            </h3>
            <p className="text-lg max-w-md mx-auto">
              {search ? "Tente buscar com outros termos." : "Novos fretes são anunciados pelas transportadoras conforme fecham negócios."}
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((ann: any) => {
            const alreadyInterested = myInterestIds.has(ann.id);
            const myInterest = myInterestByAnn[ann.id];
            return (
              <Card key={ann.id} className="flex flex-col rounded-3xl border-border/60 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden">
                {/* Top accent */}
                <div className="h-1.5 bg-gradient-to-r from-emerald-400 to-emerald-600" />

                <div className="p-6 flex-1">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center">
                          <Truck className="w-4 h-4 text-emerald-600" />
                        </div>
                        <p className="font-bold text-sm text-foreground truncate max-w-[160px]">
                          {ann.transportadoraCompany || ann.transportadoraName}
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground ml-10">
                        {format(new Date(ann.createdAt), "dd MMM yyyy", { locale: ptBR })}
                      </p>
                    </div>
                    <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border-none px-3 py-1 text-xs font-bold shrink-0">
                      Disponível
                    </Badge>
                  </div>

                  {/* Rota */}
                  <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 mb-4">
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <p className="text-xs font-bold uppercase text-slate-400 tracking-wide mb-1">Origem</p>
                        <p className="font-bold text-sm text-foreground truncate">{ann.origin}</p>
                      </div>
                      <ArrowRight className="w-5 h-5 text-slate-300 shrink-0" />
                      <div className="flex-1 text-right">
                        <p className="text-xs font-bold uppercase text-slate-400 tracking-wide mb-1">Destino</p>
                        <p className="font-bold text-sm text-foreground truncate">{ann.destination}</p>
                      </div>
                    </div>
                  </div>

                  {/* Detalhes */}
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    {ann.vehicleType && (
                      <div className="bg-blue-50 rounded-xl p-3 border border-blue-100">
                        <p className="text-xs text-blue-500 font-bold mb-0.5">Veículo</p>
                        <p className="text-sm font-bold text-foreground truncate">{ann.vehicleType}</p>
                      </div>
                    )}
                    {ann.weight && (
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                        <p className="text-xs text-slate-400 font-bold mb-0.5">Peso</p>
                        <p className="text-sm font-bold text-foreground">{ann.weight.toLocaleString("pt-BR")} kg</p>
                      </div>
                    )}
                  </div>

                  {ann.notes && (
                    <p className="text-xs text-muted-foreground bg-slate-50 rounded-xl p-3 border border-slate-100 line-clamp-2 mb-4">
                      {ann.notes}
                    </p>
                  )}

                  {ann.freightValue && (
                    <div className="mb-4">
                      <p className="text-xs font-bold uppercase text-slate-400 tracking-wide mb-1">Valor do Frete</p>
                      <p className="font-display font-bold text-2xl text-emerald-600">{formatCurrency(ann.freightValue)}</p>
                    </div>
                  )}
                </div>

                {/* Actions */}
                {isMotorista && (
                  <div className="px-6 pb-6">
                    {alreadyInterested ? (
                      <>
                        <div className="flex items-center gap-2 mb-3 p-3 bg-emerald-50 rounded-2xl border border-emerald-100">
                          <HandshakeIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                          <p className="text-sm font-bold text-emerald-700">Interesse demonstrado!</p>
                        </div>
                        <Button
                          variant="outline"
                          className="w-full rounded-xl border-primary/30 text-primary hover:bg-primary/5"
                          onClick={() => {
                            if (myInterest) {
                              setChatInterest({
                                id: myInterest.id,
                                origin: ann.origin,
                                destination: ann.destination,
                                transportadoraName: ann.transportadoraCompany || ann.transportadoraName,
                                freightValue: ann.freightValue,
                              });
                            }
                          }}
                        >
                          <MessageSquare className="w-4 h-4 mr-2" />
                          Continuar Conversa
                        </Button>
                      </>
                    ) : (
                      <Button
                        className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20"
                        disabled={isShowingInterest}
                        onClick={() => showInterest(ann.id)}
                      >
                        {isShowingInterest ? (
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        ) : (
                          <HandshakeIcon className="w-4 h-4 mr-2" />
                        )}
                        Tenho Interesse
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Chat com a transportadora via interesse */}
      {chatInterest && (
        <ChatModal
          open={!!chatInterest}
          onOpenChange={(open) => !open && setChatInterest(null)}
          interestId={chatInterest.id}
          cargoTitle={`${chatInterest.origin} → ${chatInterest.destination}`}
          cargoOrigin={chatInterest.origin}
          cargoDestination={chatInterest.destination}
          proposalValue={chatInterest.freightValue ?? undefined}
          otherPartyName={chatInterest.transportadoraName}
          chatLabel="Negociação de Frete"
        />
      )}
    </div>
  );
}
