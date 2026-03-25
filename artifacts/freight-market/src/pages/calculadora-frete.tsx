import { useState, useCallback, lazy, Suspense } from "react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { fetchOSRMRoutes, type RouteInfo, type GeoPoint, getAxleCategory } from "@/lib/route-utils";
import { getAlertsForRoute, VEHICLE_AXLES } from "@/lib/route-alerts";
import type { CityResult } from "@/components/city-autocomplete";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  Calculator, Truck, Package, Navigation, DollarSign, ShieldCheck,
  AlertTriangle, CheckCircle2, TrendingUp, ChevronDown, ChevronUp,
  Loader2, RefreshCcw, Info, BarChart3, BadgeCheck, Receipt, FileText,
  Route, Building2, Car, Clock, AlertCircle, Shield,
} from "lucide-react";

const CityAutocomplete = lazy(() => import("@/components/city-autocomplete"));
const RouteMap = lazy(() => import("@/components/route-map"));
const RouteAlertsPanel = lazy(() => import("@/components/route-alerts-panel"));

const VEHICLE_TYPES = [
  "VUC","Toco","Truck","Bitruck","Carreta","Carreta LS",
  "Bi-trem","Vanderleia","Romeu e Julieta","Van / Utilitário","Moto",
];
const CARGO_TYPES = [
  "Geral","Granel Sólido","Granel Líquido","Frigorificado","Congelado",
  "Perecível","Químico","Perigoso","Valores","Agrícola","Industrial",
  "Papel / Celulose","Madeira","Veículos","Outros",
];

function fmtCurrency(v: number) {
  if (!isFinite(v) || isNaN(v)) return "R$ –";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function fmtNumber(v: number, d = 2) {
  if (!isFinite(v) || isNaN(v)) return "–";
  return v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
}

function Label({ children, tip }: { children: React.ReactNode; tip?: string }) {
  return (
    <label className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1.5">
      {children}
      {tip && <span title={tip}><Info className="w-3 h-3 text-muted-foreground/50 cursor-help" /></span>}
    </label>
  );
}
function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn("w-full h-10 px-3 rounded-xl border border-border bg-background text-sm font-medium text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition", className)} />;
}
function Select({ children, className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn("w-full h-10 px-3 rounded-xl border border-border bg-background text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition", className)}>{children}</select>;
}
function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex items-center gap-3 cursor-pointer">
      <div onClick={() => onChange(!checked)}
        className={cn("relative w-10 h-5 rounded-full transition-colors duration-200 flex-shrink-0 cursor-pointer", checked ? "bg-primary" : "bg-border")}>
        <div className={cn("absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all duration-200", checked ? "left-5.5" : "left-0.5")} />
      </div>
      <span className="text-sm font-medium text-foreground">{label}</span>
    </label>
  );
}
function Section({ title, icon: Icon, children, defaultOpen = true, badge }: {
  title: string; icon: React.ElementType; children: React.ReactNode; defaultOpen?: boolean; badge?: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <button onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-muted/30 transition text-left">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
            <Icon className="w-3.5 h-3.5 text-primary" />
          </div>
          <span className="font-display font-bold text-sm text-foreground">{title}</span>
          {badge}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="px-5 pb-5 pt-2 border-t border-border/50">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const MODEL_BG = [
  "bg-blue-50 border-blue-200 text-blue-700",
  "bg-violet-50 border-violet-200 text-violet-700",
  "bg-emerald-50 border-emerald-200 text-emerald-700",
  "bg-amber-50 border-amber-200 text-amber-700",
  "bg-primary/5 border-primary/30 text-primary",
];

interface CalcResult {
  models: { name: string; description: string; baseValue: number; isBelowAntt: boolean }[];
  anttMinimum: number; anttCostPerKm: number; anttFaixa: string;
  recommendedModel: { name: string; description: string; baseValue: number; isBelowAntt: boolean };
  tollValue: number; insuranceValue: number; grisValue: number; adValoremValue: number;
  adminFee: number; totalAdditional: number;
  icmsValue: number; issValue: number; pisCofinsValue: number; totalTaxes: number;
  subtotalBeforeTaxes: number; totalGross: number; totalNet: number;
  cubedWeightKg: number; effectiveWeightKg: number;
  vehicleCapacityTons: number; loadFactor: number;
  suggestedPrice: number; profitMarginPercent: number; profitMargin: number;
}

const DEFAULT_FORM = {
  originLabel: "", destinationLabel: "",
  distanceKm: "", cargoType: "Geral", weightKg: "", volumeM3: "",
  vehicleType: "Truck", operationType: "lotacao" as "lotacao" | "fracionado",
  customAxles: "",
  tollValue: "", cargoValue: "", insurancePercent: "", grisPercent: "0.30",
  adValoremPercent: "", adminFee: "",
  applyIcms: true, icmsPercent: "12",
  applyIss: false, issPercent: "2.5",
  applyPisCofins: false, pisCofinsPercent: "3.65",
  isDangerousCargo: false, desiredMarginPercent: "15",
};

export default function CalculadoraFrete() {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [originGeo, setOriginGeo] = useState<GeoPoint | null>(null);
  const [destGeo, setDestGeo] = useState<GeoPoint | null>(null);
  const [routes, setRoutes] = useState<RouteInfo[]>([]);
  const [selectedRoute, setSelectedRoute] = useState(0);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [result, setResult] = useState<CalcResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }));
  const setBool = (k: string) => (v: boolean) => setForm(p => ({ ...p, [k]: v }));

  const activeRoute = routes[selectedRoute] ?? null;
  const defaultAxles = VEHICLE_AXLES[form.vehicleType] ?? 6;
  const effectiveAxles = form.customAxles ? Number(form.customAxles) : defaultAxles;

  const routeStates = activeRoute?.states ?? [];
  const alerts = routeStates.length > 0
    ? getAlertsForRoute(routeStates, form.vehicleType, form.isDangerousCargo)
    : [];
  const criticalAlerts = alerts.filter(a => a.severity === "danger").length;
  const warningAlerts = alerts.filter(a => a.severity === "warning").length;

  const handleOriginSelect = useCallback((city: CityResult) => {
    const uf = city.address?.state_code?.toUpperCase() ?? city.address?.state?.slice(0, 2).toUpperCase() ?? "";
    const label = [city.address?.city ?? city.address?.town ?? city.address?.village ?? "", uf].filter(Boolean).join(", ");
    setOriginGeo({ lat: parseFloat(city.lat), lng: parseFloat(city.lon), label, uf });
    setForm(p => ({ ...p, originLabel: label }));
    setRoutes([]); setRouteError(null); setSelectedRoute(0);
  }, []);

  const handleDestSelect = useCallback((city: CityResult) => {
    const uf = city.address?.state_code?.toUpperCase() ?? city.address?.state?.slice(0, 2).toUpperCase() ?? "";
    const label = [city.address?.city ?? city.address?.town ?? city.address?.village ?? "", uf].filter(Boolean).join(", ");
    setDestGeo({ lat: parseFloat(city.lat), lng: parseFloat(city.lon), label, uf });
    setForm(p => ({ ...p, destinationLabel: label }));
    setRoutes([]); setRouteError(null); setSelectedRoute(0);
  }, []);

  const fetchRoutes = useCallback(async () => {
    if (!originGeo || !destGeo) { setRouteError("Selecione origem e destino"); return; }
    setLoadingRoute(true); setRouteError(null); setRoutes([]);
    try {
      const rs = await fetchOSRMRoutes(originGeo, destGeo, form.vehicleType, effectiveAxles);
      setRoutes(rs); setSelectedRoute(0);
      const primary = rs[0];
      if (primary) {
        setForm(p => ({
          ...p,
          distanceKm: String(Math.round(primary.distanceKm)),
          tollValue: String(primary.tolls.totalValue.toFixed(2)),
        }));
      }
    } catch (e: any) { setRouteError(e.message ?? "Erro ao calcular rota"); }
    finally { setLoadingRoute(false); }
  }, [originGeo, destGeo, form.vehicleType, effectiveAxles]);

  const handleSelectRoute = useCallback((idx: number) => {
    setSelectedRoute(idx);
    const r = routes[idx];
    if (r) {
      setForm(p => ({
        ...p,
        distanceKm: String(Math.round(r.distanceKm)),
        tollValue: String(r.tolls.totalValue.toFixed(2)),
      }));
    }
  }, [routes]);

  const calculate = useCallback(async () => {
    if (!form.distanceKm || !form.weightKg || !form.vehicleType) {
      setError("Preencha distância, peso e tipo de veículo"); return;
    }
    setError(null); setLoading(true);
    try {
      const res = await fetch("/api/freight-calculator/calculate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: form.originLabel || "Origem",
          destination: form.destinationLabel || "Destino",
          distanceKm: Number(form.distanceKm), cargoType: form.cargoType,
          weightKg: Number(form.weightKg), volumeM3: form.volumeM3 ? Number(form.volumeM3) : 0,
          vehicleType: form.vehicleType, operationType: form.operationType,
          tollValue: form.tollValue ? Number(form.tollValue) : 0,
          cargoValue: form.cargoValue ? Number(form.cargoValue) : 0,
          insurancePercent: form.insurancePercent ? Number(form.insurancePercent) : 0,
          grisPercent: form.grisPercent ? Number(form.grisPercent) : 0,
          adValoremPercent: form.adValoremPercent ? Number(form.adValoremPercent) : 0,
          adminFee: form.adminFee ? Number(form.adminFee) : 0,
          applyIcms: form.applyIcms, icmsPercent: Number(form.icmsPercent),
          applyIss: form.applyIss, issPercent: Number(form.issPercent),
          applyPisCofins: form.applyPisCofins, pisCofinsPercent: Number(form.pisCofinsPercent),
          isDangerousCargo: form.isDangerousCargo, desiredMarginPercent: Number(form.desiredMarginPercent),
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.message || "Erro no cálculo"); }
      setResult(await res.json());
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }, [form]);

  const resetAll = () => {
    setForm(DEFAULT_FORM); setOriginGeo(null); setDestGeo(null);
    setRoutes([]); setSelectedRoute(0); setRouteError(null);
    setResult(null); setError(null);
  };

  return (
    <div className="max-w-5xl space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Calculator className="w-5 h-5 text-primary" />
            </div>
            Calculadora de Frete
          </h1>
          <p className="text-muted-foreground text-sm mt-1 ml-[52px]">
            Rota real · Pedágios por eixo · Alertas de circulação · Conformidade ANTT
          </p>
        </div>
        <button onClick={resetAll}
          className="flex items-center gap-2 border border-border text-muted-foreground px-3 py-2 rounded-xl text-xs font-bold hover:text-foreground hover:border-primary/30 transition shrink-0">
          <RefreshCcw className="w-3.5 h-3.5" /> Limpar
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">

        {/* ─── FORMULÁRIO ─── */}
        <div className="lg:col-span-3 space-y-4">

          {/* Rota */}
          <Section title="Rota de Transporte" icon={Navigation}
            badge={activeRoute ? (
              <span className="ml-2 text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                {Math.round(activeRoute.distanceKm)} km
              </span>
            ) : undefined}>
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3">
                <Suspense fallback={<div className="h-10 rounded-xl bg-muted animate-pulse" />}>
                  <CityAutocomplete label="Cidade de Origem *" placeholder="Ex: São Paulo" value={form.originLabel}
                    onSelect={handleOriginSelect}
                    onClear={() => { setOriginGeo(null); setForm(p => ({ ...p, originLabel: "" })); setRoutes([]); }} />
                </Suspense>
                <Suspense fallback={<div className="h-10 rounded-xl bg-muted animate-pulse" />}>
                  <CityAutocomplete label="Cidade de Destino *" placeholder="Ex: Curitiba" value={form.destinationLabel}
                    onSelect={handleDestSelect}
                    onClear={() => { setDestGeo(null); setForm(p => ({ ...p, destinationLabel: "" })); setRoutes([]); }} />
                </Suspense>
              </div>

              {/* ── Veículo + Eixos (antes de buscar a rota) ── */}
              <div className="border-2 border-amber-200 bg-amber-50/50 rounded-2xl p-4 space-y-3">
                <p className="text-xs font-bold text-amber-800 uppercase tracking-wide flex items-center gap-2">
                  <Truck className="w-3.5 h-3.5" />
                  Configure veículo e eixos para calcular pedágios corretamente
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Tipo de Veículo *</Label>
                    <Select value={form.vehicleType} onChange={e => {
                      setForm(p => ({ ...p, vehicleType: e.target.value, customAxles: "" }));
                      setRoutes([]);
                    }}>
                      {VEHICLE_TYPES.map(v => <option key={v}>{v}</option>)}
                    </Select>
                  </div>
                  <div>
                    <Label tip="Número de eixos define a categoria de pedágio ANTT. Ajuste se o veículo tiver implemento ou configuração especial.">
                      Qtd. de Eixos
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        type="number" min={2} max={20} step={1}
                        value={form.customAxles || defaultAxles}
                        onChange={e => setForm(p => ({ ...p, customAxles: e.target.value }))}
                        className="text-center font-bold text-base border-amber-300 bg-white"
                      />
                      <div className="flex items-center justify-center px-2 bg-amber-100 border border-amber-200 rounded-xl shrink-0">
                        <span className="text-[10px] font-bold text-amber-700 text-center leading-tight whitespace-nowrap">
                          {getAxleCategory(effectiveAxles, form.vehicleType)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Chips de categoria rápida — eixos reais ANTT/CONTRAN */}
                <div className="flex flex-wrap gap-1.5">
                  {([
                    { axles: 2, label: "Moto/VUC/Toco", sublabel: "3/4",    cat: "Cat.2 · 1.0×" },
                    { axles: 3, label: "Truck",          sublabel: "3 eixos", cat: "Cat.3 · 1.5×" },
                    { axles: 4, label: "Bitruck",        sublabel: "4 eixos", cat: "Cat.4 · 2.0×" },
                    { axles: 5, label: "Romeu/Julieta",  sublabel: "5 eixos", cat: "Cat.5 · 2.5×" },
                    { axles: 6, label: "Carreta",        sublabel: "6 eixos", cat: "Cat.6 · 3.0×" },
                    { axles: 7, label: "Carreta LS",     sublabel: "7 eixos", cat: "Cat.7 · 3.5×" },
                    { axles: 9, label: "Bi-trem",        sublabel: "9 eixos", cat: "Cat.9 · 4.5×" },
                  ] as const).map(({ axles, label, sublabel, cat }) => (
                    <button key={axles}
                      onClick={() => setForm(p => ({ ...p, customAxles: String(axles) }))}
                      className={cn(
                        "flex flex-col items-center px-2.5 py-1.5 rounded-xl border text-center transition",
                        effectiveAxles === axles
                          ? "border-amber-500 bg-amber-200 text-amber-900"
                          : "border-amber-200 bg-white text-amber-700 hover:border-amber-400"
                      )}>
                      <span className="text-xs font-bold">{axles} eixos</span>
                      <span className="text-[9px] font-semibold leading-none mt-0.5">{label}</span>
                      <span className="text-[9px] text-amber-500 mt-0.5">{cat}</span>
                    </button>
                  ))}
                  {/* Chip especial para Moto (Cat. 1, 0.5×) */}
                  <button
                    onClick={() => { setForm(p => ({ ...p, vehicleType: "Moto", customAxles: "2" })); setRoutes([]); }}
                    className={cn(
                      "flex flex-col items-center px-2.5 py-1.5 rounded-xl border text-center transition",
                      form.vehicleType === "Moto"
                        ? "border-amber-500 bg-amber-200 text-amber-900"
                        : "border-amber-200 bg-white text-amber-700 hover:border-amber-400"
                    )}>
                    <span className="text-xs font-bold">Moto</span>
                    <span className="text-[9px] font-semibold leading-none mt-0.5">2 eixos</span>
                    <span className="text-[9px] text-amber-500 mt-0.5">Cat.1 · 0.5×</span>
                  </button>
                </div>

                <p className="text-[10px] text-amber-700">
                  Padrão para <strong>{form.vehicleType}</strong>: <strong>{defaultAxles} eixos</strong>.
                  Cada praça de pedágio é multiplicada pelo fator da categoria ANTT selecionada.
                </p>
              </div>

              <button onClick={fetchRoutes} disabled={!originGeo || !destGeo || loadingRoute}
                className="w-full h-11 flex items-center justify-center gap-2 bg-primary text-white border-2 border-primary rounded-xl font-bold text-sm hover:bg-primary/90 transition shadow-md shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed">
                {loadingRoute
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Calculando rotas...</>
                  : <><Route className="w-4 h-4" /> Buscar Rotas, Km e Pedágios ({effectiveAxles} eixos)</>}
              </button>

              {routeError && (
                <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" /> {routeError}
                </div>
              )}

              {/* Route options */}
              {routes.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                    {routes.length} rota{routes.length > 1 ? "s" : ""} — clique para selecionar
                  </p>
                  {routes.map(r => (
                    <button key={r.index} onClick={() => handleSelectRoute(r.index)}
                      className={cn("w-full flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition",
                        selectedRoute === r.index ? "border-primary bg-primary/5" : "border-border hover:border-primary/30 bg-card")}>
                      <div className="w-3 h-3 rounded-full shrink-0 ring-2 ring-white shadow" style={{ background: r.color }} />
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm text-foreground">{r.label}</p>
                        <div className="flex flex-wrap gap-3 mt-0.5">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Route className="w-3 h-3" /> {fmtNumber(r.distanceKm, 0)} km
                          </span>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {Math.floor(r.durationMin / 60)}h{String(Math.round(r.durationMin % 60)).padStart(2, "0")}min
                          </span>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Car className="w-3 h-3" /> {r.tolls.count} pedágio{r.tolls.count !== 1 ? "s" : ""}
                          </span>
                          <span className="text-xs font-bold text-amber-600">≈ {fmtCurrency(r.tolls.totalValue)}</span>
                          {r.tolls.multiplier !== 1 && (
                            <span className="text-xs text-primary font-semibold">{r.tolls.axles} eixos ({r.tolls.multiplier}×)</span>
                          )}
                        </div>
                      </div>
                      {selectedRoute === r.index && <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />}
                    </button>
                  ))}
                </div>
              )}

              {/* Map */}
              {routes.length > 0 && (
                <div className="h-72 rounded-2xl overflow-hidden border border-border shadow-sm">
                  <ErrorBoundary fallback={
                    <div className="w-full h-full bg-amber-50 flex flex-col items-center justify-center gap-2 text-amber-700">
                      <AlertTriangle className="w-6 h-6" />
                      <p className="text-sm font-semibold">Mapa indisponível</p>
                      <p className="text-xs text-amber-600">A rota foi calculada com sucesso</p>
                    </div>
                  }>
                    <Suspense fallback={<div className="w-full h-full bg-muted animate-pulse flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>}>
                      <RouteMap
                        origin={originGeo ? { lat: originGeo.lat, lng: originGeo.lng, label: originGeo.label } : null}
                        destination={destGeo ? { lat: destGeo.lat, lng: destGeo.lng, label: destGeo.label } : null}
                        routes={routes}
                        selectedRoute={selectedRoute}
                        onSelectRoute={handleSelectRoute}
                      />
                    </Suspense>
                  </ErrorBoundary>
                </div>
              )}

              {/* Pedágios e postos fiscais */}
              {activeRoute && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
                    <p className="text-[10px] font-bold text-amber-600 uppercase tracking-widest mb-1 flex items-center gap-1">
                      <Car className="w-3 h-3" /> Pedágios Estimados
                    </p>
                    <p className="font-display text-2xl font-bold text-amber-800">{activeRoute.tolls.count}</p>
                    <p className="text-sm text-amber-700 font-bold mt-0.5">{fmtCurrency(activeRoute.tolls.totalValue)}</p>
                    <p className="text-[10px] text-amber-600 mt-1">
                      {activeRoute.tolls.axles} eixos · {activeRoute.tolls.multiplier}× base · média {fmtCurrency(activeRoute.tolls.avgPerToll)}/praça
                    </p>
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
                    <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mb-1 flex items-center gap-1">
                      <Building2 className="w-3 h-3" /> Postos Fiscais
                    </p>
                    <p className="font-display text-2xl font-bold text-blue-800">{activeRoute.fiscalPosts.count}</p>
                    <p className="text-xs text-blue-700 font-semibold mt-0.5">{activeRoute.fiscalPosts.states.join(" → ")}</p>
                    <p className="text-[10px] text-blue-600 mt-1">Balanças + postos estaduais</p>
                  </div>
                </div>
              )}

              {/* Distância */}
              <div>
                <Label tip="Preenchido automaticamente pela rota. Pode editar manualmente.">Distância (km) *</Label>
                <Input type="number" value={form.distanceKm} onChange={set("distanceKm")} placeholder="Ex: 450"
                  className={activeRoute ? "border-primary/50 bg-primary/5" : ""} />
                {activeRoute && (
                  <p className="text-xs text-primary mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Preenchido pela rota selecionada
                  </p>
                )}
              </div>
            </div>
          </Section>

          {/* Alertas */}
          {alerts.length > 0 && (
            <Section title="Alertas de Rota" icon={Shield}
              badge={
                <div className="flex items-center gap-1.5 ml-2">
                  {criticalAlerts > 0 && (
                    <span className="text-[10px] font-bold text-white bg-red-500 px-2 py-0.5 rounded-full">{criticalAlerts} crítico{criticalAlerts > 1 ? "s" : ""}</span>
                  )}
                  {warningAlerts > 0 && (
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-200 px-2 py-0.5 rounded-full">{warningAlerts} aviso{warningAlerts > 1 ? "s" : ""}</span>
                  )}
                </div>
              }>
              <Suspense fallback={<div className="h-20 bg-muted animate-pulse rounded-xl" />}>
                <RouteAlertsPanel alerts={alerts} />
              </Suspense>
            </Section>
          )}

          {/* Carga */}
          <Section title="Dados da Carga" icon={Package}>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Peso (kg) *</Label>
                  <Input type="number" value={form.weightKg} onChange={set("weightKg")} placeholder="Ex: 12000" />
                </div>
                <div>
                  <Label tip="1m³ = 300 kg cubados">Volume (m³)</Label>
                  <Input type="number" step="0.01" value={form.volumeM3} onChange={set("volumeM3")} placeholder="Ex: 40" />
                </div>
              </div>
              <div>
                <Label>Tipo de Carga</Label>
                <Select value={form.cargoType} onChange={set("cargoType")}>
                  {CARGO_TYPES.map(c => <option key={c}>{c}</option>)}
                </Select>
              </div>
              <Toggle checked={form.isDangerousCargo} onChange={setBool("isDangerousCargo")} label="Carga perigosa (+30% ANTT + alertas específicos)" />
            </div>
          </Section>

          <Section title="Tipo de Operação" icon={Truck}>
            <div className="space-y-3">
              <div className="flex gap-2">
                {(["lotacao", "fracionado"] as const).map(op => (
                  <button key={op} onClick={() => setForm(p => ({ ...p, operationType: op }))}
                    className={cn("flex-1 py-2.5 rounded-xl border text-sm font-bold transition",
                      form.operationType === op ? "border-primary bg-primary/5 text-primary" : "border-border text-muted-foreground hover:border-primary/30")}>
                    {op === "lotacao" ? "Carga Fechada (CL)" : "Carga Fracionada (LTL)"}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Carga Fechada = veículo exclusivo para um cliente. Fracionada = múltiplas cargas no mesmo veículo.
              </p>
            </div>
          </Section>

          {/* Custos adicionais */}
          <Section title="Custos Adicionais" icon={DollarSign} defaultOpen={false}>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label tip="Preenchido automaticamente pela rota, pode ajustar">
                    Pedágio (R$) {activeRoute && <span className="text-amber-500">≈ estimado</span>}
                  </Label>
                  <Input type="number" step="0.01" value={form.tollValue} onChange={set("tollValue")} placeholder="0,00"
                    className={activeRoute ? "border-amber-300 bg-amber-50/40" : ""} />
                </div>
                <div>
                  <Label>Despesas Administrativas (R$)</Label>
                  <Input type="number" step="0.01" value={form.adminFee} onChange={set("adminFee")} placeholder="0,00" />
                </div>
              </div>
              <div>
                <Label>Valor da Mercadoria (R$)</Label>
                <Input type="number" step="0.01" value={form.cargoValue} onChange={set("cargoValue")} placeholder="0,00" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><Label>Seguro (%)</Label><Input type="number" step="0.01" value={form.insurancePercent} onChange={set("insurancePercent")} placeholder="0.30" /></div>
                <div><Label>GRIS (%)</Label><Input type="number" step="0.01" value={form.grisPercent} onChange={set("grisPercent")} placeholder="0.30" /></div>
                <div><Label>Ad Valorem (%)</Label><Input type="number" step="0.01" value={form.adValoremPercent} onChange={set("adValoremPercent")} placeholder="0.00" /></div>
              </div>
            </div>
          </Section>

          {/* Impostos */}
          <Section title="Impostos e Tributos" icon={Receipt} defaultOpen={false}>
            <div className="space-y-3">
              {[
                { key: "applyIcms", label: "ICMS sobre o frete", rateKey: "icmsPercent", placeholder: "12", tip: "Padrão inter-estadual: 12%" },
                { key: "applyIss", label: "ISS", rateKey: "issPercent", placeholder: "2.5", tip: "" },
                { key: "applyPisCofins", label: "PIS/COFINS", rateKey: "pisCofinsPercent", placeholder: "3.65", tip: "" },
              ].map(item => (
                <div key={item.key} className={cn("p-3 rounded-xl border transition", (form as any)[item.key] ? "border-primary/30 bg-primary/5" : "border-border")}>
                  <Toggle checked={(form as any)[item.key]} onChange={setBool(item.key)} label={item.label} />
                  {(form as any)[item.key] && (
                    <div className="mt-3">
                      <Label tip={item.tip}>Alíquota (%)</Label>
                      <Input type="number" step="0.1" value={(form as any)[item.rateKey]} onChange={set(item.rateKey)} placeholder={item.placeholder} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Section>

          {/* Margem */}
          <Section title="Sugestão de Preço" icon={TrendingUp} defaultOpen={false}>
            <div>
              <Label tip="Margem aplicada sobre o total bruto para gerar o preço sugerido ao embarcador">Margem de Lucro (%)</Label>
              <Input type="number" step="1" value={form.desiredMarginPercent} onChange={set("desiredMarginPercent")} placeholder="15" />
            </div>
          </Section>

          {error && (
            <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          <button onClick={calculate} disabled={loading}
            className="w-full h-12 flex items-center justify-center gap-3 bg-primary text-white rounded-2xl font-display font-bold text-base hover:bg-primary/90 transition shadow-lg shadow-primary/20 disabled:opacity-60">
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Calculator className="w-5 h-5" />}
            Calcular Frete
          </button>
        </div>

        {/* ─── RESULTADO ─── */}
        <div className="lg:col-span-2 space-y-4">
          {!result ? (
            <div className="bg-card border border-dashed border-border rounded-3xl p-10 text-center flex flex-col items-center gap-4 sticky top-4">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                <BarChart3 className="w-8 h-8 text-primary/40" />
              </div>
              <div>
                <p className="font-display font-bold text-foreground">Resultado aparecerá aqui</p>
                <p className="text-sm text-muted-foreground mt-1">Selecione a rota e clique em Calcular</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4 sticky top-4">
              {/* Rota ativa */}
              {activeRoute && (
                <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full shrink-0 ring-2 ring-white shadow" style={{ background: activeRoute.color }} />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-foreground">{activeRoute.label}</p>
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground mt-0.5">
                      <span className="flex items-center gap-1"><Route className="w-3 h-3" /> {fmtNumber(activeRoute.distanceKm, 0)} km</span>
                      <span className="flex items-center gap-1"><Car className="w-3 h-3" /> {activeRoute.tolls.count} pedágios</span>
                      <span className="text-amber-600 font-semibold">{fmtCurrency(activeRoute.tolls.totalValue)}</span>
                      <span className="text-primary font-semibold">{activeRoute.tolls.axles} eixos ({activeRoute.tolls.multiplier}×)</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Total */}
              <div className="bg-gradient-to-br from-primary/10 to-primary/5 border-2 border-primary/20 rounded-3xl p-6">
                <p className="text-xs font-bold text-primary uppercase tracking-widest mb-1 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Total Bruto (Recomendado)
                </p>
                <p className="font-display text-4xl font-bold text-foreground mt-1">{fmtCurrency(result.totalGross)}</p>
                <div className="flex flex-wrap gap-3 mt-3 text-sm text-muted-foreground">
                  <span>Base: <strong className="text-foreground">{fmtCurrency(result.recommendedModel.baseValue)}</strong></span>
                  {result.totalAdditional > 0 && <span>+ Custos: <strong className="text-foreground">{fmtCurrency(result.totalAdditional)}</strong></span>}
                  {result.totalTaxes > 0 && <span>+ Impostos: <strong className="text-foreground">{fmtCurrency(result.totalTaxes)}</strong></span>}
                </div>
                <div className="mt-4 bg-white/70 rounded-2xl px-4 py-3 border border-primary/15 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Preço Sugerido ao Embarcador</p>
                    <p className="font-display text-xl font-bold text-primary">{fmtCurrency(result.suggestedPrice)}</p>
                  </div>
                  <span className="flex items-center gap-1 text-sm font-bold text-emerald-600">
                    <TrendingUp className="w-3.5 h-3.5" /> {result.profitMarginPercent}%
                  </span>
                </div>
              </div>

              {/* ANTT */}
              <div className={cn("rounded-2xl border p-4", result.recommendedModel.baseValue < result.anttMinimum ? "bg-red-50 border-red-200" : "bg-emerald-50 border-emerald-200")}>
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-bold uppercase tracking-widest flex items-center gap-1.5"
                    style={{ color: result.recommendedModel.baseValue < result.anttMinimum ? "#b91c1c" : "#15803d" }}>
                    <ShieldCheck className="w-3.5 h-3.5" /> Piso Mínimo ANTT
                  </p>
                  {result.recommendedModel.baseValue >= result.anttMinimum
                    ? <span className="text-xs font-bold text-emerald-700 flex items-center gap-1"><BadgeCheck className="w-3.5 h-3.5" /> Conforme</span>
                    : <span className="text-xs font-bold text-red-700 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Abaixo</span>}
                </div>
                <p className="font-display text-xl font-bold" style={{ color: result.recommendedModel.baseValue < result.anttMinimum ? "#b91c1c" : "#15803d" }}>
                  {fmtCurrency(result.anttMinimum)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  R$ {fmtNumber(result.anttCostPerKm)}/km · Faixa {result.anttFaixa} · Res. 6.442/2021
                </p>
                <div className="mt-3 pt-3 border-t border-current/10 flex items-center justify-between">
                  <span className="text-xs font-bold" style={{ color: result.profitMargin >= 0 ? "#15803d" : "#b91c1c" }}>
                    Margem sobre o mínimo ANTT
                  </span>
                  <span className="font-display font-bold text-sm" style={{ color: result.profitMargin >= 0 ? "#15803d" : "#b91c1c" }}>
                    {result.profitMargin >= 0 ? "+" : ""}{fmtCurrency(result.profitMargin)}
                  </span>
                </div>
              </div>

              {/* Modelos */}
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-slate-50/50">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5 text-primary" /> Comparação de Modelos
                  </p>
                </div>
                <div className="divide-y divide-border">
                  {result.models.map((m, i) => {
                    const isRec = m.name === "Frete Final";
                    return (
                      <div key={m.name} className={cn("px-4 py-3 flex items-center justify-between gap-2", isRec ? "bg-primary/5" : "")}>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full border", MODEL_BG[Math.min(i, MODEL_BG.length - 1)])}>{m.name}</span>
                            {isRec && <BadgeCheck className="w-3.5 h-3.5 text-primary" />}
                            {m.isBelowAntt && <AlertTriangle className="w-3.5 h-3.5 text-red-500" />}
                          </div>
                          <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{m.description}</p>
                        </div>
                        <span className={cn("font-display font-bold text-sm shrink-0", isRec ? "text-primary" : m.isBelowAntt ? "text-red-500" : "text-foreground")}>
                          {fmtCurrency(m.baseValue)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Breakdown */}
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-slate-50/50">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-primary" /> Composição do Valor
                  </p>
                </div>
                <div className="p-4 space-y-2">
                  {[
                    { label: "Frete base", value: result.recommendedModel.baseValue },
                    result.tollValue > 0 && { label: "Pedágio", value: result.tollValue },
                    result.insuranceValue > 0 && { label: "Seguro de Carga", value: result.insuranceValue },
                    result.grisValue > 0 && { label: "GRIS", value: result.grisValue },
                    result.adValoremValue > 0 && { label: "Ad Valorem", value: result.adValoremValue },
                    result.adminFee > 0 && { label: "Despesas Adm.", value: result.adminFee },
                  ].filter(Boolean).map((item: any) => (
                    <div key={item.label} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{item.label}</span>
                      <span className="font-semibold">{fmtCurrency(item.value)}</span>
                    </div>
                  ))}
                  {result.totalAdditional > 0 && (
                    <div className="flex justify-between text-sm border-t border-border pt-2">
                      <span className="font-bold">Subtotal</span>
                      <span className="font-bold">{fmtCurrency(result.subtotalBeforeTaxes)}</span>
                    </div>
                  )}
                  {result.icmsValue > 0 && <div className="flex justify-between text-sm text-amber-700"><span>ICMS</span><span className="font-semibold">{fmtCurrency(result.icmsValue)}</span></div>}
                  {result.issValue > 0 && <div className="flex justify-between text-sm text-amber-700"><span>ISS</span><span className="font-semibold">{fmtCurrency(result.issValue)}</span></div>}
                  {result.pisCofinsValue > 0 && <div className="flex justify-between text-sm text-amber-700"><span>PIS/COFINS</span><span className="font-semibold">{fmtCurrency(result.pisCofinsValue)}</span></div>}
                  <div className="flex justify-between border-t-2 border-primary/20 pt-2">
                    <span className="font-display font-bold">Total Bruto</span>
                    <span className="font-display font-bold text-primary text-lg">{fmtCurrency(result.totalGross)}</span>
                  </div>
                  {result.totalTaxes > 0 && (
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>Total Líquido</span>
                      <span className="font-semibold">{fmtCurrency(result.totalNet)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Aproveitamento */}
              <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-primary" /> Carga / Veículo
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Peso Efetivo</p>
                    <p className="text-sm font-bold">{fmtNumber(result.effectiveWeightKg, 0)} kg</p>
                    {result.cubedWeightKg > 0 && <p className="text-[10px] text-muted-foreground">Cubado: {fmtNumber(result.cubedWeightKg, 0)} kg</p>}
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Capacidade</p>
                    <p className="text-sm font-bold">{result.vehicleCapacityTons} t</p>
                    <p className="text-[10px] text-muted-foreground">{result.loadFactor}% aproveitado</p>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                    <span>Aproveitamento</span>
                    <span className={cn("font-bold", result.loadFactor > 90 ? "text-emerald-600" : result.loadFactor > 60 ? "text-primary" : "text-amber-600")}>{result.loadFactor}%</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className={cn("h-full rounded-full transition-all", result.loadFactor > 90 ? "bg-emerald-500" : result.loadFactor > 60 ? "bg-primary" : "bg-amber-500")}
                      style={{ width: `${Math.min(result.loadFactor, 100)}%` }} />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
