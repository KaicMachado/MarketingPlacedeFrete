import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/auth-context";
import { getAuthOptions } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeftRight, Plus, Truck, Package, MapPin, Calendar, Weight,
  Phone, Building2, Loader2, Trash2, CheckCircle2, Clock, RotateCcw,
  ChevronRight, Zap, Globe, Users, Search, X, AlertTriangle,
} from "lucide-react";

const VEHICLE_TYPES = [
  "Moto", "VUC", "Van/Utilitário", "3/4", "Toco", "Truck",
  "Bitruck", "Carreta", "Carreta LS", "Vanderleia", "Bi-trem",
];

const BR_STATES = [
  "AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT",
  "PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO",
];

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  available: { label: "Disponível", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  matched:   { label: "Combinado",  color: "bg-blue-50 text-blue-700 border-blue-200" },
  completed: { label: "Concluído",  color: "bg-slate-100 text-slate-600 border-slate-200" },
  cancelled: { label: "Cancelado",  color: "bg-red-50 text-red-600 border-red-200" },
};

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_MAP[status] ?? STATUS_MAP.available;
  return <span className={cn("text-xs font-bold px-2.5 py-1 rounded-full border", s.color)}>{s.label}</span>;
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1">{children}</label>;
}

function InputField({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        "w-full h-10 px-3 rounded-xl border border-border bg-background text-sm font-medium",
        "text-foreground placeholder:text-muted-foreground/50 focus:outline-none",
        "focus:ring-2 focus:ring-primary/30 focus:border-primary transition",
        className,
      )}
    />
  );
}

function SelectField({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        "w-full h-10 px-3 rounded-xl border border-border bg-background text-sm font-medium",
        "focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition",
        className,
      )}
    >
      {children}
    </select>
  );
}

// ─── Formulário de nova rota ────────────────────────────────────────────────

interface RouteForm {
  origin: string; destination: string;
  departureDate: string; arrivalDate: string;
  vehicleType: string; vehicleCapacity: string; vehiclePlate: string;
  returnAvailable: boolean;
  returnOrigin: string; returnDestination: string;
  returnAvailableFrom: string; returnAvailableUntil: string;
  expectedReturnValue: string; returnNotes: string;
}

const emptyForm = (): RouteForm => ({
  origin: "", destination: "",
  departureDate: "", arrivalDate: "",
  vehicleType: "Carreta", vehicleCapacity: "", vehiclePlate: "",
  returnAvailable: true,
  returnOrigin: "", returnDestination: "",
  returnAvailableFrom: "", returnAvailableUntil: "",
  expectedReturnValue: "", returnNotes: "",
});

function RouteFormPanel({ onSubmit, onCancel, isPending }: {
  onSubmit: (f: RouteForm) => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  const [form, setForm] = useState(emptyForm);
  const set = (key: keyof RouteForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(p => ({ ...p, [key]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  const valid = form.origin && form.destination && form.vehicleType;

  return (
    <div className="bg-card border border-primary/30 rounded-3xl shadow-sm p-6 space-y-5">
      <h2 className="font-bold text-base text-foreground flex items-center gap-2">
        <Plus className="w-4 h-4 text-primary" /> Registrar Nova Rota
      </h2>

      {/* Rota principal */}
      <div>
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3">Rota Principal</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><FieldLabel>Origem *</FieldLabel><InputField value={form.origin} onChange={set("origin")} placeholder="Ex: São Paulo, SP" /></div>
          <div><FieldLabel>Destino *</FieldLabel><InputField value={form.destination} onChange={set("destination")} placeholder="Ex: Fortaleza, CE" /></div>
          <div><FieldLabel>Saída</FieldLabel><InputField type="date" value={form.departureDate} onChange={set("departureDate")} /></div>
          <div><FieldLabel>Chegada no Destino</FieldLabel><InputField type="date" value={form.arrivalDate} onChange={set("arrivalDate")} /></div>
        </div>
      </div>

      {/* Veículo */}
      <div>
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3">Veículo</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <FieldLabel>Tipo *</FieldLabel>
            <SelectField value={form.vehicleType} onChange={set("vehicleType")}>
              {VEHICLE_TYPES.map(v => <option key={v}>{v}</option>)}
            </SelectField>
          </div>
          <div><FieldLabel>Capacidade (ton)</FieldLabel><InputField type="number" value={form.vehicleCapacity} onChange={set("vehicleCapacity")} placeholder="Ex: 25" /></div>
          <div><FieldLabel>Placa</FieldLabel><InputField value={form.vehiclePlate} onChange={set("vehiclePlate")} placeholder="ABC-1234" /></div>
        </div>
      </div>

      {/* Retorno */}
      <div className="bg-indigo-50 rounded-2xl p-4 space-y-4">
        <div className="flex items-center gap-2">
          <input type="checkbox" checked={form.returnAvailable} onChange={set("returnAvailable")} id="ret-avail" className="w-4 h-4 accent-primary rounded" />
          <label htmlFor="ret-avail" className="text-sm font-bold text-indigo-800 cursor-pointer">Tenho retorno disponível (aceito carga no retorno)</label>
        </div>

        {form.returnAvailable && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Retorno: Origem</FieldLabel>
              <InputField value={form.returnOrigin || form.destination} onChange={set("returnOrigin")} placeholder="Geralmente = destino" />
            </div>
            <div>
              <FieldLabel>Retorno: Destino</FieldLabel>
              <InputField value={form.returnDestination || form.origin} onChange={set("returnDestination")} placeholder="Geralmente = origem" />
            </div>
            <div>
              <FieldLabel>Disponível a partir de</FieldLabel>
              <InputField type="date" value={form.returnAvailableFrom} onChange={set("returnAvailableFrom")} />
            </div>
            <div>
              <FieldLabel>Disponível até</FieldLabel>
              <InputField type="date" value={form.returnAvailableUntil} onChange={set("returnAvailableUntil")} />
            </div>
            <div>
              <FieldLabel>Valor esperado no retorno (R$)</FieldLabel>
              <InputField type="number" value={form.expectedReturnValue} onChange={set("expectedReturnValue")} placeholder="Opcional" />
            </div>
            <div>
              <FieldLabel>Tipos de carga aceitos</FieldLabel>
              <InputField value={form.returnNotes} onChange={set("returnNotes")} placeholder="Ex: Seco, refrigerado, granel..." />
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-3 pt-1">
        <Button onClick={() => onSubmit(form)} disabled={!valid || isPending} className="rounded-xl gap-2">
          {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Registrar Rota
        </Button>
        <Button variant="outline" className="rounded-xl" onClick={onCancel}>Cancelar</Button>
      </div>
    </div>
  );
}

// ─── Card de rota ────────────────────────────────────────────────────────────

function RouteCard({ route, onDelete, onComplete }: { route: any; onDelete: () => void; onComplete: () => void }) {
  return (
    <Card className="rounded-2xl border-border/60 shadow-sm hover:shadow-md transition-shadow">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 font-bold text-foreground text-sm">
              <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
              {route.origin}
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <div className="flex items-center gap-1.5 font-bold text-foreground text-sm">
              <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              {route.destination}
            </div>
          </div>
          <StatusBadge status={route.status} />
        </div>

        <div className="flex flex-wrap gap-3 mb-3">
          <span className="flex items-center gap-1 text-xs text-slate-500"><Truck className="w-3 h-3" />{route.vehicleType}</span>
          {route.vehicleCapacity && <span className="flex items-center gap-1 text-xs text-slate-500"><Weight className="w-3 h-3" />{route.vehicleCapacity}t</span>}
          {route.departureDate && <span className="flex items-center gap-1 text-xs text-slate-500"><Calendar className="w-3 h-3" />Saída: {new Date(route.departureDate + "T00:00:00").toLocaleDateString("pt-BR")}</span>}
          {route.arrivalDate && <span className="flex items-center gap-1 text-xs text-slate-500"><Clock className="w-3 h-3" />Chegada: {new Date(route.arrivalDate + "T00:00:00").toLocaleDateString("pt-BR")}</span>}
        </div>

        {route.returnAvailable ? (
          <div className="bg-indigo-50 rounded-xl p-3 mb-3">
            <p className="text-xs font-bold text-indigo-700 mb-1 flex items-center gap-1.5">
              <RotateCcw className="w-3 h-3" /> Retorno Disponível
            </p>
            <p className="text-xs text-indigo-600">
              {route.returnOrigin || route.destination} → {route.returnDestination || route.origin}
              {route.returnAvailableFrom && ` · A partir de ${new Date(route.returnAvailableFrom + "T00:00:00").toLocaleDateString("pt-BR")}`}
            </p>
            {route.expectedReturnValue && (
              <p className="text-xs text-indigo-600 mt-0.5">Valor esperado: R$ {Number(route.expectedReturnValue).toLocaleString("pt-BR")}</p>
            )}
            {route.returnNotes && <p className="text-xs text-indigo-500 mt-0.5 italic">{route.returnNotes}</p>}
          </div>
        ) : null}

        <div className="flex gap-2">
          {route.status === "available" && (
            <button onClick={onComplete}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100 transition">
              <CheckCircle2 className="w-3.5 h-3.5" /> Marcar concluída
            </button>
          )}
          <button onClick={() => { if (confirm("Remover esta rota?")) onDelete(); }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border text-slate-500 text-xs font-bold hover:text-red-500 hover:border-red-200 transition">
            <Trash2 className="w-3.5 h-3.5" /> Remover
          </button>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Card de match (cargo) ────────────────────────────────────────────────────

function CargoMatchCard({ cargo }: { cargo: any }) {
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
      <div className="flex items-start justify-between gap-2 flex-wrap mb-2">
        <p className="font-bold text-sm text-foreground">{cargo.title}</p>
        {cargo.isUrgent ? <span className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">🚨 Urgente</span> : null}
      </div>
      <div className="flex flex-wrap gap-3 mb-2">
        <span className="flex items-center gap-1 text-xs text-slate-600"><MapPin className="w-3 h-3 text-primary" />{cargo.origin} → {cargo.destination}</span>
        {cargo.weight && <span className="flex items-center gap-1 text-xs text-slate-600"><Weight className="w-3 h-3" />{cargo.weight}kg</span>}
        {cargo.vehicleType && <span className="flex items-center gap-1 text-xs text-slate-600"><Truck className="w-3 h-3" />{cargo.vehicleType}</span>}
        {cargo.pickupDate && <span className="flex items-center gap-1 text-xs text-slate-600"><Calendar className="w-3 h-3" />{cargo.pickupDate}</span>}
      </div>
      {(cargo.shipperCompany || cargo.shipperName) && (
        <p className="text-xs text-slate-500 flex items-center gap-1">
          <Building2 className="w-3 h-3" />{cargo.shipperCompany || cargo.shipperName}
        </p>
      )}
      {cargo.suggestedFreightValue && (
        <p className="text-xs font-bold text-emerald-700 mt-1">Valor sugerido: R$ {Number(cargo.suggestedFreightValue).toLocaleString("pt-BR")}</p>
      )}
      <Button size="sm" className="mt-3 rounded-xl h-8 text-xs" onClick={() => window.location.href = `/cargos`}>
        Ver carga completa
      </Button>
    </div>
  );
}

// ─── Card de match (transportadora parceira) ─────────────────────────────────

function CarrierMatchCard({ carrier }: { carrier: any }) {
  return (
    <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
      <p className="font-bold text-sm text-foreground mb-1">{carrier.company || carrier.name}</p>
      <div className="flex flex-wrap gap-3 mb-1">
        <span className="flex items-center gap-1 text-xs text-slate-600"><MapPin className="w-3 h-3 text-primary" />{carrier.origin} → {carrier.destination}</span>
        <span className="flex items-center gap-1 text-xs text-slate-600"><Truck className="w-3 h-3" />{carrier.vehicleType}</span>
        {carrier.vehicleCapacity && <span className="flex items-center gap-1 text-xs text-slate-600">{carrier.vehicleCapacity}t</span>}
      </div>
      {carrier.phone && (
        <a href={`tel:${carrier.phone}`} className="flex items-center gap-1 text-xs text-primary hover:underline mt-1">
          <Phone className="w-3 h-3" />{carrier.phone}
        </a>
      )}
    </div>
  );
}

// ─── Card do board público ────────────────────────────────────────────────────

function PublicReturnCard({ row }: { row: any }) {
  return (
    <Card className="rounded-2xl border-border/60 shadow-sm hover:shadow-md transition-shadow">
      <CardContent className="p-5">
        {/* Header */}
        <div className="flex items-start gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-black text-lg shrink-0">
            {(row.company ?? row.name ?? "?").charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-sm text-foreground">{row.company || row.name}</p>
            {row.company && <p className="text-xs text-slate-500">{row.name}</p>}
          </div>
          <span className="text-xs font-bold px-2 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
            {row.vehicleType}
          </span>
        </div>

        {/* Rota ida */}
        <div className="flex items-center gap-2 mb-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-semibold text-slate-700">{row.origin}</span>
            <span className="text-slate-400">→</span>
            <span className="font-semibold text-slate-700">{row.destination}</span>
          </div>
        </div>

        {/* Retorno */}
        <div className="bg-indigo-50 rounded-xl p-3 mb-3">
          <p className="text-xs font-bold text-indigo-700 mb-1 flex items-center gap-1.5">
            <RotateCcw className="w-3 h-3" /> Retorno disponível
          </p>
          <p className="text-xs text-indigo-700 font-semibold">
            {row.returnOrigin || row.destination} → {row.returnDestination || row.origin}
          </p>
          <div className="flex flex-wrap gap-2 mt-1.5">
            {row.returnAvailableFrom && (
              <span className="flex items-center gap-1 text-xs text-indigo-600">
                <Calendar className="w-3 h-3" />
                A partir de {new Date(row.returnAvailableFrom + "T00:00:00").toLocaleDateString("pt-BR")}
              </span>
            )}
            {row.vehicleCapacity && (
              <span className="flex items-center gap-1 text-xs text-indigo-600">
                <Weight className="w-3 h-3" />{row.vehicleCapacity}t disponível
              </span>
            )}
            {row.expectedReturnValue && (
              <span className="text-xs font-bold text-emerald-700">
                R$ {Number(row.expectedReturnValue).toLocaleString("pt-BR")}
              </span>
            )}
          </div>
          {row.returnNotes && <p className="text-xs text-indigo-500 mt-1.5 italic">{row.returnNotes}</p>}
        </div>

        {row.phone && (
          <a href={`tel:${row.phone}`} className="flex items-center gap-1 text-xs text-primary hover:underline">
            <Phone className="w-3 h-3" /> {row.phone}
          </a>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Página principal ────────────────────────────────────────────────────────

export default function FreteRetorno() {
  const { token, user } = useAuth() as any;
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"board" | "my-routes" | "matches">("board");
  const [showForm, setShowForm] = useState(false);
  const [filterOrigin, setFilterOrigin] = useState("");
  const [filterDest, setFilterDest] = useState("");

  const isCarrier = user?.role === "transportadora";

  const authOpts = useCallback(() => getAuthOptions(token), [token]);

  // Board público
  const boardQuery = useQuery<any[]>({
    queryKey: ["return-freight-board", filterOrigin, filterDest],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filterOrigin) params.set("originState", filterOrigin);
      if (filterDest) params.set("destinationState", filterDest);
      const res = await fetch(`/api/return-freight/board?${params}`, authOpts());
      return res.ok ? res.json() : [];
    },
  });

  // Minhas rotas
  const myRoutesQuery = useQuery<any[]>({
    queryKey: ["return-freight-my-routes"],
    queryFn: async () => {
      const res = await fetch("/api/return-freight/routes/my", authOpts());
      return res.ok ? res.json() : [];
    },
    enabled: isCarrier,
  });

  // Matches
  const matchesQuery = useQuery<any[]>({
    queryKey: ["return-freight-matches"],
    queryFn: async () => {
      const res = await fetch("/api/return-freight/routes/matches", authOpts());
      return res.ok ? res.json() : [];
    },
    enabled: isCarrier,
  });

  const registerMut = useMutation({
    mutationFn: async (body: any) => {
      const res = await fetch("/api/return-freight/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authOpts().headers },
        body: JSON.stringify(body),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.message || "Erro"); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["return-freight-my-routes"] });
      qc.invalidateQueries({ queryKey: ["return-freight-matches"] });
      qc.invalidateQueries({ queryKey: ["return-freight-board"] });
      setShowForm(false);
      toast({ title: "✅ Rota registrada!", description: "Vamos verificar matches de retorno para você automaticamente." });
    },
    onError: (e: any) => toast({ title: "Erro", description: e.message, variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      await fetch(`/api/return-freight/routes/${id}`, { method: "DELETE", headers: authOpts().headers });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["return-freight-my-routes"] }); qc.invalidateQueries({ queryKey: ["return-freight-board"] }); },
  });

  const statusMut = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await fetch(`/api/return-freight/routes/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authOpts().headers },
        body: JSON.stringify({ status }),
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["return-freight-my-routes"] }),
  });

  const totalMatches = matchesQuery.data?.reduce((acc, m) => acc + m.matchingCargos.length + m.complementaryCarriers.length, 0) ?? 0;

  const tabs = [
    { key: "board", label: "Quadro de Retornos", icon: Globe, desc: "Retornos disponíveis" },
    ...(isCarrier ? [
      { key: "my-routes", label: "Minhas Rotas", icon: Truck, desc: `${myRoutesQuery.data?.length ?? 0} rota${myRoutesQuery.data?.length !== 1 ? "s" : ""}` },
      { key: "matches", label: "Oportunidades", icon: Zap, desc: totalMatches > 0 ? `${totalMatches} match${totalMatches > 1 ? "es" : ""}` : "Sem matches" },
    ] : []),
  ] as { key: string; label: string; icon: any; desc: string }[];

  return (
    <div className="space-y-6 max-w-4xl mx-auto">

      {/* Header */}
      <div>
        <h1 className="text-3xl sm:text-4xl font-display font-bold text-foreground flex items-center gap-3">
          <ArrowLeftRight className="w-8 h-8 text-primary" />
          Frete Retorno Inteligente
        </h1>
        <p className="text-muted-foreground mt-1">Nunca mais volte com o veículo vazio — conectamos sua rota a cargas e transportadoras complementares.</p>
      </div>

      {/* Banner explicativo */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 p-5 text-white shadow-lg shadow-indigo-200">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <ArrowLeftRight className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <p className="font-bold text-base mb-1">Como funciona o Frete Retorno</p>
            <p className="text-sm text-indigo-100 leading-relaxed">
              Transportadora A vai de SP → CE mas não tem carga de volta. Transportadora B vai de CE → SP mas também não tem retorno.
              Nossa plataforma detecta essa <strong className="text-white">rota complementar</strong> e notifica ambas — elas podem parceirizar o frete retorno ou conectar embarcadores que precisam daquele trecho.
            </p>
            <div className="flex flex-wrap gap-4 mt-3">
              {[
                { icon: Zap, text: "Matching automático de rotas" },
                { icon: Package, text: "Cargas compatíveis no retorno" },
                { icon: Users, text: "Parceria entre transportadoras" },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-center gap-1.5 text-xs font-semibold text-indigo-100">
                  <Icon className="w-3.5 h-3.5 text-yellow-300" />{text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-slate-100 p-1 rounded-2xl w-fit flex-wrap">
        {tabs.map(t => {
          const Icon = t.icon;
          return (
            <button key={t.key} onClick={() => setTab(t.key as any)}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all",
                tab === t.key ? "bg-white shadow-sm text-foreground" : "text-slate-500 hover:text-foreground"
              )}>
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.key === "matches" && totalMatches > 0 && (
                <span className="min-w-[18px] h-5 px-1 rounded-full bg-primary text-white text-[10px] font-black flex items-center justify-center">
                  {totalMatches > 9 ? "9+" : totalMatches}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Tab: Quadro público ── */}
      {tab === "board" && (
        <div className="space-y-4">
          {/* Filtros */}
          <div className="flex flex-wrap gap-3 items-end">
            <div className="min-w-[140px]">
              <FieldLabel>Estado de Origem do Retorno</FieldLabel>
              <SelectField value={filterOrigin} onChange={e => setFilterOrigin(e.target.value)}>
                <option value="">Todos os estados</option>
                {BR_STATES.map(s => <option key={s} value={s}>{s}</option>)}
              </SelectField>
            </div>
            <div className="min-w-[140px]">
              <FieldLabel>Estado de Destino do Retorno</FieldLabel>
              <SelectField value={filterDest} onChange={e => setFilterDest(e.target.value)}>
                <option value="">Todos os estados</option>
                {BR_STATES.map(s => <option key={s} value={s}>{s}</option>)}
              </SelectField>
            </div>
            {(filterOrigin || filterDest) && (
              <button onClick={() => { setFilterOrigin(""); setFilterDest(""); }}
                className="flex items-center gap-1 text-xs text-slate-500 hover:text-foreground border border-border rounded-xl px-3 h-10">
                <X className="w-3.5 h-3.5" /> Limpar
              </button>
            )}
          </div>

          {boardQuery.isLoading ? (
            <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
          ) : boardQuery.data?.length === 0 ? (
            <Card className="rounded-3xl border-border/60">
              <CardContent className="p-12 text-center">
                <ArrowLeftRight className="w-14 h-14 mx-auto text-slate-200 mb-4" />
                <p className="font-bold text-lg text-foreground mb-1">Nenhum retorno disponível no momento</p>
                <p className="text-slate-400 text-sm">
                  {isCarrier ? "Seja o primeiro a registrar sua rota e encontrar matches automáticos!" : "Transportadoras com retorno disponível aparecerão aqui."}
                </p>
                {isCarrier && (
                  <Button className="mt-4 rounded-xl gap-2" onClick={() => { setTab("my-routes"); setShowForm(true); }}>
                    <Plus className="w-4 h-4" /> Registrar minha primeira rota
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {boardQuery.data?.map(row => <PublicReturnCard key={row.id} row={row} />)}
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Minhas Rotas ── */}
      {tab === "my-routes" && isCarrier && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button className="rounded-xl gap-2" onClick={() => setShowForm(v => !v)}>
              {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {showForm ? "Cancelar" : "Nova Rota"}
            </Button>
          </div>

          {showForm && (
            <RouteFormPanel
              onSubmit={form => registerMut.mutate(form)}
              onCancel={() => setShowForm(false)}
              isPending={registerMut.isPending}
            />
          )}

          {myRoutesQuery.isLoading ? (
            <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
          ) : myRoutesQuery.data?.length === 0 ? (
            <Card className="rounded-3xl border-border/60">
              <CardContent className="p-12 text-center">
                <Truck className="w-14 h-14 mx-auto text-slate-200 mb-4" />
                <p className="font-bold text-lg text-foreground mb-1">Nenhuma rota registrada</p>
                <p className="text-slate-400 text-sm max-w-xs mx-auto">
                  Registre as rotas que você faz e o sistema vai buscar automaticamente cargas e transportadoras para o retorno.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {myRoutesQuery.data?.map(r => (
                <RouteCard
                  key={r.id}
                  route={r}
                  onDelete={() => deleteMut.mutate(r.id)}
                  onComplete={() => statusMut.mutate({ id: r.id, status: "completed" })}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Oportunidades ── */}
      {tab === "matches" && isCarrier && (
        <div className="space-y-6">
          {matchesQuery.isLoading ? (
            <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
          ) : matchesQuery.data?.length === 0 ? (
            <Card className="rounded-3xl border-border/60">
              <CardContent className="p-12 text-center">
                <Search className="w-14 h-14 mx-auto text-slate-200 mb-4" />
                <p className="font-bold text-lg text-foreground mb-1">Sem oportunidades ainda</p>
                <p className="text-slate-400 text-sm max-w-xs mx-auto">
                  Registre suas rotas para que possamos encontrar cargas e parceiros de retorno para você.
                </p>
                <Button className="mt-4 rounded-xl gap-2" onClick={() => setTab("my-routes")}>
                  <Plus className="w-4 h-4" /> Registrar rota
                </Button>
              </CardContent>
            </Card>
          ) : (
            matchesQuery.data?.map((m: any, i: number) => (
              <div key={i} className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="h-px flex-1 bg-border" />
                  <span className="text-xs font-bold text-muted-foreground px-2 flex items-center gap-1.5">
                    <MapPin className="w-3 h-3" />
                    {m.route.origin} → {m.route.destination}
                    <span className="ml-1 px-1.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px]">
                      {m.matchingCargos.length + m.complementaryCarriers.length} match{m.matchingCargos.length + m.complementaryCarriers.length > 1 ? "es" : ""}
                    </span>
                  </span>
                  <div className="h-px flex-1 bg-border" />
                </div>

                {m.matchingCargos.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-amber-700 mb-2 flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5" /> Cargas compatíveis com seu retorno
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {m.matchingCargos.map((c: any) => <CargoMatchCard key={c.id} cargo={c} />)}
                    </div>
                  </div>
                )}

                {m.complementaryCarriers.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-blue-700 mb-2 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" /> Transportadoras com rota complementar
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {m.complementaryCarriers.map((c: any) => <CarrierMatchCard key={c.id} carrier={c} />)}
                    </div>
                  </div>
                )}

                {m.matchingCargos.length === 0 && m.complementaryCarriers.length === 0 && (
                  <div className="bg-slate-50 rounded-2xl p-4 text-center">
                    <AlertTriangle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm text-slate-500">Sem matches para esta rota ainda. O sistema notificará você assim que encontrar oportunidades.</p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
