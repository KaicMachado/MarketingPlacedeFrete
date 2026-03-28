import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { getAuthOptions, formatCurrency, formatWeight } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, SlidersHorizontal, X, Truck, MapPin, Scale, DollarSign,
  Zap, Heart, Loader2, PackageOpen, ArrowRight, RotateCcw, CheckCircle2,
  Shield, CalendarDays, ChevronDown, MessageSquare, Star, Clock, Filter,
  Package, Eye, Send, TrendingDown, TrendingUp, AlertCircle, BadgeCheck,
  Navigation, Users,
} from "lucide-react";

const VEHICLE_TYPES = [
  "VUC","Toco","Truck (3 eixos)","Bitruck","Carreta","Carreta LS",
  "Bi-trem","Vanderleia","Romeu e Julieta","Van / Utilitário","Moto",
];

const BODY_TYPES = [
  "Aberta","Fechada / Baú","Graneleiro","Frigorífico / Refrigerado",
  "Sider","Porta-Container","Tanque","Plataforma / Prancha",
  "Caçamba","Cegonha","Florestal","Minério","Dolly","Reboque",
  "Bicaçamba","Poliguindaste","Grade Baixa","Furgão",
];

const ESTADOS = [
  "AC","AL","AM","AP","BA","CE","DF","ES","GO","MA",
  "MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN",
  "RO","RR","RS","SC","SE","SP","TO",
];

const SORT_OPTIONS = [
  { value: "newest", label: "Mais Recentes" },
  { value: "oldest", label: "Mais Antigos" },
  { value: "lowest_price", label: "Menor Valor" },
  { value: "highest_price", label: "Maior Valor" },
  { value: "heaviest", label: "Maior Peso" },
  { value: "most_proposals", label: "Mais Propostas" },
];

function ChipFilter({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cn(
      "px-3 py-1.5 rounded-xl border text-xs font-bold transition-all whitespace-nowrap",
      active ? "border-primary bg-primary text-white shadow-sm" : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
    )}>{label}</button>
  );
}

function FilterSelect({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div>
      <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1.5">{label}</p>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-full h-9 px-3 rounded-xl border border-border bg-background text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition">
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

interface CargoDetail {
  id: string; title: string; origin: string; destination: string;
  weight: number; value: number; vehicleType?: string; bodyType?: string;
  description?: string; isUrgent: number; isTrackable: number;
  freightNegotiable: number; pickupDate?: string; deliveryDate?: string;
  status: string; shipperId: string; shipperName?: string;
  proposalCount: number; createdAt: string;
}

function formatDate(d?: string | null) {
  if (!d) return null;
  try { return new Date(d).toLocaleDateString("pt-BR"); } catch { return d; }
}

function CargoCard({ cargo, onOpen, onFav, isFav, favPending, canFavorite }: {
  cargo: CargoDetail; onOpen: () => void; onFav: (e: React.MouseEvent) => void;
  isFav: boolean; favPending: boolean; canFavorite: boolean;
}) {
  const isNeg = cargo.freightNegotiable === 1;
  const isUrgent = cargo.isUrgent === 1;
  const isTrack = cargo.isTrackable === 1;

  return (
    <motion.div
      layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}
      onClick={onOpen}
      className={cn(
        "group bg-card border rounded-3xl overflow-hidden cursor-pointer flex flex-col hover:shadow-xl hover:shadow-primary/8 hover:-translate-y-0.5 transition-all duration-200",
        isUrgent ? "border-amber-300 ring-1 ring-amber-200" : "border-border",
      )}>

      {/* Top strip */}
      <div className="px-5 pt-5 pb-4 border-b border-border/50 bg-gradient-to-br from-slate-50/80 to-white flex-1">
        {/* Badges row */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-blue-600 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-full">Disponível</span>
            {isUrgent && (
              <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full flex items-center gap-1">
                <Zap className="w-3 h-3 fill-amber-500" /> Urgente
              </span>
            )}
            {isNeg && (
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">A Combinar</span>
            )}
            {isTrack && (
              <span className="text-xs font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-1 rounded-full flex items-center gap-1">
                <BadgeCheck className="w-3 h-3" /> Rastreável
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] text-muted-foreground font-medium">
              {new Date(cargo.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
            </span>
            {canFavorite && (
              <button onClick={onFav} disabled={favPending}
                className={cn("w-7 h-7 rounded-lg flex items-center justify-center border transition-all",
                  isFav ? "bg-red-50 border-red-200 text-red-500" : "bg-white border-border text-muted-foreground/50 hover:text-red-400 hover:border-red-200")}>
                {favPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Heart className={cn("w-3 h-3", isFav && "fill-red-500")} />}
              </button>
            )}
          </div>
        </div>

        {/* Title */}
        <h3 className="font-display font-bold text-base text-foreground line-clamp-2 mb-3 group-hover:text-primary transition-colors">{cargo.title}</h3>

        {/* Chips: vehicle + body */}
        {(cargo.vehicleType || cargo.bodyType) && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {cargo.vehicleType && (
              <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-1 rounded-lg">
                <Truck className="w-3 h-3" /> {cargo.vehicleType}
              </span>
            )}
            {cargo.bodyType && (
              <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-1 rounded-lg">
                <Package className="w-3 h-3" /> {cargo.bodyType}
              </span>
            )}
          </div>
        )}

        {/* Route */}
        <div className="bg-white rounded-2xl px-4 py-3 border border-slate-100 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex flex-col items-center">
              <div className="w-2.5 h-2.5 rounded-full bg-slate-300 ring-2 ring-slate-100" />
              <div className="w-px h-6 bg-slate-200 my-0.5" />
              <div className="w-2.5 h-2.5 rounded-full bg-primary ring-2 ring-primary/20" />
            </div>
            <div className="flex-1 min-w-0 space-y-2.5">
              <div>
                <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">Origem</p>
                <p className="text-xs font-bold text-foreground truncate">{cargo.origin}</p>
              </div>
              <div>
                <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">Destino</p>
                <p className="text-xs font-bold text-foreground truncate">{cargo.destination}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom */}
      <div className="px-5 py-4 bg-white flex items-center justify-between">
        <div>
          <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Peso</p>
          <div className="flex items-center gap-1 text-slate-700">
            <Scale className="w-3.5 h-3.5 text-primary" />
            <span className="text-sm font-bold">{formatWeight(cargo.weight)}</span>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Valor</p>
          {isNeg && cargo.value === 0 ? (
            <span className="text-sm font-bold text-emerald-600">A Combinar</span>
          ) : (
            <div className="flex items-center gap-0.5 text-emerald-600 justify-end">
              <DollarSign className="w-4 h-4" />
              <span className="text-base font-display font-bold">{formatCurrency(cargo.value).replace("R$", "").trim()}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 text-muted-foreground/70">
          <MessageSquare className="w-3.5 h-3.5" />
          <span className="text-xs font-semibold">{cargo.proposalCount}</span>
        </div>
      </div>
    </motion.div>
  );
}

function CargoDetailDrawer({ cargo, onClose, canPropose, token }: {
  cargo: CargoDetail; onClose: () => void; canPropose: boolean; token: string | null;
}) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [value, setValue] = useState(cargo.value > 0 ? String(cargo.value) : "");
  const [message, setMessage] = useState("");
  const isNeg = cargo.freightNegotiable === 1;

  const proposeMut = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(getAuthOptions(token).headers) },
        body: JSON.stringify({ cargoId: cargo.id, value: Number(value), message }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.message || "Erro ao enviar proposta"); }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Proposta enviada!", description: "Aguarde a resposta do embarcador." });
      qc.invalidateQueries({ queryKey: ["cargos"] });
      onClose();
    },
    onError: (e: any) => toast({ title: "Erro", description: e.message, variant: "destructive" }),
  });

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        className="w-full max-w-md bg-card border-l border-border shadow-2xl overflow-y-auto flex flex-col">

        {/* Header */}
        <div className="sticky top-0 bg-card/95 backdrop-blur border-b border-border px-6 py-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
              <Truck className="w-4 h-4 text-primary" />
            </div>
            <span className="font-display font-bold text-base text-foreground">Detalhe da Carga</span>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-xl border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-primary/30 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 flex-1">
          {/* Title + badges */}
          <div>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {cargo.isUrgent === 1 && (
                <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full flex items-center gap-1">
                  <Zap className="w-3 h-3 fill-amber-500" /> Urgente
                </span>
              )}
              {cargo.freightNegotiable === 1 && (
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">A Combinar</span>
              )}
              {cargo.isTrackable === 1 && (
                <span className="text-xs font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-1 rounded-full flex items-center gap-1">
                  <BadgeCheck className="w-3 h-3" /> Rastreável
                </span>
              )}
            </div>
            <h2 className="font-display text-xl font-bold text-foreground">{cargo.title}</h2>
            {cargo.description && <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">{cargo.description}</p>}
          </div>

          {/* Route */}
          <div className="bg-muted/40 rounded-2xl p-4 border border-border">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5" /> Rota de Transporte
            </p>
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-center">
                <div className="w-3 h-3 rounded-full bg-slate-300 ring-4 ring-slate-100" />
                <div className="w-px h-8 bg-slate-200 my-1" />
                <div className="w-3 h-3 rounded-full bg-primary ring-4 ring-primary/20" />
              </div>
              <div className="flex-1 space-y-3">
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Origem</p>
                  <p className="font-bold text-sm text-foreground">{cargo.origin}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Destino</p>
                  <p className="font-bold text-sm text-foreground">{cargo.destination}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Info grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-muted/40 rounded-2xl p-4 border border-border">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Peso</p>
              <div className="flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-primary" />
                <span className="font-bold text-sm">{formatWeight(cargo.weight)}</span>
              </div>
            </div>
            <div className="bg-muted/40 rounded-2xl p-4 border border-border">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Valor Postado</p>
              <div className="flex items-center gap-1">
                <DollarSign className="w-4 h-4 text-emerald-500" />
                <span className="font-bold text-sm text-emerald-600">
                  {isNeg && cargo.value === 0 ? "A Combinar" : formatCurrency(cargo.value)}
                </span>
              </div>
            </div>
            {cargo.vehicleType && (
              <div className="bg-muted/40 rounded-2xl p-4 border border-border">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Veículo</p>
                <div className="flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-primary" />
                  <span className="font-bold text-sm">{cargo.vehicleType}</span>
                </div>
              </div>
            )}
            {cargo.bodyType && (
              <div className="bg-muted/40 rounded-2xl p-4 border border-border">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Carroceria</p>
                <div className="flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-primary" />
                  <span className="font-bold text-sm">{cargo.bodyType}</span>
                </div>
              </div>
            )}
            {cargo.pickupDate && (
              <div className="bg-muted/40 rounded-2xl p-4 border border-border">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Coleta</p>
                <div className="flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-primary" />
                  <span className="font-bold text-sm">{formatDate(cargo.pickupDate)}</span>
                </div>
              </div>
            )}
            {cargo.deliveryDate && (
              <div className="bg-muted/40 rounded-2xl p-4 border border-border">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Entrega</p>
                <div className="flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-primary" />
                  <span className="font-bold text-sm">{formatDate(cargo.deliveryDate)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Embarcador */}
          {cargo.shipperName && (
            <div className="flex items-center gap-3 bg-blue-50 border border-blue-100 rounded-2xl p-4">
              <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
                <span className="font-bold text-blue-600 text-sm">{cargo.shipperName.charAt(0).toUpperCase()}</span>
              </div>
              <div>
                <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">Embarcador</p>
                <p className="font-bold text-sm text-blue-800">{cargo.shipperName}</p>
              </div>
              <div className="ml-auto text-[10px] font-semibold text-blue-500 flex items-center gap-1">
                <MessageSquare className="w-3 h-3" /> {cargo.proposalCount} proposta{cargo.proposalCount !== 1 ? "s" : ""}
              </div>
            </div>
          )}

          {/* Proposal form */}
          {canPropose && (
            <div className="bg-primary/5 border border-primary/20 rounded-2xl p-5 space-y-4">
              <p className="font-display font-bold text-sm text-foreground flex items-center gap-2">
                <Send className="w-4 h-4 text-primary" /> Enviar sua Proposta
              </p>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1.5">
                  {isNeg ? "Seu Valor (R$)" : "Seu Lance (R$)"}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-sm font-bold text-muted-foreground">R$</span>
                  <input
                    type="number" step="0.01" value={value} onChange={e => setValue(e.target.value)}
                    placeholder="0,00"
                    className="w-full pl-10 pr-4 h-10 rounded-xl border border-border bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition" />
                </div>
                {cargo.value > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">Valor original: <strong>{formatCurrency(cargo.value)}</strong></p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1.5">Mensagem (Opcional)</label>
                <textarea value={message} onChange={e => setMessage(e.target.value)} rows={3}
                  placeholder="Ex: Tenho caminhão baú disponível nesta região, posso coletar amanhã..."
                  className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition" />
              </div>
              <button
                onClick={() => proposeMut.mutate()}
                disabled={proposeMut.isPending || !value || Number(value) <= 0}
                className="w-full h-11 flex items-center justify-center gap-2 bg-primary text-white rounded-xl font-bold text-sm hover:bg-primary/90 transition shadow-lg shadow-primary/20 disabled:opacity-60 disabled:cursor-not-allowed">
                {proposeMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Confirmar Proposta
              </button>
            </div>
          )}

          {!canPropose && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center">
              <AlertCircle className="w-5 h-5 text-amber-500 mx-auto mb-1" />
              <p className="text-sm font-semibold text-amber-800">Apenas transportadoras podem enviar propostas</p>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default function CargosList() {
  const { user, token } = useAuth();
  const { toast } = useToast();
  const canPropose = user?.role === "transportadora";
  const canFavorite = user?.role === "transportadora" || user?.role === "motorista";

  // Filters state
  const [search, setSearch] = useState("");
  const [filterVehicle, setFilterVehicle] = useState("");
  const [filterBody, setFilterBody] = useState("");
  const [filterOriginState, setFilterOriginState] = useState("");
  const [filterDestState, setFilterDestState] = useState("");
  const [filterNegotiable, setFilterNegotiable] = useState(false);
  const [filterUrgent, setFilterUrgent] = useState(false);
  const [sortBy, setSortBy] = useState("newest");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCargo, setSelectedCargo] = useState<CargoDetail | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [togglingFav, setTogglingFav] = useState<string | null>(null);

  // Load cargos
  const { data: cargos = [], isLoading, refetch } = useQuery<CargoDetail[]>({
    queryKey: ["cargos"],
    queryFn: async () => {
      const res = await fetch("/api/cargos?status=open", getAuthOptions(token));
      if (!res.ok) throw new Error("Erro ao carregar fretes");
      return res.json();
    },
    refetchInterval: 30000,
  });

  // Load favorites
  useEffect(() => {
    if (!canFavorite || !token) return;
    fetch("/api/favorites/ids", { headers: getAuthOptions(token).headers })
      .then(r => r.ok ? r.json() : [])
      .then((ids: string[]) => setFavoriteIds(new Set(ids)))
      .catch(() => {});
  }, [canFavorite, token]);

  const toggleFavorite = useCallback(async (cargoId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token || togglingFav) return;
    setTogglingFav(cargoId);
    try {
      const res = await fetch(`/api/favorites/${cargoId}/toggle`, {
        method: "POST", headers: getAuthOptions(token).headers,
      });
      if (res.ok) {
        const data = await res.json();
        setFavoriteIds(prev => {
          const next = new Set(prev);
          data.favorited ? next.add(cargoId) : next.delete(cargoId);
          return next;
        });
        toast({ title: data.favorited ? "Adicionado aos favoritos" : "Removido dos favoritos" });
      }
    } catch {} finally { setTogglingFav(null); }
  }, [token, togglingFav, toast]);

  const hasFilters = !!(search || filterVehicle || filterBody || filterOriginState || filterDestState || filterNegotiable || filterUrgent);

  const clearFilters = () => {
    setSearch(""); setFilterVehicle(""); setFilterBody("");
    setFilterOriginState(""); setFilterDestState("");
    setFilterNegotiable(false); setFilterUrgent(false);
  };

  const filtered = useMemo(() => {
    let list = [...cargos];
    const term = search.toLowerCase().trim();
    if (term) list = list.filter(c =>
      c.title.toLowerCase().includes(term) ||
      c.origin.toLowerCase().includes(term) ||
      c.destination.toLowerCase().includes(term),
    );
    if (filterVehicle) list = list.filter(c => c.vehicleType === filterVehicle);
    if (filterBody) list = list.filter(c => c.bodyType === filterBody);
    if (filterOriginState) list = list.filter(c => c.origin.toUpperCase().includes(filterOriginState));
    if (filterDestState) list = list.filter(c => c.destination.toUpperCase().includes(filterDestState));
    if (filterNegotiable) list = list.filter(c => c.freightNegotiable === 1);
    if (filterUrgent) list = list.filter(c => c.isUrgent === 1);

    switch (sortBy) {
      case "oldest": list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()); break;
      case "lowest_price": list.sort((a, b) => a.value - b.value); break;
      case "highest_price": list.sort((a, b) => b.value - a.value); break;
      case "heaviest": list.sort((a, b) => b.weight - a.weight); break;
      case "most_proposals": list.sort((a, b) => (b.proposalCount ?? 0) - (a.proposalCount ?? 0)); break;
      default: list.sort((a, b) => {
        if (a.isUrgent !== b.isUrgent) return b.isUrgent - a.isUrgent;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    }
    return list;
  }, [cargos, search, filterVehicle, filterBody, filterOriginState, filterDestState, filterNegotiable, filterUrgent, sortBy]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">Buscar Fretes</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isLoading ? "Carregando..." : `${cargos.length} frete${cargos.length !== 1 ? "s" : ""} disponível${cargos.length !== 1 ? "s" : ""} no mercado`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => refetch()} title="Atualizar"
            className="w-9 h-9 rounded-xl border border-border flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/30 transition">
            <RotateCcw className="w-4 h-4" />
          </button>
          <select value={sortBy} onChange={e => setSortBy(e.target.value)}
            className="h-9 px-3 rounded-xl border border-border bg-background text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 transition">
            {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {/* Search + filter toggle */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por título, cidade, estado..."
            className="w-full h-10 pl-9 pr-9 rounded-xl border border-border bg-background text-sm font-medium text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition" />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button onClick={() => setShowFilters(v => !v)}
          className={cn("flex items-center gap-2 h-10 px-4 rounded-xl border font-semibold text-sm transition",
            showFilters || hasFilters ? "border-primary bg-primary/5 text-primary" : "border-border text-muted-foreground hover:text-foreground hover:border-primary/30")}>
          <Filter className="w-4 h-4" />
          Filtros
          {hasFilters && <span className="w-2 h-2 rounded-full bg-primary" />}
        </button>
        {hasFilters && (
          <button onClick={clearFilters}
            className="flex items-center gap-1.5 h-10 px-3 rounded-xl border border-red-200 text-red-500 text-xs font-bold hover:bg-red-50 transition">
            <X className="w-3 h-3" /> Limpar
          </button>
        )}
      </div>

      {/* Filter panel */}
      <AnimatePresence>
        {showFilters && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden">
            <div className="bg-card border border-border rounded-2xl p-5 space-y-5">
              {/* Região */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FilterSelect label="Estado de Origem" value={filterOriginState}
                  onChange={setFilterOriginState}
                  options={[{ value: "", label: "Todos os estados" }, ...ESTADOS.map(e => ({ value: e, label: e }))]} />
                <FilterSelect label="Estado de Destino" value={filterDestState}
                  onChange={setFilterDestState}
                  options={[{ value: "", label: "Todos os estados" }, ...ESTADOS.map(e => ({ value: e, label: e }))]} />
              </div>

              {/* Tipo de veículo */}
              <div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2">Tipo de Veículo</p>
                <div className="flex flex-wrap gap-2">
                  <ChipFilter label="Todos" active={filterVehicle === ""} onClick={() => setFilterVehicle("")} />
                  {VEHICLE_TYPES.map(v => (
                    <ChipFilter key={v} label={v} active={filterVehicle === v} onClick={() => setFilterVehicle(filterVehicle === v ? "" : v)} />
                  ))}
                </div>
              </div>

              {/* Tipo de carroceria */}
              <div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2">Tipo de Carroceria</p>
                <div className="flex flex-wrap gap-2">
                  <ChipFilter label="Todas" active={filterBody === ""} onClick={() => setFilterBody("")} />
                  {BODY_TYPES.map(b => (
                    <ChipFilter key={b} label={b} active={filterBody === b} onClick={() => setFilterBody(filterBody === b ? "" : b)} />
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="flex flex-wrap gap-3">
                <button onClick={() => setFilterNegotiable(v => !v)}
                  className={cn("flex items-center gap-2 px-4 py-2 rounded-xl border-2 text-sm font-bold transition",
                    filterNegotiable ? "border-emerald-400 bg-emerald-50 text-emerald-700" : "border-border text-muted-foreground hover:border-emerald-300")}>
                  <DollarSign className={cn("w-4 h-4", filterNegotiable ? "text-emerald-500" : "text-muted-foreground/40")} />
                  Apenas "A Combinar"
                </button>
                <button onClick={() => setFilterUrgent(v => !v)}
                  className={cn("flex items-center gap-2 px-4 py-2 rounded-xl border-2 text-sm font-bold transition",
                    filterUrgent ? "border-amber-400 bg-amber-50 text-amber-700" : "border-border text-muted-foreground hover:border-amber-300")}>
                  <Zap className={cn("w-4 h-4", filterUrgent ? "text-amber-500 fill-amber-500" : "text-muted-foreground/40")} />
                  Apenas Urgentes
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results count */}
      {hasFilters && (
        <p className="text-sm text-muted-foreground">
          Mostrando <strong className="text-foreground">{filtered.length}</strong> de <strong className="text-foreground">{cargos.length}</strong> fretes
        </p>
      )}

      {/* Cargo grid */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <Loader2 className="w-10 h-10 animate-spin text-primary" />
          <p className="text-muted-foreground font-medium">Buscando fretes disponíveis...</p>
        </div>
      ) : cargos.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-3xl py-20 text-center">
          <PackageOpen className="w-14 h-14 text-muted-foreground/30 mx-auto mb-4" />
          <h3 className="font-display text-xl font-bold text-foreground">Nenhum frete disponível</h3>
          <p className="text-muted-foreground text-sm mt-1 max-w-sm mx-auto">
            Os embarcadores publicam novos fretes constantemente. Volte em breve ou aguarde a notificação.
          </p>
          <button onClick={() => refetch()} className="mt-4 flex items-center gap-2 mx-auto bg-primary text-white px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-primary/90 transition">
            <RotateCcw className="w-4 h-4" /> Atualizar
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-3xl py-20 text-center">
          <Search className="w-14 h-14 text-muted-foreground/30 mx-auto mb-4" />
          <h3 className="font-display text-xl font-bold text-foreground">Nenhum frete encontrado</h3>
          <p className="text-muted-foreground text-sm mt-1">Tente outros filtros ou limpe a busca.</p>
          <button onClick={clearFilters} className="mt-4 flex items-center gap-2 mx-auto border border-border text-muted-foreground px-5 py-2.5 rounded-xl font-semibold text-sm hover:text-foreground transition">
            <X className="w-4 h-4" /> Limpar filtros
          </button>
        </div>
      ) : (
        <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          <AnimatePresence mode="popLayout">
            {filtered.map(cargo => (
              <CargoCard
                key={cargo.id}
                cargo={cargo}
                onOpen={() => setSelectedCargo(cargo)}
                onFav={(e) => toggleFavorite(cargo.id, e)}
                isFav={favoriteIds.has(cargo.id)}
                favPending={togglingFav === cargo.id}
                canFavorite={canFavorite}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Detail drawer */}
      <AnimatePresence>
        {selectedCargo && (
          <CargoDetailDrawer
            cargo={selectedCargo}
            onClose={() => setSelectedCargo(null)}
            canPropose={canPropose}
            token={token}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
