import { useState } from "react";
import { useGetMyProposals } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, FileText, ArrowRight, Truck, MessageSquare, UserPlus, Search, Check, X, Megaphone } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChatModal } from "@/components/ui/chat-modal";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

// Modal para atribuir motorista
function AssignMotoristaModal({
  open,
  onOpenChange,
  proposal,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  proposal: any;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<any>(null);
  const [value, setValue] = useState(proposal?.value?.toString() ?? "");
  const [message, setMessage] = useState("");

  const { data: motoristas = [], isLoading } = useQuery({
    queryKey: ["/api/assignments/motoristas"],
    queryFn: async () => {
      const res = await fetch("/api/assignments/motoristas", { headers: getAuthOptions().headers });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: open,
  });

  const { mutate: assign, isPending } = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthOptions().headers },
        body: JSON.stringify({
          cargoId: proposal.cargoId,
          proposalId: proposal.id,
          motoristaId: selected.id,
          value: value ? parseFloat(value) : undefined,
          message: message || undefined,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Motorista atribuído!", description: `${selected.name} foi notificado sobre a atribuição.` });
      queryClient.invalidateQueries({ queryKey: ["/api/assignments"] });
      onOpenChange(false);
      setSelected(null);
      setMessage("");
    },
    onError: (err: any) => {
      toast({ title: "Erro ao atribuir motorista", description: err.message, variant: "destructive" });
    },
  });

  const filtered = motoristas.filter((m: any) =>
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    m.city?.toLowerCase().includes(search.toLowerCase()) ||
    m.vehicleType?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] rounded-3xl p-0 overflow-hidden">
        <div className="bg-primary px-6 py-5">
          <DialogHeader>
            <DialogTitle className="text-white font-display text-xl flex items-center gap-2">
              <UserPlus className="w-5 h-5" /> Atribuir Motorista
            </DialogTitle>
            <p className="text-primary-foreground/70 text-sm mt-1">
              Carga: <span className="font-semibold text-white">{proposal?.cargoTitle}</span>
            </p>
          </DialogHeader>
        </div>

        <div className="p-6 space-y-5">
          {/* Valor do frete para o motorista */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">Valor para o Motorista (R$)</label>
            <input
              type="number"
              value={value}
              onChange={e => setValue(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-input bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              placeholder="Ex: 3500.00"
            />
          </div>

          {/* Mensagem */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">Mensagem (opcional)</label>
            <textarea
              value={message}
              onChange={e => setMessage(e.target.value)}
              rows={2}
              className="w-full px-4 py-3 rounded-xl border border-input bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
              placeholder="Detalhes da entrega, instrução especial..."
            />
          </div>

          {/* Busca de motoristas */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">Selecionar Motorista</label>
            <div className="relative mb-3">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-input bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                placeholder="Buscar por nome, cidade ou veículo..."
              />
            </div>

            {isLoading ? (
              <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-6 text-slate-400 text-sm">Nenhum motorista encontrado</div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {filtered.map((m: any) => (
                  <div
                    key={m.id}
                    onClick={() => setSelected(selected?.id === m.id ? null : m)}
                    className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                      selected?.id === m.id ? "border-primary bg-primary/5" : "border-slate-100 hover:border-primary/30"
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600">
                      {m.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-sm text-foreground">{m.name}</p>
                      <p className="text-xs text-slate-500">
                        {m.vehicleType && <span>{m.vehicleType}</span>}
                        {m.city && m.state && <span> · {m.city}/{m.state}</span>}
                      </p>
                    </div>
                    {selected?.id === m.id && <Check className="w-5 h-5 text-primary shrink-0" />}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1 rounded-xl" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              className="flex-1 rounded-xl shadow-lg shadow-primary/20"
              disabled={!selected || isPending}
              onClick={() => assign()}
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><UserPlus className="w-4 h-4 mr-2" />Atribuir</>}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Modal para anunciar frete para motoristas
function AnnounceFreightModal({ open, onOpenChange, proposal }: { open: boolean; onOpenChange: (v: boolean) => void; proposal: any }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [freightValue, setFreightValue] = useState(proposal?.value?.toString() ?? "");
  const [vehicleType, setVehicleType] = useState("");
  const [weight, setWeight] = useState("");
  const [notes, setNotes] = useState("");

  const { mutate: announce, isPending } = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/freight-announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthOptions().headers },
        body: JSON.stringify({
          proposalId: proposal.id,
          cargoId: proposal.cargoId,
          origin: proposal.cargoOrigin,
          destination: proposal.cargoDestination,
          vehicleType: vehicleType || undefined,
          weight: weight ? parseFloat(weight) : undefined,
          freightValue: freightValue ? parseFloat(freightValue) : undefined,
          notes: notes || undefined,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Frete anunciado!", description: "Motoristas já podem ver e demonstrar interesse no seu frete." });
      queryClient.invalidateQueries({ queryKey: ["/api/freight-announcements/my"] });
      onOpenChange(false);
    },
    onError: (err: any) => {
      toast({ title: "Erro ao anunciar", description: err.message, variant: "destructive" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] rounded-3xl p-0 overflow-hidden">
        <div className="bg-emerald-600 px-6 py-5">
          <DialogHeader>
            <DialogTitle className="text-white font-display text-xl flex items-center gap-2">
              <Megaphone className="w-5 h-5" /> Anunciar Frete para Motoristas
            </DialogTitle>
            <p className="text-white/70 text-sm mt-1">
              {proposal?.cargoOrigin} → {proposal?.cargoDestination}
            </p>
          </DialogHeader>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">Valor Oferecido ao Motorista (R$)</label>
            <input type="number" value={freightValue} onChange={e => setFreightValue(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-input bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              placeholder="Ex: 3500.00" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Tipo de Veículo</label>
              <input type="text" value={vehicleType} onChange={e => setVehicleType(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-input bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                placeholder="Ex: Carreteiro" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Peso (kg)</label>
              <input type="number" value={weight} onChange={e => setWeight(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-input bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                placeholder="Ex: 5000" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">Observações</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
              className="w-full px-4 py-3 rounded-xl border border-input bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 resize-none"
              placeholder="Detalhes da carga, requisitos especiais, horário de coleta..." />
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1 rounded-xl" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20"
              disabled={isPending}
              onClick={() => announce()}
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Megaphone className="w-4 h-4 mr-2" />Publicar Anúncio</>}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function MyProposals() {
  const { user } = useAuth();
  const { data: proposals, isLoading } = useGetMyProposals({ request: getAuthOptions() });
  const [chatProposal, setChatProposal] = useState<{ id: string; cargoTitle: string; cargoOrigin: string; cargoDestination: string; value: number } | null>(null);
  const [assignProposal, setAssignProposal] = useState<any | null>(null);
  const [announceProposal, setAnnounceProposal] = useState<any | null>(null);

  if (isLoading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <Loader2 className="w-12 h-12 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-display font-bold text-foreground">Minhas Propostas</h1>
        <p className="text-muted-foreground mt-2 text-lg">
          Acompanhe suas propostas enviadas a embarcadores e negocie diretamente.
        </p>
      </div>

      {(!proposals || proposals.length === 0) ? (
        <Card className="py-24 bg-slate-50/50 border-dashed rounded-3xl">
          <div className="text-center text-slate-500">
            <div className="w-24 h-24 bg-white shadow-sm border border-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <FileText className="w-10 h-10 text-primary/40" />
            </div>
            <h3 className="text-2xl font-display font-bold text-foreground mb-2">Nenhuma proposta enviada</h3>
            <p className="text-lg max-w-md mx-auto mb-8">Busque cargas disponíveis e faça suas ofertas para começar.</p>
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
                  {proposal.status === "accepted" && <Badge variant="success" className="border-none px-3 py-1 font-bold">Lance Aceito!</Badge>}
                  {proposal.status === "rejected" && <Badge variant="destructive" className="border-none px-3 py-1 font-bold">Recusada</Badge>}
                  <span className="text-xs font-semibold text-slate-400 bg-white px-2 py-1 rounded border border-slate-100">
                    {format(new Date(proposal.createdAt), "dd MMM", { locale: ptBR })}
                  </span>
                </div>
                <h3 className="font-display font-bold text-xl text-foreground mb-5 line-clamp-2">{proposal.cargoTitle}</h3>
                <div className="flex items-center gap-3 text-sm text-slate-600 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                  <span className="truncate flex-1 font-bold">{proposal.cargoOrigin}</span>
                  <ArrowRight className="w-5 h-5 text-slate-300 shrink-0" />
                  <span className="truncate flex-1 font-bold text-right">{proposal.cargoDestination}</span>
                </div>
              </div>

              <div className="p-6 bg-white border-t border-slate-100">
                <div className="flex justify-between items-end mb-4">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400 tracking-wider mb-1">Seu Lance</p>
                    <p className="font-display font-bold text-3xl text-foreground">{formatCurrency(proposal.value)}</p>
                  </div>
                  <div className="w-12 h-12 bg-primary/5 rounded-2xl flex items-center justify-center">
                    <Truck className="w-6 h-6 text-primary" />
                  </div>
                </div>

                {/* Botão de chat com embarcador */}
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
                  Chat com Embarcador
                </Button>

                {/* Lance aceito: botões para atribuir motorista ou anunciar frete */}
                {proposal.status === "accepted" && (
                  <>
                    <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-100 text-sm text-emerald-800 font-bold flex items-center gap-2 mb-3">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      Proposta aceita! Agora atribua um motorista.
                    </div>
                    <Button
                      className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20 mb-2"
                      onClick={() => setAssignProposal(proposal)}
                    >
                      <UserPlus className="w-4 h-4 mr-2" />
                      Atribuir Motorista Diretamente
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full rounded-xl border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                      onClick={() => setAnnounceProposal(proposal)}
                    >
                      <Megaphone className="w-4 h-4 mr-2" />
                      Anunciar no Portal de Motoristas
                    </Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Chat Modal: transportadora ↔ embarcador */}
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
          chatLabel="Negociação"
        />
      )}

      {/* Modal para atribuir motorista */}
      {assignProposal && (
        <AssignMotoristaModal
          open={!!assignProposal}
          onOpenChange={(v) => !v && setAssignProposal(null)}
          proposal={assignProposal}
        />
      )}

      {/* Modal para anunciar frete */}
      {announceProposal && (
        <AnnounceFreightModal
          open={!!announceProposal}
          onOpenChange={(v) => !v && setAnnounceProposal(null)}
          proposal={announceProposal}
        />
      )}
    </div>
  );
}
