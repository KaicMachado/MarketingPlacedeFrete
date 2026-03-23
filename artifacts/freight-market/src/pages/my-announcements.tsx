import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChatModal } from "@/components/ui/chat-modal";
import { useToast } from "@/hooks/use-toast";
import {
  Loader2, ArrowRight, Truck, Megaphone, Users,
  MessageSquare, ChevronDown, ChevronUp, X, MapPin,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

async function fetchMyAnnouncements() {
  const res = await fetch("/api/freight-announcements/my", { headers: getAuthOptions().headers });
  if (!res.ok) return [];
  return res.json();
}

async function fetchInterests(announcementId: string) {
  const res = await fetch(`/api/freight-announcements/${announcementId}/interests`, { headers: getAuthOptions().headers });
  if (!res.ok) return [];
  return res.json();
}

function InterestsList({ announcementId, origin, destination, freightValue }: {
  announcementId: string;
  origin: string;
  destination: string;
  freightValue?: number | null;
}) {
  const [chatInterest, setChatInterest] = useState<{ id: string; motoristaName: string } | null>(null);

  const { data: interests = [], isLoading } = useQuery({
    queryKey: [`/api/freight-announcements/${announcementId}/interests`],
    queryFn: () => fetchInterests(announcementId),
    refetchInterval: 15000,
  });

  if (isLoading) return <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>;
  if (interests.length === 0) return (
    <p className="text-sm text-muted-foreground text-center py-4">Nenhum motorista demonstrou interesse ainda.</p>
  );

  return (
    <div className="space-y-3">
      {interests.map((interest: any) => (
        <div key={interest.id} className="flex items-center justify-between gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700 font-bold">
              {interest.motoristaName.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="font-bold text-sm text-foreground">{interest.motoristaName}</p>
              <div className="flex gap-2 flex-wrap mt-0.5">
                {interest.vehicleType && <span className="text-xs text-muted-foreground">{interest.vehicleType}</span>}
                {interest.city && interest.state && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <MapPin className="w-3 h-3" />{interest.city}/{interest.state}
                  </span>
                )}
                {interest.cnhCategory && <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full font-semibold">CNH {interest.cnhCategory}</span>}
              </div>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl border-primary/30 text-primary hover:bg-primary/5 shrink-0"
            onClick={() => setChatInterest({ id: interest.id, motoristaName: interest.motoristaName })}
          >
            <MessageSquare className="w-4 h-4 mr-1.5" />
            Chat
          </Button>
        </div>
      ))}

      {chatInterest && (
        <ChatModal
          open={!!chatInterest}
          onOpenChange={(open) => !open && setChatInterest(null)}
          interestId={chatInterest.id}
          cargoTitle={`${origin} → ${destination}`}
          cargoOrigin={origin}
          cargoDestination={destination}
          proposalValue={freightValue ?? undefined}
          otherPartyName={chatInterest.motoristaName}
          chatLabel="Negociação de Frete"
        />
      )}
    </div>
  );
}

function AnnouncementCard({ ann }: { ann: any }) {
  const [expanded, setExpanded] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { mutate: close, isPending: isClosing } = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/freight-announcements/${ann.id}/close`, {
        method: "PATCH",
        headers: getAuthOptions().headers,
      });
      if (!res.ok) throw new Error((await res.json()).message);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Anúncio encerrado", description: "O frete foi removido do quadro público." });
      queryClient.invalidateQueries({ queryKey: ["/api/freight-announcements/my"] });
    },
    onError: (err: any) => {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    },
  });

  const isOpen = ann.status === "open";

  return (
    <Card className={cn("rounded-3xl overflow-hidden transition-all", isOpen ? "border-border/60 hover:shadow-lg" : "border-slate-100 opacity-70")}>
      <div className={cn("h-1.5", isOpen ? "bg-gradient-to-r from-emerald-400 to-emerald-600" : "bg-slate-300")} />

      <div className="p-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <Badge className={cn("border-none px-3 py-1 text-xs font-bold", isOpen ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500")}>
                {isOpen ? "Anúncio Ativo" : "Encerrado"}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {format(new Date(ann.createdAt), "dd MMM yyyy", { locale: ptBR })}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-foreground">{ann.origin}</span>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="font-bold text-foreground">{ann.destination}</span>
            </div>
          </div>
          {isOpen && (
            <Button
              size="sm"
              variant="ghost"
              className="rounded-xl text-red-400 hover:text-red-500 hover:bg-red-50 shrink-0"
              disabled={isClosing}
              onClick={() => close()}
            >
              {isClosing ? <Loader2 className="w-4 h-4 animate-spin" /> : <><X className="w-4 h-4 mr-1" />Encerrar</>}
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-3 mb-4">
          {ann.vehicleType && (
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100">
              <Truck className="w-3.5 h-3.5 text-primary" />
              {ann.vehicleType}
            </div>
          )}
          {ann.weight && (
            <div className="text-sm text-muted-foreground bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100">
              {ann.weight.toLocaleString("pt-BR")} kg
            </div>
          )}
          {ann.freightValue && (
            <div className="font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-100 text-sm">
              {formatCurrency(ann.freightValue)}
            </div>
          )}
        </div>

        {ann.notes && (
          <p className="text-sm text-muted-foreground mb-4 bg-slate-50 rounded-xl p-3 border border-slate-100 line-clamp-2">{ann.notes}</p>
        )}

        {/* Expand to see interests */}
        <button
          onClick={() => setExpanded(prev => !prev)}
          className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-primary/5 hover:bg-primary/10 border border-primary/10 transition-colors"
        >
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <Users className="w-4 h-4" />
            Motoristas Interessados
          </div>
          {expanded ? <ChevronUp className="w-4 h-4 text-primary" /> : <ChevronDown className="w-4 h-4 text-primary" />}
        </button>

        {expanded && (
          <div className="mt-4">
            <InterestsList
              announcementId={ann.id}
              origin={ann.origin}
              destination={ann.destination}
              freightValue={ann.freightValue}
            />
          </div>
        )}
      </div>
    </Card>
  );
}

export default function MyAnnouncements() {
  const { data: announcements = [], isLoading } = useQuery({
    queryKey: ["/api/freight-announcements/my"],
    queryFn: fetchMyAnnouncements,
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-display font-bold text-foreground">Meus Anúncios</h1>
        <p className="text-muted-foreground mt-2 text-lg">
          Gerencie os fretes anunciados no portal de motoristas e converse com os interessados.
        </p>
      </div>

      {isLoading ? (
        <div className="h-[40vh] flex items-center justify-center">
          <Loader2 className="w-10 h-10 animate-spin text-primary" />
        </div>
      ) : announcements.length === 0 ? (
        <Card className="py-24 bg-slate-50/50 border-dashed rounded-3xl">
          <div className="text-center text-slate-500">
            <div className="w-24 h-24 bg-white shadow-sm border border-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <Megaphone className="w-10 h-10 text-primary/40" />
            </div>
            <h3 className="text-2xl font-display font-bold text-foreground mb-2">Nenhum anúncio criado</h3>
            <p className="text-lg max-w-md mx-auto">
              Após fechar uma proposta com um embarcador, acesse "Minhas Propostas" e clique em "Anunciar Frete".
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {announcements.map((ann: any) => (
            <AnnouncementCard key={ann.id} ann={ann} />
          ))}
        </div>
      )}
    </div>
  );
}
