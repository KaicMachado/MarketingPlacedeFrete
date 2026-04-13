import { useState, useCallback, useEffect, lazy, Suspense } from "react";
import CalculadoraDistribuicao from "@/pages/calculadora-distribuicao";
import { cn } from "@/lib/utils";
import { fetchOSRMRoutes, type RouteInfo, type GeoPoint, getAxleCategory } from "@/lib/route-utils";
import { fetchRealTolls, type RealTollEstimate } from "@/lib/toll-overpass";
import { getAlertsForRoute, VEHICLE_AXLES } from "@/lib/route-alerts";
import type { CityResult } from "@/components/city-autocomplete";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { useAuth } from "@/contexts/auth-context";
import type { ProposalData } from "@/pages/proposta";
import {
  Calculator, Truck, Package, Navigation, DollarSign, ShieldCheck,
  AlertTriangle, CheckCircle2, TrendingUp, ChevronDown, ChevronUp,
  Loader2, RefreshCcw, Info, BarChart3, BadgeCheck, Receipt, FileText,
  Route, Building2, Car, Clock, AlertCircle, Shield, Fuel, Scale,
  MapPin, ArrowRight, ArrowLeftRight, Plus, Trash2,
  Database, Wifi, WifiOff, ChevronRight, ExternalLink,
  BookmarkPlus, BookmarkCheck, History, X, Eye, Send,
} from "lucide-react";

const PROPOSAL_KEY = "freteras_proposta";

const CityAutocomplete = lazy(() => import("@/components/city-autocomplete"));
const RouteMap = lazy(() => import("@/components/route-map"));
const RouteAlertsPanel = lazy(() => import("@/components/route-alerts-panel"));

// ─── Constants ──────────────────────────────────────────────────────────────
// ─── Tabela ICMS 2025 ───────────────────────────────────────────────────────
// Fonte: Resolução Senado Federal nº 22/1989 + legislações estaduais vigentes
const SOUTH_SOUTHEAST = ["SP","RJ","MG","ES","PR","SC","RS"];
const ICMS_INTERNAL_RATES: Record<string, { rate: number; note?: string }> = {
  AC: { rate: 20,   note: "↑ LC 481/2024 (abr/2025)" },
  AL: { rate: 19 },
  AM: { rate: 20 },
  AP: { rate: 18 },
  BA: { rate: 19 },
  CE: { rate: 20 },
  DF: { rate: 20 },
  ES: { rate: 17 },
  GO: { rate: 19,   note: "Lei 22.460/2023" },
  MA: { rate: 23,   note: "↑ Lei 12.426/2024 (fev/2025)" },
  MG: { rate: 18 },
  MS: { rate: 17 },
  MT: { rate: 17 },
  PA: { rate: 19 },
  PB: { rate: 20 },
  PE: { rate: 20.5, note: "Inclui adicional FECOEP" },
  PI: { rate: 22.5, note: "↑ Lei 8.558/2024 (abr/2025)" },
  PR: { rate: 19.5, note: "Inclui adicional FECOEP" },
  RJ: { rate: 20,   note: "Inclui FECP (2%)" },
  RN: { rate: 20,   note: "↑ Lei 11.999/2024 (mar/2025)" },
  RO: { rate: 19.5 },
  RR: { rate: 20 },
  RS: { rate: 17.5 },
  SC: { rate: 17 },
  SE: { rate: 19 },
  SP: { rate: 18 },
  TO: { rate: 20,   note: "Lei 4.141/2023" },
};
const UF_NAMES: Record<string, string> = {
  AC:"Acre", AL:"Alagoas", AM:"Amazonas", AP:"Amapá", BA:"Bahia",
  CE:"Ceará", DF:"Dist. Federal", ES:"Espírito Santo", GO:"Goiás",
  MA:"Maranhão", MG:"Minas Gerais", MS:"Mato Grosso do Sul", MT:"Mato Grosso",
  PA:"Pará", PB:"Paraíba", PE:"Pernambuco", PI:"Piauí", PR:"Paraná",
  RJ:"Rio de Janeiro", RN:"Rio G. Norte", RO:"Rondônia", RR:"Roraima",
  RS:"Rio G. Sul", SC:"Santa Catarina", SE:"Sergipe", SP:"São Paulo",
  TO:"Tocantins",
};
const ALL_UFS = Object.keys(UF_NAMES).sort();

function getIcmsRate(origin: string, dest: string): { rate: number; tipo: string; desc: string } {
  if (!origin || !dest) return { rate: 0, tipo: "", desc: "" };
  if (origin === dest) {
    const r = ICMS_INTERNAL_RATES[origin]?.rate ?? 18;
    return { rate: r, tipo: "Interna", desc: `Operação dentro do ${UF_NAMES[origin]} — alíquota interna` };
  }
  const fromSS = SOUTH_SOUTHEAST.includes(origin);
  const toSS   = SOUTH_SOUTHEAST.includes(dest);
  if (fromSS && !toSS) return { rate: 7, tipo: "Interestadual", desc: "Sul/Sudeste → Norte/Nordeste/Centro-Oeste — Res. Senado 22/1989" };
  return { rate: 12, tipo: "Interestadual", desc: "Demais operações interestaduais — Res. Senado 22/1989" };
}

const VEHICLE_TYPES = [
  "VUC","3/4","Toco","Truck","Bitruck","Carreta","Carreta LS",
  "Bi-trem","Vanderleia","Romeu e Julieta","Van / Utilitário","Moto",
];
const CARGO_TYPES = [
  "Geral","Granel Sólido","Granel Líquido","Frigorificado","Congelado",
  "Perecível","Químico","Perigoso","Valores","Agrícola","Industrial",
  "Papel / Celulose","Madeira","Veículos","Outros",
];
const VEHICLE_CONSUMPTION_KML: Record<string, number> = {
  "Moto": 25.0, "VUC": 8.5, "Van / Utilitário": 9.0,
  "3/4": 7.5,   // Caminhão 3/4 — consumo típico MB Accelo / VW 5.150 carregado
  "Toco": 7.0, "Truck": 5.5, "Bitruck": 4.5,
  "Romeu e Julieta": 3.8, "Carreta": 3.2,
  "Vanderleia": 3.0, "Carreta LS": 2.8, "Bi-trem": 2.5,
};
const MODEL_BG = [
  "bg-blue-50 border-blue-200 text-blue-700",
  "bg-violet-50 border-violet-200 text-violet-700",
  "bg-emerald-50 border-emerald-200 text-emerald-700",
  "bg-amber-50 border-amber-200 text-amber-700",
  "bg-primary/5 border-primary/30 text-primary",
];

// ─── Helpers ─────────────────────────────────────────────────────────────────
function fmtCurrency(v: number) {
  if (!isFinite(v) || isNaN(v)) return "R$ –";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function fmtNumber(v: number, d = 2) {
  if (!isFinite(v) || isNaN(v)) return "–";
  return v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
}

// ─── Mini UI ──────────────────────────────────────────────────────────────────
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

function Section({
  num, title, icon: Icon, children, defaultOpen = true, badge, accent,
}: {
  num: number; title: string; icon: React.ElementType; children: React.ReactNode;
  defaultOpen?: boolean; badge?: React.ReactNode; accent?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <button onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-muted/30 transition text-left gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className={cn("w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs text-white shrink-0", accent ?? "bg-primary")}>
            {num}
          </div>
          <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Icon className="w-3.5 h-3.5 text-primary" />
          </div>
          <span className="font-display font-bold text-sm text-foreground truncate">{title}</span>
          {badge}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />}
      </button>
      {/* CSS grid-rows transition — sem AnimatePresence/motion para evitar conflito com Suspense */}
      <div
        style={{
          display: "grid",
          gridTemplateRows: open ? "1fr" : "0fr",
          transition: "grid-template-rows 0.25s ease",
        }}
      >
        <div className="overflow-hidden">
          <div className="px-5 pb-5 pt-2 border-t border-border/50">{children}</div>
        </div>
      </div>
    </div>
  );
}

// ─── Types ────────────────────────────────────────────────────────────────────
interface CalcResult {
  models: { name: string; description: string; baseValue: number; isBelowAntt: boolean }[];
  anttMinimum: number; anttCostPerKm: number; anttFaixa: string;
  recommendedModel: { name: string; description: string; baseValue: number; isBelowAntt: boolean };
  tollValue: number; insuranceValue: number; grisValue: number; adValoremValue: number;
  adminFee: number; totalAdditional: number;
  // ICMS — fórmula "por dentro" (LC 87/1996, Art. 13, §1º, I)
  icmsBase: number;   // Base de cálculo = frete líq / (1 - alíq)
  icmsRate: number;   // Alíquota efetiva usada
  icmsValue: number;  // = icmsBase × alíq
  issValue: number; pisCofinsValue: number; totalTaxes: number;
  subtotalBeforeTaxes: number; totalGross: number; totalNet: number;
  cubedWeightKg: number; effectiveWeightKg: number;
  vehicleCapacityTons: number; loadFactor: number;
  suggestedPrice: number; profitMarginPercent: number; profitMargin: number;
  dieselCost: number; dieselLiters: number; consumptionKmPerL: number;
}

const DEFAULT_FORM = {
  // Seção 1 – Veículo
  vehicleType: "Truck",
  customAxles: "",
  // Seção 2 – Carga
  cargoType: "Geral",
  operationType: "lotacao" as "lotacao" | "fracionado",
  isDangerousCargo: false,
  // Seção 3 – Dados
  weightKg: "",
  volumeM3: "",
  cargoValue: "",
  // Seção 4 – Seguro
  insurancePercent: "",
  grisPercent: "0.30",
  adValoremPercent: "",
  adminFee: "",
  // Seção 5 – Impostos
  applyIcms: true,
  icmsPercent: "12",
  applyIss: false,
  issPercent: "2.5",
  applyPisCofins: false,
  pisCofinsPercent: "3.65",
  // Seção 6 – Margem
  desiredMarginPercent: "15",
  // Seção 7 – Diesel
  dieselPricePerLiter: "7.35",
  consumptionKmPerL: "",
  // Seção 8 – Rota
  originLabel: "",
  destinationLabel: "",
  distanceKm: "",
  tollValue: "",
};

// ─── Multi-stop types ────────────────────────────────────────────────────────
interface ExtraStop {
  id: string;
  label: string;
  geo: GeoPoint | null;
}

interface LegResult {
  fromLabel: string;
  toLabel: string;
  distanceKm: number;
  tollValue: number;
  durationMin: number;
}

const STOP_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4"];
const STOP_LETTERS = "ABCDEFG";

function LegInfoBar({ leg }: { leg: LegResult }) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-muted/40 rounded-xl border border-border/50 text-xs text-muted-foreground my-1 mx-2">
      <ArrowRight className="w-3 h-3 shrink-0 text-primary" />
      <span className="font-bold text-primary">{fmtNumber(leg.distanceKm, 0)} km</span>
      <span className="text-border">·</span>
      <Clock className="w-3 h-3 shrink-0" />
      <span>{Math.floor(leg.durationMin / 60)}h{String(Math.round(leg.durationMin % 60)).padStart(2, "0")}min</span>
      <span className="text-border">·</span>
      <span className="font-semibold text-amber-600">≈ {fmtCurrency(leg.tollValue)}</span>
    </div>
  );
}

// ─── Types ────────────────────────────────────────────────────────────────────
interface HistoryItem {
  id: string;
  label: string | null;
  origin: string;
  destination: string;
  distanceKm: number;
  vehicleType: string;
  cargoType: string;
  weightKg: number;
  anttMinimum: number;
  totalGross: number;
  suggestedPrice: number;
  tollValue: number;
  createdAt: string;
  snapshot?: { input: Record<string, unknown>; result: CalcResult } | null;
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function CalculadoraFrete() {
  const { token, user } = useAuth();
  const [form, setForm] = useState(DEFAULT_FORM);
  const [originGeo, setOriginGeo] = useState<GeoPoint | null>(null);
  const [destGeo, setDestGeo] = useState<GeoPoint | null>(null);
  const [routes, setRoutes] = useState<RouteInfo[]>([]);
  const [selectedRoute, setSelectedRoute] = useState(0);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [realTolls, setRealTolls] = useState<Record<number, RealTollEstimate>>({});
  const [loadingTolls, setLoadingTolls] = useState(false);
  const [result, setResult] = useState<CalcResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tipo de percurso — ida simples ou ida e volta
  const [roundTrip, setRoundTrip] = useState(false);
  const [baseDistanceKm, setBaseDistanceKm] = useState("");
  const [baseTollValue, setBaseTollValue] = useState("");

  // Multi-stop
  const [extraStops, setExtraStops] = useState<ExtraStop[]>([]);
  const [legResults, setLegResults] = useState<LegResult[]>([]);

  // Tabela ICMS
  const [showIcmsTable, setShowIcmsTable] = useState(false);
  const [icmsOriginUF, setIcmsOriginUF] = useState("");
  const [icmsDestUF, setIcmsDestUF] = useState("");
  const [icmsTab, setIcmsTab] = useState<"consulta" | "interna">("consulta");

  // Salvar cálculo
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveLabel, setSaveLabel] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [viewingHistory, setViewingHistory] = useState<HistoryItem | null>(null);
  const [lastInput, setLastInput] = useState<any>(null);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }));
  const setBool = (k: string) => (v: boolean) => setForm(p => ({ ...p, [k]: v }));

  const activeRoute = routes[selectedRoute] ?? null;
  const defaultAxles = VEHICLE_AXLES[form.vehicleType] ?? 6;
  const effectiveAxles = form.customAxles ? Number(form.customAxles) : defaultAxles;
  const effectiveConsumption = form.consumptionKmPerL
    ? Number(form.consumptionKmPerL)
    : (VEHICLE_CONSUMPTION_KML[form.vehicleType] ?? 5.5);
  const dieselCostEstimate = form.distanceKm && effectiveConsumption > 0
    ? (Number(form.distanceKm) / effectiveConsumption) * Number(form.dieselPricePerLiter || 0)
    : 0;

  const routeStates = activeRoute?.states ?? [];
  const alerts = routeStates.length > 0
    ? getAlertsForRoute(routeStates, form.vehicleType, form.isDangerousCargo)
    : [];
  const criticalAlerts = alerts.filter(a => a.severity === "danger").length;
  const warningAlerts = alerts.filter(a => a.severity === "warning").length;

  // Sincroniza distância e pedágio no form quando round trip ou base values mudam
  useEffect(() => {
    if (!baseDistanceKm) return;
    const mult = roundTrip ? 2 : 1;
    setForm(p => ({
      ...p,
      distanceKm: String(Math.round(Number(baseDistanceKm) * mult)),
      ...(baseTollValue ? { tollValue: String((Number(baseTollValue) * mult).toFixed(2)) } : {}),
    }));
  }, [roundTrip, baseDistanceKm, baseTollValue]);

  const resetRouteState = () => {
    setRoutes([]); setRouteError(null); setSelectedRoute(0);
    setBaseDistanceKm(""); setBaseTollValue(""); setLegResults([]);
  };

  const handleOriginSelect = useCallback((city: CityResult) => {
    setOriginGeo({ lat: parseFloat(city.lat), lng: parseFloat(city.lon), label: city.label, uf: city.uf });
    setForm(p => ({ ...p, originLabel: city.label }));
    resetRouteState();
  }, []);

  const handleDestSelect = useCallback((city: CityResult) => {
    setDestGeo({ lat: parseFloat(city.lat), lng: parseFloat(city.lon), label: city.label, uf: city.uf });
    setForm(p => ({ ...p, destinationLabel: city.label }));
    resetRouteState();
  }, []);

  const openProposal = useCallback((src: "result" | "history", historyItem?: HistoryItem) => {
    let payload: ProposalData;
    if (src === "history" && historyItem) {
      const snap = historyItem.snapshot?.result as (CalcResult & Record<string, unknown>) | undefined;
      payload = {
        origin: historyItem.origin,
        destination: historyItem.destination,
        distanceKm: historyItem.distanceKm,
        vehicleType: historyItem.vehicleType,
        cargoType: historyItem.cargoType,
        weightKg: historyItem.weightKg,
        totalGross: historyItem.totalGross,
        suggestedPrice: historyItem.suggestedPrice,
        anttMinimum: historyItem.anttMinimum,
        anttCostPerKm: snap?.anttCostPerKm,
        anttFaixa: snap?.anttFaixa,
        tollValue: historyItem.tollValue,
        dieselCost: snap?.dieselCost,
        totalAdditional: snap?.totalAdditional,
        totalTaxes: snap?.totalTaxes,
        icmsRate: snap?.icmsRate,
        icmsValue: snap?.icmsValue,
        profitMarginPercent: snap?.profitMarginPercent,
        label: historyItem.label ?? undefined,
        createdAt: historyItem.createdAt,
        carrierName: user?.name ?? "",
        carrierEmail: user?.email ?? "",
        carrierPhone: user?.phone ?? "",
        carrierCnpj: user?.cnpj ?? "",
        carrierLogoUrl: user?.logoUrl ?? "",
        carrierAddress: user?.address ?? "",
      };
    } else if (src === "result" && result) {
      payload = {
        origin: form.originLabel || "Origem",
        destination: form.destinationLabel || "Destino",
        distanceKm: parseFloat(form.distanceKm) || 0,
        vehicleType: form.vehicleType,
        cargoType: form.cargoType,
        weightKg: parseFloat(form.weightKg) || 0,
        totalGross: result.totalGross,
        suggestedPrice: result.suggestedPrice,
        anttMinimum: result.anttMinimum,
        anttCostPerKm: result.anttCostPerKm,
        anttFaixa: result.anttFaixa,
        tollValue: parseFloat(form.tollValue) || 0,
        dieselCost: result.dieselCost,
        totalAdditional: result.totalAdditional,
        totalTaxes: result.totalTaxes,
        icmsRate: result.icmsRate,
        icmsValue: result.icmsValue,
        profitMarginPercent: result.profitMarginPercent,
        carrierName: user?.name ?? "",
        carrierEmail: user?.email ?? "",
        carrierPhone: user?.phone ?? "",
        carrierCnpj: user?.cnpj ?? "",
        carrierLogoUrl: user?.logoUrl ?? "",
        carrierAddress: user?.address ?? "",
      };
    } else return;
    localStorage.setItem(PROPOSAL_KEY, JSON.stringify(payload));
    window.open("/proposta", "_blank");
  }, [result, form, user]);

  const addStop = useCallback(() => {
    setExtraStops(s => [...s, { id: crypto.randomUUID(), label: "", geo: null }]);
    resetRouteState();
  }, []);

  const removeStop = useCallback((id: string) => {
    setExtraStops(s => s.filter(x => x.id !== id));
    resetRouteState();
  }, []);

  const updateStopGeo = useCallback((id: string, city: CityResult) => {
    setExtraStops(s => s.map(x => x.id === id
      ? { ...x, label: city.label, geo: { lat: parseFloat(city.lat), lng: parseFloat(city.lon), label: city.label, uf: city.uf } }
      : x));
    resetRouteState();
  }, []);

  const clearStopGeo = useCallback((id: string) => {
    setExtraStops(s => s.map(x => x.id === id ? { ...x, label: "", geo: null } : x));
    resetRouteState();
  }, []);

  const isMultiStop = extraStops.length > 0;

  const fetchRoutes = useCallback(async () => {
    if (!originGeo || !destGeo) { setRouteError("Selecione origem e destino"); return; }
    const unfilledIdx = extraStops.findIndex(s => !s.geo);
    if (unfilledIdx >= 0) {
      setRouteError(`Preencha o ponto ${STOP_LETTERS[1 + unfilledIdx]} ou remova-o antes de calcular`);
      return;
    }
    setLoadingRoute(true); setRouteError(null); setRoutes([]); setRealTolls({}); setLegResults([]);

    try {
      const allPoints = [originGeo, ...extraStops.map(s => s.geo!), destGeo];

      if (allPoints.length === 2) {
        // Rota simples — alternativas + Overpass
        const rs = await fetchOSRMRoutes(allPoints[0], allPoints[1], form.vehicleType, effectiveAxles);
        setRoutes(rs); setSelectedRoute(0);
        if (rs[0]?.label?.includes("offline")) {
          setRouteError("Rota calculada offline — distância estimada por linha reta × fator de estrada");
        }
        const primary = rs[0];
        if (primary) {
          setBaseDistanceKm(String(Math.round(primary.distanceKm)));
          setBaseTollValue(String(primary.tolls.totalValue.toFixed(2)));
          setLoadingTolls(true);
          Promise.all(rs.map((r, idx) =>
            fetchRealTolls(r.geometry, form.vehicleType, effectiveAxles)
              .then(toll => ({ idx, toll }))
              .catch(() => null)
          )).then(results => {
            const map: Record<number, RealTollEstimate> = {};
            for (const res of results) {
              if (res) {
                map[res.idx] = res.toll;
                if (res.idx === 0) setBaseTollValue(String(res.toll.totalValue.toFixed(2)));
              }
            }
            setRealTolls(map);
          }).finally(() => setLoadingTolls(false));
        }
      } else {
        // Multi-stop — calcular trecho a trecho
        let totalKm = 0;
        let totalToll = 0;
        const legs: LegResult[] = [];
        for (let i = 0; i < allPoints.length - 1; i++) {
          const rs = await fetchOSRMRoutes(allPoints[i], allPoints[i + 1], form.vehicleType, effectiveAxles);
          const p = rs[0];
          if (p) {
            totalKm += p.distanceKm;
            totalToll += p.tolls.totalValue;
            legs.push({
              fromLabel: allPoints[i].label,
              toLabel: allPoints[i + 1].label,
              distanceKm: p.distanceKm,
              tollValue: p.tolls.totalValue,
              durationMin: p.durationMin,
            });
          }
        }
        setLegResults(legs);
        setBaseDistanceKm(String(Math.round(totalKm)));
        setBaseTollValue(String(totalToll.toFixed(2)));
      }
    } catch (e: any) { setRouteError(e.message ?? "Erro ao calcular rota"); }
    finally { setLoadingRoute(false); }
  }, [originGeo, destGeo, extraStops, form.vehicleType, effectiveAxles]);

  const handleSelectRoute = useCallback((idx: number) => {
    setSelectedRoute(idx);
    const r = routes[idx];
    if (r) {
      const tollVal = realTolls[idx]?.totalValue ?? r.tolls.totalValue;
      // Atualiza valores base — useEffect aplica multiplicador de ida/volta
      setBaseDistanceKm(String(Math.round(r.distanceKm)));
      setBaseTollValue(String(tollVal.toFixed(2)));
    }
  }, [routes, realTolls]);

  const calculate = useCallback(async () => {
    if (!form.distanceKm || !form.weightKg || !form.vehicleType) {
      setError("Preencha distância, peso e tipo de veículo"); return;
    }
    if (Number(form.distanceKm) <= 0) { setError("Distância deve ser maior que zero"); return; }
    if (Number(form.weightKg) <= 0) { setError("Peso deve ser maior que zero"); return; }
    setError(null); setLoading(true);
    try {
      const res = await fetch("/api/freight-calculator/calculate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: form.originLabel || "Origem",
          destination: form.destinationLabel || "Destino",
          originUF: originGeo?.uf ?? undefined,
          destUF: destGeo?.uf ?? undefined,
          distanceKm: Number(form.distanceKm),
          cargoType: form.cargoType,
          weightKg: Number(form.weightKg),
          volumeM3: form.volumeM3 ? Number(form.volumeM3) : 0,
          vehicleType: form.vehicleType,
          operationType: form.operationType,
          tollValue: form.tollValue ? Number(form.tollValue) : 0,
          cargoValue: form.cargoValue ? Number(form.cargoValue) : 0,
          insurancePercent: form.insurancePercent ? Number(form.insurancePercent) : 0,
          grisPercent: form.grisPercent ? Number(form.grisPercent) : 0,
          adValoremPercent: form.adValoremPercent ? Number(form.adValoremPercent) : 0,
          adminFee: form.adminFee ? Number(form.adminFee) : 0,
          dieselPricePerLiter: Number(form.dieselPricePerLiter || 0),
          consumptionKmPerL: effectiveConsumption,
          applyIcms: form.applyIcms, icmsPercent: Number(form.icmsPercent),
          applyIss: form.applyIss, issPercent: Number(form.issPercent),
          applyPisCofins: form.applyPisCofins, pisCofinsPercent: Number(form.pisCofinsPercent),
          isDangerousCargo: form.isDangerousCargo,
          desiredMarginPercent: Number(form.desiredMarginPercent),
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.message || "Erro no cálculo"); }
      const calcResult = await res.json();
      setResult(calcResult);
      setSavedId(null);
      setLastInput({
        origin: form.originLabel || "Origem",
        destination: form.destinationLabel || "Destino",
        distanceKm: Number(form.distanceKm),
        cargoType: form.cargoType,
        weightKg: Number(form.weightKg),
        vehicleType: form.vehicleType,
        operationType: form.operationType,
        tollValue: form.tollValue ? Number(form.tollValue) : 0,
        isDangerousCargo: form.isDangerousCargo,
      });
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }, [form, effectiveConsumption]);

  const loadHistory = useCallback(async () => {
    if (!token) return;
    setLoadingHistory(true);
    try {
      const res = await fetch("/api/freight-calculator/history", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setHistory(await res.json());
    } finally { setLoadingHistory(false); }
  }, [token]);

  useEffect(() => { if (token) loadHistory(); }, [token, loadHistory]);

  const handleSave = useCallback(async () => {
    if (!token || !result || !lastInput) return;
    setSaving(true);
    try {
      const res = await fetch("/api/freight-calculator/save", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ input: lastInput, result, label: saveLabel.trim() || null }),
      });
      if (res.ok) {
        const data = await res.json();
        setSavedId(data.id);
        setShowSaveModal(false);
        setSaveLabel("");
        await loadHistory();
      }
    } finally { setSaving(false); }
  }, [token, result, lastInput, saveLabel, loadHistory]);

  const deleteHistoryItem = useCallback(async (id: string) => {
    if (!token) return;
    await fetch(`/api/freight-calculator/history/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    setHistory(h => h.filter(i => i.id !== id));
  }, [token]);

  const [activeCalcTab, setActiveCalcTab] = useState<"carga-fechada" | "distribuicao">("carga-fechada");

  const resetAll = () => {
    setForm(DEFAULT_FORM); setOriginGeo(null); setDestGeo(null);
    setRoutes([]); setSelectedRoute(0); setRouteError(null);
    setRealTolls({}); setLoadingTolls(false);
    setResult(null); setError(null);
  };

  return (
    <div className="max-w-6xl space-y-5">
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
            {activeCalcTab === "carga-fechada"
              ? "Rota real · Pedágios ANTT por eixo · Diesel · Alertas de circulação · Conformidade legal"
              : "Distribuição com agregado · Custos fixos + variáveis · Diária · Por km · Por entrega · Cubagem"}
          </p>
        </div>
        {activeCalcTab === "carga-fechada" && (
          <button onClick={resetAll}
            className="flex items-center gap-2 border border-border text-muted-foreground px-3 py-2 rounded-xl text-xs font-bold hover:text-foreground hover:border-primary/30 transition shrink-0">
            <RefreshCcw className="w-3.5 h-3.5" /> Limpar
          </button>
        )}
      </div>

      {/* Tab switcher */}
      <div className="flex gap-2 bg-slate-100 p-1 rounded-2xl w-fit">
        {([
          { key: "carga-fechada", label: "Carga Fechada / Lotação", icon: Truck },
          { key: "distribuicao",  label: "Distribuição (Agregado)",  icon: Package },
        ] as const).map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setActiveCalcTab(key)}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all",
              activeCalcTab === key
                ? "bg-white shadow-sm text-foreground"
                : "text-slate-500 hover:text-foreground",
            )}>
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Distribuição tab */}
      {activeCalcTab === "distribuicao" && <CalculadoraDistribuicao />}

      {/* Carga Fechada tab */}
      {activeCalcTab === "carga-fechada" && (<>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        {/* ─── FORMULÁRIO ─── */}
        <div className="xl:col-span-3 space-y-3">

          {/* ══ 1. PERFIL DO VEÍCULO ══ */}
          <Section num={1} title="Perfil do Veículo" icon={Truck}
            accent="bg-blue-600"
            badge={
              <span className="ml-2 text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                {form.vehicleType} · {effectiveAxles} eixos
              </span>
            }>
            <div className="space-y-4 mt-2">
              <div>
                <Label>Tipo de Veículo *</Label>
                <Select value={form.vehicleType} onChange={e => {
                  const v = e.target.value;
                  setForm(p => ({ ...p, vehicleType: v, customAxles: "", consumptionKmPerL: "" }));
                  setRoutes([]);
                }}>
                  {VEHICLE_TYPES.map(v => <option key={v}>{v}</option>)}
                </Select>
              </div>
              <div>
                <Label tip="Número de eixos define a categoria de pedágio ANTT. Ajuste para implementos especiais.">
                  Quantidade de Eixos
                </Label>
                <div className="flex gap-2">
                  <Input
                    type="number" min={2} max={20} step={1}
                    value={form.customAxles || defaultAxles}
                    onChange={e => setForm(p => ({ ...p, customAxles: e.target.value }))}
                    className="text-center font-bold text-base"
                  />
                  <div className="flex items-center justify-center px-3 bg-blue-50 border border-blue-200 rounded-xl shrink-0">
                    <span className="text-[10px] font-bold text-blue-700 whitespace-nowrap">
                      {getAxleCategory(effectiveAxles, form.vehicleType)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {([
                    { axles: 2, label: "Moto/VUC/Toco" },
                    { axles: 3, label: "Truck" },
                    { axles: 4, label: "Bitruck" },
                    { axles: 5, label: "Romeu e Julieta" },
                    { axles: 6, label: "Carreta" },
                    { axles: 7, label: "Carreta LS" },
                    { axles: 9, label: "Bi-trem" },
                  ] as const).map(({ axles, label }) => (
                    <button key={axles}
                      onClick={() => setForm(p => ({ ...p, customAxles: String(axles) }))}
                      className={cn("text-[10px] font-bold px-2.5 py-1 rounded-lg border transition", effectiveAxles === axles ? "bg-blue-600 text-white border-blue-600" : "border-border bg-background text-muted-foreground hover:border-blue-300")}>
                      {axles}E · {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Section>

          {/* ══ 2. TIPO DE CARGA ══ */}
          <Section num={2} title="Categoria e Tipo de Frete" icon={Package}
            accent="bg-violet-600"
            badge={
              <span className="ml-2 text-[10px] font-bold text-violet-700 bg-violet-100 px-2 py-0.5 rounded-full">
                {form.cargoType}
              </span>
            }>
            <div className="space-y-4 mt-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Tipo de Carga</Label>
                  <Select value={form.cargoType} onChange={set("cargoType")}>
                    {CARGO_TYPES.map(v => <option key={v}>{v}</option>)}
                  </Select>
                </div>
                <div>
                  <Label>Modalidade</Label>
                  <Select value={form.operationType} onChange={set("operationType")}>
                    <option value="lotacao">Lotação (FTL)</option>
                    <option value="fracionado">Fracionado (LTL)</option>
                  </Select>
                </div>
              </div>
              <Toggle checked={form.isDangerousCargo} onChange={v => {
                setBool("isDangerousCargo")(v);
                setRoutes([]);
              }} label="Carga perigosa (tabela própria ANTT — SUROC 4/2026)" />
              {form.isDangerousCargo && (
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Piso mínimo ANTT calculado pela tabela de carga perigosa (Portaria SUROC nº 4/2026)
                </div>
              )}
            </div>
          </Section>

          {/* ══ 3. DADOS OBRIGATÓRIOS ══ */}
          <Section num={3} title="Dados Obrigatórios do Frete" icon={Scale}
            accent="bg-emerald-600">
            <div className="space-y-3 mt-2">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label>Peso (kg) *</Label>
                  <Input id="weightKg" aria-label="Peso em kg" type="number" placeholder="5000" value={form.weightKg} onChange={set("weightKg")} />
                </div>
                <div>
                  <Label tip="Peso cubado = Volume × 300 kg/m³ (fator rodoviário)">Volume (m³)</Label>
                  <Input id="volumeM3" aria-label="Volume em m3" type="number" placeholder="0.00" step="0.1" value={form.volumeM3} onChange={set("volumeM3")} />
                </div>
                <div>
                  <Label tip="Usado na base do seguro e ad valorem">Valor da Carga (R$)</Label>
                  <Input id="cargoValue" aria-label="Valor da carga em reais" type="number" placeholder="0.00" value={form.cargoValue} onChange={set("cargoValue")} />
                </div>
              </div>
            </div>
          </Section>

          {/* ══ 4. SEGURO / GRIS / AD VALOREM ══ */}
          <Section num={4} title="Seguro, GRIS e Ad Valorem" icon={Shield}
            accent="bg-amber-600"
            defaultOpen={false}>
            <div className="space-y-3 mt-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label tip="Percentual sobre o valor declarado da carga">Seguro (%)</Label>
                  <Input type="number" placeholder="0.00" step="0.01" value={form.insurancePercent} onChange={set("insurancePercent")} />
                </div>
                <div>
                  <Label tip="Gerenciamento de Risco e Sinistro — padrão 0,30%">GRIS (%)</Label>
                  <Input type="number" placeholder="0.30" step="0.01" value={form.grisPercent} onChange={set("grisPercent")} />
                </div>
                <div>
                  <Label tip="Ad valorem sobre o valor declarado da carga">Ad Valorem (%)</Label>
                  <Input type="number" placeholder="0.00" step="0.01" value={form.adValoremPercent} onChange={set("adValoremPercent")} />
                </div>
                <div>
                  <Label>Taxa Administrativa (R$)</Label>
                  <Input type="number" placeholder="0.00" value={form.adminFee} onChange={set("adminFee")} />
                </div>
              </div>
            </div>
          </Section>

          {/* ══ 5. IMPOSTOS ══ */}
          <Section num={5} title="Impostos" icon={Receipt}
            accent="bg-red-600"
            defaultOpen={false}>
            <div className="space-y-4 mt-2">
              <div className="p-3 rounded-xl bg-muted/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <Toggle checked={form.applyIcms} onChange={setBool("applyIcms")} label="ICMS sobre Frete" />
                  <div className="flex items-center gap-2">
                    {form.applyIcms && (
                      <>
                        <Input type="number" placeholder="12" step="0.5" value={form.icmsPercent} onChange={set("icmsPercent")} className="w-20 text-center h-8 text-xs" />
                        <span className="text-xs text-muted-foreground font-bold">%</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIcmsTable(true)}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-dashed border-red-300 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition group"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  TABELA GERAL ICMS
                  <ChevronRight className="w-3.5 h-3.5 ml-auto group-hover:translate-x-0.5 transition" />
                </button>
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Toggle checked={form.applyIss} onChange={setBool("applyIss")} label="ISS (Transporte Municipal)" />
                    {form.applyIss && (
                      <div className="flex items-center gap-2">
                        <Input type="number" placeholder="2.5" step="0.1" value={form.issPercent} onChange={set("issPercent")} className="w-20 text-center h-8 text-xs" />
                        <span className="text-xs text-muted-foreground font-bold">%</span>
                      </div>
                    )}
                  </div>
                  {form.applyIss && (
                    <p className="text-[10px] text-amber-600 flex items-center gap-1 pl-1">
                      <Info className="w-3 h-3 shrink-0" />
                      ISS incide <strong>apenas</strong> em transporte dentro do mesmo município (LC 116/2003, item 16). Fretes interestaduais/intermunicipais pagam ICMS.
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Toggle checked={form.applyPisCofins} onChange={setBool("applyPisCofins")} label="PIS/COFINS" />
                    {form.applyPisCofins && (
                      <div className="flex items-center gap-2">
                        <Input type="number" placeholder="3.65" step="0.01" value={form.pisCofinsPercent} onChange={set("pisCofinsPercent")} className="w-20 text-center h-8 text-xs" />
                        <span className="text-xs text-muted-foreground font-bold">%</span>
                      </div>
                    )}
                  </div>
                  {form.applyPisCofins && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setForm(p => ({ ...p, pisCofinsPercent: "3.65" }))}
                        className={cn("flex-1 text-[10px] font-bold py-1.5 rounded-lg border transition",
                          form.pisCofinsPercent === "3.65"
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-muted text-muted-foreground border-border hover:bg-muted/60")}>
                        3,65% Lucro Presumido<br/><span className="font-normal opacity-70">PIS 0,65 + COFINS 3,00</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setForm(p => ({ ...p, pisCofinsPercent: "9.25" }))}
                        className={cn("flex-1 text-[10px] font-bold py-1.5 rounded-lg border transition",
                          form.pisCofinsPercent === "9.25"
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-muted text-muted-foreground border-border hover:bg-muted/60")}>
                        9,25% Lucro Real<br/><span className="font-normal opacity-70">PIS 1,65 + COFINS 7,60</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Section>

          {/* ══ 6. MARGEM DE LUCRO ══ */}
          <Section num={6} title="Margem de Lucro" icon={TrendingUp}
            accent="bg-green-600"
            defaultOpen={false}
            badge={
              <span className="ml-2 text-[10px] font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">
                {form.desiredMarginPercent}%
              </span>
            }>
            <div className="mt-2">
              <Label tip="Margem aplicada sobre o custo total para gerar o preço sugerido ao embarcador">
                Margem Desejada (%)
              </Label>
              <div className="flex items-center gap-3">
                <input
                  type="range" min={0} max={50} step={1}
                  value={form.desiredMarginPercent}
                  onChange={set("desiredMarginPercent")}
                  className="flex-1 accent-primary"
                />
                <Input type="number" min={0} max={100} placeholder="15" value={form.desiredMarginPercent}
                  onChange={set("desiredMarginPercent")} className="w-20 text-center font-bold text-base" />
              </div>
              <p className="text-xs text-muted-foreground mt-1.5">
                Margem de {form.desiredMarginPercent}% sobre o custo bruto total
              </p>
            </div>
          </Section>

          {/* ══ 7. CUSTO DE DIESEL ══ */}
          <Section num={7} title="Custo Operacional de Diesel" icon={Fuel}
            accent="bg-orange-600"
            defaultOpen={false}
            badge={
              dieselCostEstimate > 0 ? (
                <span className="ml-2 text-[10px] font-bold text-orange-700 bg-orange-100 px-2 py-0.5 rounded-full">
                  ≈ {fmtCurrency(dieselCostEstimate)} (informativo)
                </span>
              ) : undefined
            }>
            <div className="space-y-3 mt-2">
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                <Fuel className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600" />
                <span>
                  O custo de diesel <strong>não é somado ao frete</strong> — já está incluído no CCD da tabela ANTT (Portaria SUROC nº 4/2026).
                  Use esses valores como controle interno de custos operacionais.
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label tip="Preço médio do óleo diesel na região do trajeto">Preço do Diesel (R$/l)</Label>
                  <Input type="number" placeholder="7.35" step="0.01" value={form.dieselPricePerLiter} onChange={set("dieselPricePerLiter")} />
                </div>
                <div>
                  <Label tip={`Valor padrão para ${form.vehicleType}: ${VEHICLE_CONSUMPTION_KML[form.vehicleType] ?? 5.5} km/l`}>
                    Consumo Médio (km/l)
                  </Label>
                  <Input type="number" placeholder={String(VEHICLE_CONSUMPTION_KML[form.vehicleType] ?? 5.5)} step="0.1"
                    value={form.consumptionKmPerL} onChange={set("consumptionKmPerL")} />
                </div>
              </div>
              <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-orange-700 font-semibold">Consumo configurado:</span>
                  <span className="font-bold text-orange-800">{fmtNumber(effectiveConsumption, 1)} km/l</span>
                </div>
                {form.distanceKm && (
                  <>
                    <div className="flex justify-between text-xs">
                      <span className="text-orange-700 font-semibold">Litros estimados:</span>
                      <span className="font-bold text-orange-800">
                        {fmtNumber(Number(form.distanceKm) / effectiveConsumption, 1)} l
                      </span>
                    </div>
                    <div className="flex justify-between text-xs border-t border-orange-200 pt-2 mt-1">
                      <span className="text-orange-700 font-bold uppercase tracking-wide">Custo diesel estimado (informativo):</span>
                      <span className="font-display font-bold text-sm text-orange-800">{fmtCurrency(dieselCostEstimate)}</span>
                    </div>
                  </>
                )}
                {!form.distanceKm && (
                  <p className="text-xs text-orange-600">Calcule a rota para ver o custo estimado de diesel</p>
                )}
              </div>
            </div>
          </Section>

          {/* ══ 8. ROTEIRIZAÇÃO ══ */}
          <Section num={8} title="Origem, Destino e Rota" icon={Navigation}
            accent="bg-primary"
            badge={(activeRoute || baseDistanceKm) ? (
              <span className="ml-2 text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                {activeRoute
                  ? `${Math.round(activeRoute.distanceKm)} km`
                  : `${Number(baseDistanceKm).toLocaleString("pt-BR")} km`}
                {isMultiStop && legResults.length > 0 && ` (${legResults.length} trechos)`}
              </span>
            ) : undefined}>
            <div className="space-y-4 mt-2">
              {/* Tipo de percurso */}
              <div className="flex rounded-2xl border border-border overflow-hidden bg-muted/20 p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => setRoundTrip(false)}
                  className={cn(
                    "flex-1 h-9 flex items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition",
                    !roundTrip
                      ? "bg-white shadow text-primary border border-border"
                      : "text-muted-foreground hover:bg-muted/50",
                  )}>
                  <ArrowRight className="w-3.5 h-3.5" />
                  Somente Ida
                </button>
                <button
                  type="button"
                  onClick={() => setRoundTrip(true)}
                  className={cn(
                    "flex-1 h-9 flex items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition",
                    roundTrip
                      ? "bg-amber-500 shadow text-white"
                      : "text-muted-foreground hover:bg-muted/50",
                  )}>
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Ida e Volta
                </button>
              </div>

              {/* Destaque da distância ida e volta */}
              {roundTrip && baseDistanceKm && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>
                    Trecho: <strong>{Number(baseDistanceKm).toLocaleString("pt-BR")} km</strong>
                    {" × 2 = "}
                    Total: <strong>{(Number(baseDistanceKm) * 2).toLocaleString("pt-BR")} km</strong>
                    {baseTollValue && Number(baseTollValue) > 0 && (
                      <span>
                        {" · Pedágio total: "}
                        <strong>
                          {(Number(baseTollValue) * 2).toLocaleString("pt-BR", {
                            style: "currency", currency: "BRL",
                          })}
                        </strong>
                      </span>
                    )}
                  </span>
                </div>
              )}

              {/* ── Timeline de pontos ─────────────────────────── */}
              <div className="flex flex-col">

                {/* A — Origem */}
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center">
                    <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 mt-6 shadow"
                      style={{ background: STOP_COLORS[0] }}>A</div>
                    <div className="w-0.5 flex-1 bg-border mt-1 min-h-[8px]" />
                  </div>
                  <div className="flex-1 pb-1">
                    <CityAutocomplete label="Cidade de Origem *" placeholder="Ex: São Paulo, SP"
                      value={form.originLabel} onSelect={handleOriginSelect}
                      onClear={() => { setOriginGeo(null); setForm(p => ({ ...p, originLabel: "" })); resetRouteState(); }} />
                  </div>
                </div>

                {/* Leg A→próximo ponto */}
                {legResults[0] && <LegInfoBar leg={legResults[0]} />}

                {/* Paradas intermediárias B, C, D… (entre origem e destino) */}
                {extraStops.map((stop, idx) => {
                  const letter = STOP_LETTERS[1 + idx];
                  const color = STOP_COLORS[Math.min(1 + idx, STOP_COLORS.length - 1)];
                  return (
                    <div key={stop.id}>
                      <div className="flex items-start gap-3">
                        <div className="flex flex-col items-center">
                          <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 mt-6 shadow"
                            style={{ background: color }}>{letter}</div>
                          <div className="w-0.5 flex-1 bg-border mt-1 min-h-[8px]" />
                        </div>
                        <div className="flex-1 pb-1 flex gap-2 items-end">
                          <div className="flex-1">
                            <CityAutocomplete
                              label={`Parada ${letter} *`}
                              placeholder="Ex: Florianópolis, SC"
                              value={stop.label}
                              onSelect={(city) => updateStopGeo(stop.id, city)}
                              onClear={() => clearStopGeo(stop.id)} />
                          </div>
                          <button type="button" onClick={() => removeStop(stop.id)}
                            title={`Remover parada ${letter}`}
                            className="mb-0.5 w-9 h-10 flex items-center justify-center rounded-xl border border-red-200 text-red-400 hover:bg-red-50 hover:text-red-600 hover:border-red-300 transition shrink-0">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      {/* Leg deste ponto até o próximo */}
                      {legResults[idx + 1] && <LegInfoBar leg={legResults[idx + 1]} />}
                    </div>
                  );
                })}

                {/* Destino final — sempre por último, letra dinâmica */}
                {(() => {
                  const destIdx = 1 + extraStops.length;
                  const destLetter = STOP_LETTERS[Math.min(destIdx, STOP_LETTERS.length - 1)];
                  const destColor = STOP_COLORS[Math.min(destIdx, STOP_COLORS.length - 1)];
                  return (
                    <div className="flex items-start gap-3">
                      <div className="flex flex-col items-center">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 mt-6 shadow"
                          style={{ background: destColor }}>{destLetter}</div>
                      </div>
                      <div className="flex-1 pb-1">
                        <CityAutocomplete
                          label="Cidade de Destino *"
                          placeholder="Ex: Curitiba, PR"
                          value={form.destinationLabel} onSelect={handleDestSelect}
                          onClear={() => { setDestGeo(null); setForm(p => ({ ...p, destinationLabel: "" })); resetRouteState(); }} />
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Botão adicionar parada */}
              {extraStops.length < 5 && (
                <button type="button" onClick={addStop}
                  className="w-full h-9 flex items-center justify-center gap-2 border-2 border-dashed border-border text-muted-foreground rounded-2xl text-sm font-semibold hover:border-primary/40 hover:text-primary transition">
                  <Plus className="w-4 h-4" />
                  Adicionar Ponto de Parada
                </button>
              )}

              {/* Manual distance (fallback) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label tip="Preenchido automaticamente ao calcular a rota">Distância (km) *</Label>
                  <Input id="distanceKm" aria-label="Distância em km" type="number" placeholder="430" value={form.distanceKm} onChange={set("distanceKm")} />
                </div>
                <div>
                  <Label tip="Preenchido automaticamente com estimativa de pedágios por eixo">Pedágios (R$)</Label>
                  <Input id="tollValue" aria-label="Pedágios em reais" type="number" placeholder="0.00" value={form.tollValue} onChange={set("tollValue")} />
                </div>
              </div>

              {/* Route button */}
              <button onClick={fetchRoutes} disabled={loadingRoute}
                className="w-full h-11 flex items-center justify-center gap-2 border-2 border-primary text-primary rounded-2xl font-bold text-sm hover:bg-primary hover:text-white transition disabled:opacity-50">
                {loadingRoute
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> {isMultiStop ? `Calculando ${extraStops.length + 1} trechos...` : "Calculando rotas..."}</>
                  : <><Route className="w-4 h-4" /> {isMultiStop ? `Calcular ${extraStops.length + 1} Trechos` : "Buscar Rotas, Km e Pedágios"} ({effectiveAxles} eixos)</>}
              </button>

              {routeError && (
                <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" /> {routeError}
                </div>
              )}

              {/* Multi-stop leg summary */}
              {legResults.length > 0 && (
                <div className="rounded-2xl border border-border overflow-hidden">
                  <div className="px-3 py-2 bg-muted/40 border-b border-border flex items-center gap-2">
                    <Route className="w-3.5 h-3.5 text-primary" />
                    <span className="text-xs font-bold text-foreground uppercase tracking-wide">
                      Resumo por Trecho — {legResults.length} trecho{legResults.length > 1 ? "s" : ""}
                    </span>
                  </div>
                  {legResults.map((leg, i) => {
                    const fromLetter = STOP_LETTERS[i];
                    const toLetter = STOP_LETTERS[i + 1];
                    const fromColor = STOP_COLORS[Math.min(i, STOP_COLORS.length - 1)];
                    const toColor = STOP_COLORS[Math.min(i + 1, STOP_COLORS.length - 1)];
                    return (
                      <div key={i} className={cn("flex items-center gap-3 px-3 py-2.5 text-sm", i > 0 && "border-t border-border/60")}>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="w-5 h-5 rounded-full text-white text-[10px] font-bold flex items-center justify-center shadow-sm" style={{ background: fromColor }}>{fromLetter}</span>
                          <ArrowRight className="w-3 h-3 text-muted-foreground/50" />
                          <span className="w-5 h-5 rounded-full text-white text-[10px] font-bold flex items-center justify-center shadow-sm" style={{ background: toColor }}>{toLetter}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-muted-foreground truncate">{leg.fromLabel.split(",")[0]} → {leg.toLabel.split(",")[0]}</p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 text-xs">
                          <span className="font-bold text-primary">{fmtNumber(leg.distanceKm, 0)} km</span>
                          <span className="text-muted-foreground">{Math.floor(leg.durationMin / 60)}h{String(Math.round(leg.durationMin % 60)).padStart(2, "0")}</span>
                          <span className="font-semibold text-amber-600">{fmtCurrency(leg.tollValue)}</span>
                        </div>
                      </div>
                    );
                  })}
                  {/* Linha de total */}
                  <div className="flex items-center gap-3 px-3 py-2 bg-primary/5 border-t border-primary/20 text-xs font-bold">
                    <div className="flex-1 text-foreground">Total ({legResults.length} trechos{roundTrip ? " × 2" : ""})</div>
                    <span className="text-primary">
                      {roundTrip
                        ? `${fmtNumber(Number(baseDistanceKm) * 2, 0)} km`
                        : `${fmtNumber(Number(baseDistanceKm), 0)} km`}
                    </span>
                    <span className="text-muted-foreground">
                      {(() => {
                        const totalMin = legResults.reduce((s, l) => s + l.durationMin, 0) * (roundTrip ? 2 : 1);
                        return `${Math.floor(totalMin / 60)}h${String(Math.round(totalMin % 60)).padStart(2, "0")}`;
                      })()}
                    </span>
                    <span className="text-amber-600">
                      {roundTrip
                        ? fmtCurrency(Number(baseTollValue) * 2)
                        : fmtCurrency(Number(baseTollValue))}
                    </span>
                  </div>
                </div>
              )}

              {/* Route options — rota simples apenas */}
              {!isMultiStop && routes.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                    {routes.length} opção{routes.length > 1 ? " de rota" : " de rota"} — selecione abaixo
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
                          {r.tolls.axles > 2 && (
                            <span className="text-xs text-primary font-semibold">{r.tolls.axles}E ({r.tolls.multiplier}×)</span>
                          )}
                        </div>
                      </div>
                      {selectedRoute === r.index && <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />}
                    </button>
                  ))}
                </div>
              )}

              {/* Map — somente para rota simples */}
              {!isMultiStop && routes.length > 0 && (
                <div className="h-72 rounded-2xl overflow-hidden border border-border shadow-sm isolate">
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
                        routes={routes} selectedRoute={selectedRoute} onSelectRoute={handleSelectRoute}
                      />
                    </Suspense>
                  </ErrorBoundary>
                </div>
              )}

              {/* Toll summary com dados reais Overpass — somente rota simples */}
              {!isMultiStop && activeRoute && (
                <TollSummaryCard
                  route={activeRoute}
                  realToll={realTolls[selectedRoute] ?? null}
                  loadingTolls={loadingTolls}
                />
              )}
            </div>
          </Section>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-700">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p className="text-sm font-semibold">{error}</p>
            </div>
          )}

          {/* Calculate button */}
          <button onClick={calculate} disabled={loading}
            className="w-full h-14 flex items-center justify-center gap-3 bg-primary text-white rounded-2xl font-display font-bold text-base hover:bg-primary/90 transition shadow-lg shadow-primary/25 disabled:opacity-60">
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Calculator className="w-5 h-5" />}
            Calcular Frete
          </button>

          {/* ══ 9. ALERTAS DA ROTA ══ */}
          {routes.length > 0 && alerts.length > 0 && (
            <Section num={9} title="Alertas da Rota" icon={AlertTriangle}
              accent={criticalAlerts > 0 ? "bg-red-600" : "bg-amber-500"}
              badge={
                <div className="ml-2 flex gap-1">
                  {criticalAlerts > 0 && <span className="text-[10px] font-bold text-white bg-red-500 px-2 py-0.5 rounded-full">{criticalAlerts} crítico{criticalAlerts > 1 ? "s" : ""}</span>}
                  {warningAlerts > 0 && <span className="text-[10px] font-bold text-amber-800 bg-amber-200 px-2 py-0.5 rounded-full">{warningAlerts} alerta{warningAlerts > 1 ? "s" : ""}</span>}
                </div>
              }>
              <div className="mt-2">
                <Suspense fallback={<div className="h-20 bg-muted animate-pulse rounded-xl" />}>
                  <RouteAlertsPanel alerts={alerts} />
                </Suspense>
              </div>
            </Section>
          )}
        </div>

        {/* ─── RESULTADO ─── */}
        <div className="xl:col-span-2 space-y-4">
          {!result ? (
            <div className="bg-card border border-dashed border-border rounded-3xl p-10 text-center flex flex-col items-center gap-4 sticky top-4">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                <BarChart3 className="w-8 h-8 text-primary/40" />
              </div>
              <div>
                <p className="font-display font-bold text-foreground">Resultado aparecerá aqui</p>
                <p className="text-sm text-muted-foreground mt-1">Preencha os dados e clique em Calcular</p>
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
                  CCD R$ {fmtNumber(result.anttCostPerKm)}/km · {result.anttFaixa} · SUROC 4/2026
                </p>
                <div className="mt-3 pt-3 border-t border-current/10 flex items-center justify-between">
                  <span className="text-xs font-bold" style={{ color: result.profitMargin >= 0 ? "#15803d" : "#b91c1c" }}>Margem sobre ANTT</span>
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

              {/* Breakdown de custos */}
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-slate-50/50">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5 text-primary" /> Composição do Custo
                  </p>
                </div>
                <div className="divide-y divide-border text-xs">
                  <Row label="Frete Base (Frete Final)" value={result.recommendedModel.baseValue} bold />
                  {result.tollValue > 0 && <Row label="Pedágios" value={result.tollValue} />}
                  {result.insuranceValue > 0 && <Row label="Seguro" value={result.insuranceValue} />}
                  {result.grisValue > 0 && <Row label="GRIS" value={result.grisValue} />}
                  {result.adValoremValue > 0 && <Row label="Ad Valorem" value={result.adValoremValue} />}
                  {result.adminFee > 0 && <Row label="Taxa Administrativa" value={result.adminFee} />}
                  {result.totalAdditional > 0 && <Row label="Subtotal (Frete Líquido + Custos)" value={result.subtotalBeforeTaxes} bold />}
                  {result.icmsValue > 0 && (
                    <>
                      <div className="px-4 py-1.5 bg-red-50/60">
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground flex items-center gap-1">
                            Base de Cálculo ICMS
                            <span className="text-[9px] font-bold bg-red-100 text-red-700 px-1.5 py-0.5 rounded-md ml-1">POR DENTRO</span>
                          </span>
                          <span className="font-medium tabular-nums">{fmtCurrency(result.icmsBase)}</span>
                        </div>
                        <p className="text-[9px] text-muted-foreground/70 mt-0.5">
                          LC 87/1996 Art. 13 §1º I — BC = Frete Líq ÷ (1 − {result.icmsRate}%)
                        </p>
                      </div>
                      <Row label={`ICMS ${result.icmsRate}% (= BC × alíq)`} value={result.icmsValue} highlight="text-red-600" />
                    </>
                  )}
                  {result.issValue > 0 && (
                    <Row label={`ISS ${form.issPercent}% (transp. municipal)`} value={result.issValue} highlight="text-red-600" />
                  )}
                  {result.pisCofinsValue > 0 && (
                    <Row
                      label={`PIS/COFINS ${form.pisCofinsPercent}% (${Number(form.pisCofinsPercent) === 3.65 ? 'cumulativo' : Number(form.pisCofinsPercent) === 9.25 ? 'não-cumulativo' : 'customizado'})`}
                      value={result.pisCofinsValue}
                      highlight="text-red-600"
                    />
                  )}
                  <Row label="Total Bruto" value={result.totalGross} bold big />
                  <Row label={`Preço Sugerido (+${result.profitMarginPercent}%)`} value={result.suggestedPrice} bold big highlight="text-primary" />
                </div>
                {result.dieselCost > 0 && (
                  <div className="px-4 py-3 bg-amber-50 border-t border-amber-200">
                    <p className="text-[10px] font-bold text-amber-700 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                      <Fuel className="w-3 h-3" /> Custo Operacional de Diesel (não incluso no frete)
                    </p>
                    <div className="flex justify-between text-xs text-amber-800">
                      <span>{fmtNumber(result.dieselLiters, 1)} l × R$ {fmtNumber(Number(form.dieselPricePerLiter), 2)}/l</span>
                      <span className="font-display font-bold">{fmtCurrency(result.dieselCost)}</span>
                    </div>
                    <p className="text-[10px] text-amber-600 mt-1">Já embutido no CCD da tabela ANTT — use como controle interno.</p>
                  </div>
                )}
              </div>

              {/* Carga e Veículo */}
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-slate-50/50">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-primary" /> Aproveitamento do Veículo
                  </p>
                </div>
                <div className="px-4 py-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Peso efetivo</span>
                    <span className="font-bold">{fmtNumber(result.effectiveWeightKg, 0)} kg</span>
                  </div>
                  {result.cubedWeightKg > 0 && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Peso cubado</span>
                      <span className="font-bold">{fmtNumber(result.cubedWeightKg, 0)} kg</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Capacidade {form.vehicleType}</span>
                    <span className="font-bold">{fmtNumber(result.vehicleCapacityTons * 1000, 0)} kg</span>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-muted-foreground">Aproveitamento da carga</span>
                      <span className={cn("font-bold", result.loadFactor >= 80 ? "text-emerald-600" : result.loadFactor >= 50 ? "text-amber-600" : "text-red-500")}>
                        {fmtNumber(result.loadFactor, 1)}%
                      </span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div className={cn("h-full rounded-full transition-all", result.loadFactor >= 80 ? "bg-emerald-500" : result.loadFactor >= 50 ? "bg-amber-500" : "bg-red-400")}
                        style={{ width: `${Math.min(result.loadFactor, 100)}%` }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Botão Salvar Cálculo */}
              {token && (
                <div className="flex items-center gap-2">
                  {savedId ? (
                    <div className="flex-1 flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3">
                      <BookmarkCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-sm font-semibold text-emerald-700">Cálculo salvo com sucesso!</span>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowSaveModal(true)}
                      className="flex-1 flex items-center justify-center gap-2 bg-card border border-border hover:border-primary/50 hover:bg-primary/5 rounded-2xl px-4 py-3 transition group"
                    >
                      <BookmarkPlus className="w-4 h-4 text-muted-foreground group-hover:text-primary transition" />
                      <span className="text-sm font-semibold text-muted-foreground group-hover:text-primary transition">
                        Salvar este Cálculo
                      </span>
                    </button>
                  )}
                </div>
              )}
              {!token && (
                <div className="flex items-center gap-2 bg-muted/40 border border-border rounded-2xl px-4 py-3">
                  <BookmarkPlus className="w-4 h-4 text-muted-foreground shrink-0" />
                  <span className="text-xs text-muted-foreground">Faça login para salvar seus cálculos</span>
                </div>
              )}

              {/* Botão Criar Proposta */}
              <button
                onClick={() => openProposal("result")}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-2xl px-4 py-3.5 font-bold text-sm transition shadow-md shadow-blue-200 group"
              >
                <Send className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                Criar Proposta Comercial
              </button>
            </div>
          )}
        </div>

        {/* ─── HISTÓRICO ─── */}
        {token && history.length > 0 && (
          <div className="xl:col-span-2">
            <div className="bg-card border border-border rounded-3xl overflow-hidden">
              <div className="px-5 py-4 border-b border-border flex items-center gap-2">
                <History className="w-4 h-4 text-primary" />
                <span className="font-display font-bold text-sm">Histórico de Cálculos</span>
                <span className="ml-auto text-xs text-muted-foreground">{history.length} salvo{history.length > 1 ? "s" : ""}</span>
                {loadingHistory && <Loader2 className="w-3.5 h-3.5 text-muted-foreground animate-spin" />}
              </div>
              <div className="divide-y divide-border">
                {history.map(h => (
                  <div key={h.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted/20 transition">
                    <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <Truck className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        {h.label && <span className="text-xs font-bold text-foreground truncate">{h.label}</span>}
                        <span className="text-[10px] text-muted-foreground font-medium bg-muted px-1.5 py-0.5 rounded shrink-0">{h.vehicleType}</span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {h.origin} → {h.destination} · {fmtNumber(h.distanceKm, 0)} km
                      </p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-[10px] text-muted-foreground">ANTT: <span className="font-semibold text-foreground">{fmtCurrency(h.anttMinimum)}</span></span>
                        <span className="text-[10px] text-muted-foreground">Total: <span className="font-bold text-emerald-700">{fmtCurrency(h.totalGross)}</span></span>
                        <span className="text-[10px] text-muted-foreground ml-auto">
                          {new Date(h.createdAt).toLocaleDateString("pt-BR")}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1 shrink-0">
                      <button
                        onClick={() => setViewingHistory(h)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-primary/10 hover:bg-primary/20 text-primary transition">
                        <Eye className="w-3 h-3" />
                        Abrir
                      </button>
                      <button
                        onClick={() => openProposal("history", h)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition">
                        <Send className="w-3 h-3" />
                        Proposta
                      </button>
                      <button
                        onClick={() => deleteHistoryItem(h.id)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-red-50 hover:bg-red-100 text-red-600 transition">
                        <Trash2 className="w-3 h-3" />
                        Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ─── MODAL VISUALIZAR CÁLCULO SALVO ─── */}
      {viewingHistory && (() => {
        const snap = viewingHistory.snapshot?.result;
        const SnapRow = ({ label, value, sub, bold, green, amber }: { label: string; value: string; sub?: string; bold?: boolean; green?: boolean; amber?: boolean }) => (
          <div className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
            <span className="text-xs text-muted-foreground">{label}{sub && <span className="text-[9px] ml-1 opacity-60">{sub}</span>}</span>
            <span className={cn("text-xs font-semibold tabular-nums", bold && "font-bold text-sm", green && "text-emerald-700", amber && "text-amber-600")}>{value}</span>
          </div>
        );
        return (
          <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-2 sm:p-4" onClick={() => setViewingHistory(null)}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div
              className="relative bg-card border border-border rounded-3xl w-full max-w-xl shadow-2xl flex flex-col max-h-[92vh]"
              onClick={e => e.stopPropagation()}>

              {/* Header */}
              <div className="flex items-center gap-3 px-5 py-4 border-b border-border shrink-0">
                <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center">
                  <History className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-display font-bold text-foreground truncate">
                    {viewingHistory.label || "Cálculo salvo"}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {viewingHistory.origin} → {viewingHistory.destination} · salvo em {new Date(viewingHistory.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}
                  </p>
                </div>
                <button onClick={() => setViewingHistory(null)} className="p-1.5 rounded-lg hover:bg-muted transition shrink-0">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              {/* Identificação */}
              <div className="px-5 py-3 bg-muted/30 border-b border-border shrink-0 flex flex-wrap gap-3">
                {[
                  { l: "Veículo", v: viewingHistory.vehicleType },
                  { l: "Carga", v: viewingHistory.cargoType },
                  { l: "Peso", v: fmtNumber(viewingHistory.weightKg, 0) + " kg" },
                  { l: "Distância", v: fmtNumber(viewingHistory.distanceKm, 0) + " km" },
                ].map(it => (
                  <div key={it.l} className="flex flex-col">
                    <span className="text-[9px] text-muted-foreground uppercase tracking-wide">{it.l}</span>
                    <span className="text-xs font-semibold text-foreground">{it.v}</span>
                  </div>
                ))}
              </div>

              {/* Conteúdo rolável */}
              <div className="overflow-y-auto flex-1 px-5 py-4 space-y-5">

                {/* Tabela ANTT */}
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Tabela ANTT</p>
                  <SnapRow label="Mínimo ANTT" value={fmtCurrency(viewingHistory.anttMinimum)} bold />
                  {snap && <>
                    <SnapRow label="Custo/km ANTT" value={fmtCurrency(snap.anttCostPerKm) + "/km"} />
                    <SnapRow label="Faixa" value={snap.anttFaixa || "—"} />
                  </>}
                </div>

                {/* Adicionais */}
                {snap && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Custos Adicionais</p>
                    <SnapRow label="Pedágio" value={fmtCurrency(snap.tollValue)} />
                    <SnapRow label="Seguro" value={fmtCurrency(snap.insuranceValue)} />
                    <SnapRow label="GRIS" value={fmtCurrency(snap.grisValue)} />
                    <SnapRow label="Ad Valorem" value={fmtCurrency(snap.adValoremValue)} />
                    <SnapRow label="Taxa admin." value={fmtCurrency(snap.adminFee)} />
                    <SnapRow label="Total adicionais" value={fmtCurrency(snap.totalAdditional)} bold />
                  </div>
                )}

                {/* Impostos */}
                {snap && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Impostos</p>
                    {snap.icmsValue > 0 && (
                      <SnapRow
                        label="ICMS (por dentro)"
                        sub={`${snap.icmsRate}% s/ BC ${fmtCurrency(snap.icmsBase)}`}
                        value={fmtCurrency(snap.icmsValue)}
                        amber
                      />
                    )}
                    {snap.issValue > 0 && <SnapRow label="ISS" value={fmtCurrency(snap.issValue)} />}
                    {snap.pisCofinsValue > 0 && <SnapRow label="PIS/COFINS" value={fmtCurrency(snap.pisCofinsValue)} />}
                    <SnapRow label="Total impostos" value={fmtCurrency(snap.totalTaxes)} bold />
                  </div>
                )}

                {/* Totais */}
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Resultado Final</p>
                  <SnapRow label="Total Bruto (com ICMS)" value={fmtCurrency(viewingHistory.totalGross)} bold green />
                  <SnapRow label="Preço sugerido" value={fmtCurrency(viewingHistory.suggestedPrice)} />
                  {snap && <>
                    <SnapRow label="Total Líquido" value={fmtCurrency(snap.totalNet)} />
                    <SnapRow label="Margem estimada" value={fmtCurrency(snap.profitMargin) + ` (${fmtNumber(snap.profitMarginPercent, 1)}%)`} />
                  </>}
                </div>

                {/* Diesel */}
                {snap && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Combustível</p>
                    <SnapRow label="Consumo estimado" value={fmtNumber(snap.dieselLiters, 1) + " L"} />
                    <SnapRow label="Custo diesel" value={fmtCurrency(snap.dieselCost)} />
                    <SnapRow label="Média consumo" value={fmtNumber(snap.consumptionKmPerL, 1) + " km/L"} />
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-5 py-3 border-t border-border shrink-0 flex flex-wrap justify-between items-center gap-2">
                <button
                  onClick={() => { deleteHistoryItem(viewingHistory.id); setViewingHistory(null); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition">
                  <Trash2 className="w-3.5 h-3.5" />
                  Excluir
                </button>
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    onClick={() => openProposal("history", viewingHistory)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition shadow-sm">
                    <Send className="w-3.5 h-3.5" />
                    Criar Proposta
                  </button>
                  <button
                    onClick={() => setViewingHistory(null)}
                    className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-muted hover:bg-muted/80 text-foreground transition">
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ─── MODAL TABELA ICMS ─── */}
      {showIcmsTable && (() => {
        const icmsResult = getIcmsRate(icmsOriginUF, icmsDestUF);
        return (
          <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-2 sm:p-4" onClick={() => setShowIcmsTable(false)}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div
              className="relative bg-card border border-border rounded-3xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[92vh]"
              onClick={e => e.stopPropagation()}>
              {/* Header */}
              <div className="flex items-center gap-3 px-5 py-4 border-b border-border shrink-0">
                <div className="w-10 h-10 rounded-2xl bg-red-100 flex items-center justify-center">
                  <Receipt className="w-5 h-5 text-red-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-display font-bold text-foreground">Tabela Geral de ICMS</p>
                  <p className="text-[10px] text-muted-foreground">Frete Rodoviário · Res. Senado nº 22/1989 + legislações estaduais 2025</p>
                </div>
                <button onClick={() => setShowIcmsTable(false)} className="p-1.5 rounded-lg hover:bg-muted transition shrink-0">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              {/* Tabs */}
              <div className="flex gap-1 px-5 pt-4 shrink-0">
                {[
                  { key: "consulta", label: "Consultar Alíquota" },
                  { key: "interna",  label: "Alíquotas Internas" },
                ].map(t => (
                  <button
                    key={t.key}
                    onClick={() => setIcmsTab(t.key as any)}
                    className={cn(
                      "px-4 py-2 rounded-xl text-xs font-bold transition",
                      icmsTab === t.key
                        ? "bg-red-600 text-white shadow"
                        : "bg-muted text-muted-foreground hover:bg-muted/80",
                    )}>
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Content */}
              <div className="overflow-y-auto flex-1 px-5 pb-5 pt-4 space-y-4">
                {icmsTab === "consulta" && (
                  <>
                    {/* Regras rápidas */}
                    <div className="bg-muted/40 rounded-2xl p-4">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3">Regras Gerais — Resolução Senado nº 22/1989</p>
                      <div className="space-y-2">
                        {[
                          { orig: "Sul/Sudeste (SP MG RJ ES PR SC RS)", dest: "Sul/Sudeste", rate: "12%", color: "bg-amber-50 border-amber-200 text-amber-800" },
                          { orig: "Sul/Sudeste (SP MG RJ ES PR SC RS)", dest: "Norte / Nordeste / Centro-Oeste", rate: "7%", color: "bg-green-50 border-green-200 text-green-800" },
                          { orig: "Norte / Nordeste / Centro-Oeste", dest: "Qualquer estado", rate: "12%", color: "bg-amber-50 border-amber-200 text-amber-800" },
                          { orig: "Mesmo estado (intraestadual)", dest: "—", rate: "Interna*", color: "bg-blue-50 border-blue-200 text-blue-800" },
                        ].map((row, i) => (
                          <div key={i} className={cn("flex items-center gap-3 px-3 py-2 rounded-xl border text-xs", row.color)}>
                            <span className="flex-1 font-medium">{row.orig}</span>
                            <ArrowRight className="w-3 h-3 shrink-0" />
                            <span className="flex-1 font-medium">{row.dest}</span>
                            <span className="font-display font-bold text-base shrink-0 w-14 text-right">{row.rate}</span>
                          </div>
                        ))}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-2">* Alíquota interna varia de 17% (MS, MT, SC, ES) a 23% (MA). Consulte a aba "Alíquotas Internas".</p>
                    </div>

                    {/* Verificador por UF */}
                    <div className="bg-card border border-border rounded-2xl p-4">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
                        <Calculator className="w-3 h-3" /> Verificador de Alíquota por Rota
                      </p>
                      <div className="flex items-center gap-3 mb-3">
                        <div className="flex-1">
                          <label className="text-[10px] text-muted-foreground font-semibold uppercase mb-1 block">UF Origem</label>
                          <select
                            value={icmsOriginUF}
                            onChange={e => setIcmsOriginUF(e.target.value)}
                            className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-red-400/40">
                            <option value="">Selecione…</option>
                            {ALL_UFS.map(uf => <option key={uf} value={uf}>{uf} — {UF_NAMES[uf]}</option>)}
                          </select>
                        </div>
                        <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0 mt-5" />
                        <div className="flex-1">
                          <label className="text-[10px] text-muted-foreground font-semibold uppercase mb-1 block">UF Destino</label>
                          <select
                            value={icmsDestUF}
                            onChange={e => setIcmsDestUF(e.target.value)}
                            className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-red-400/40">
                            <option value="">Selecione…</option>
                            {ALL_UFS.map(uf => <option key={uf} value={uf}>{uf} — {UF_NAMES[uf]}</option>)}
                          </select>
                        </div>
                      </div>

                      {icmsOriginUF && icmsDestUF && (
                        <div className={cn(
                          "rounded-2xl p-4 border text-center",
                          icmsResult.tipo === "Interna" ? "bg-blue-50 border-blue-200"
                            : icmsResult.rate === 7 ? "bg-green-50 border-green-200"
                            : "bg-amber-50 border-amber-200",
                        )}>
                          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">
                            {icmsOriginUF} → {icmsDestUF} · {icmsResult.tipo}
                          </p>
                          <p className={cn(
                            "font-display font-bold text-5xl mb-1",
                            icmsResult.tipo === "Interna" ? "text-blue-700"
                              : icmsResult.rate === 7 ? "text-green-700" : "text-amber-700",
                          )}>
                            {icmsResult.rate}%
                          </p>
                          <p className="text-xs text-muted-foreground">{icmsResult.desc}</p>
                          <button
                            onClick={() => {
                              setForm(p => ({ ...p, applyIcms: true, icmsPercent: String(icmsResult.rate) }));
                              setShowIcmsTable(false);
                            }}
                            className="mt-3 w-full bg-red-600 hover:bg-red-700 text-white text-sm font-bold py-2 rounded-xl transition">
                            Aplicar {icmsResult.rate}% ao Cálculo
                          </button>
                        </div>
                      )}
                      {(!icmsOriginUF || !icmsDestUF) && (
                        <div className="text-center py-4 text-xs text-muted-foreground">
                          Selecione a UF de origem e destino para ver a alíquota aplicável.
                        </div>
                      )}
                    </div>
                  </>
                )}

                {icmsTab === "interna" && (
                  <div className="bg-card border border-border rounded-2xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-border bg-muted/30">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                        Alíquotas Internas por Estado — Vigência 2025
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">Aplicável em fretes dentro do mesmo estado (intermunicipal)</p>
                    </div>
                    <div className="divide-y divide-border">
                      {ALL_UFS.map(uf => {
                        const info = ICMS_INTERNAL_RATES[uf];
                        if (!info) return null;
                        const isSS = SOUTH_SOUTHEAST.includes(uf);
                        return (
                          <div key={uf} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/20 transition">
                            <span className={cn(
                              "text-xs font-bold px-2 py-0.5 rounded-lg shrink-0",
                              isSS ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700",
                            )}>
                              {uf}
                            </span>
                            <span className="text-xs text-muted-foreground flex-1">{UF_NAMES[uf]}</span>
                            {info.note && (
                              <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded-lg truncate max-w-[180px]">
                                {info.note}
                              </span>
                            )}
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-display font-bold text-sm text-foreground w-14 text-right">
                                {info.rate}%
                              </span>
                              <button
                                onClick={() => {
                                  setForm(p => ({ ...p, applyIcms: true, icmsPercent: String(info.rate) }));
                                  setShowIcmsTable(false);
                                }}
                                className="text-[10px] font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-2 py-1 rounded-lg transition">
                                Usar
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="px-4 py-3 border-t border-border bg-muted/20 flex gap-3">
                      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                        <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-lg font-bold text-[10px]">UF</span> Sul/Sudeste
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                        <span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded-lg font-bold text-[10px]">UF</span> Demais regiões
                      </div>
                    </div>
                  </div>
                )}

                {/* Nota fiscal */}
                <div className="flex gap-2 px-3 py-2 bg-muted/30 rounded-xl">
                  <Info className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    Dados com base na <strong>Resolução do Senado Federal nº 22/1989</strong> e legislações estaduais vigentes em 2025.
                    O ICMS sobre transporte é calculado <strong>"por dentro"</strong> (integra a própria base de cálculo).
                    Consulte sempre o SEFAZ do estado de origem e seu contador para casos específicos.
                  </p>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ─── MODAL SALVAR ─── */}
      {showSaveModal && (
        <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-4" onClick={() => setShowSaveModal(false)}>
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
          <div className="relative bg-card border border-border rounded-3xl p-6 w-full max-w-sm shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center">
                <BookmarkPlus className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1">
                <p className="font-display font-bold text-foreground">Salvar Cálculo</p>
                <p className="text-xs text-muted-foreground">Adicione um nome para identificar</p>
              </div>
              <button onClick={() => setShowSaveModal(false)} className="p-1.5 rounded-lg hover:bg-muted transition">
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
            <input
              type="text"
              value={saveLabel}
              onChange={e => setSaveLabel(e.target.value)}
              onKeyDown={e => e.key === "Enter" && !saving && handleSave()}
              placeholder="Ex: SP → RJ, Carreta 25t (opcional)"
              className="w-full border border-border rounded-xl px-4 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/40 mb-4"
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={() => setShowSaveModal(false)}
                className="flex-1 border border-border rounded-xl py-2.5 text-sm font-semibold text-muted-foreground hover:bg-muted transition">
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 bg-primary text-white rounded-xl py-2.5 text-sm font-bold hover:bg-primary/90 transition disabled:opacity-50 flex items-center justify-center gap-2">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookmarkPlus className="w-4 h-4" />}
                {saving ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </div>
        </div>
      )}

      </>)}
    </div>
  );
}

function Row({ label, value, bold, big, highlight }: { label: string; value: number; bold?: boolean; big?: boolean; highlight?: string }) {
  return (
    <div className={cn("flex items-center justify-between px-4 py-2.5", big ? "bg-muted/30" : "")}>
      <span className={cn("text-xs", bold ? "font-bold text-foreground" : "text-muted-foreground")}>{label}</span>
      <span className={cn("font-bold shrink-0 ml-2", big ? "text-sm" : "text-xs", highlight ?? (bold ? "text-foreground" : "text-foreground"))}>
        {fmtCurrency(value)}
      </span>
    </div>
  );
}

function TollSummaryCard({
  route, realToll, loadingTolls,
}: {
  route: RouteInfo;
  realToll: RealTollEstimate | null;
  loadingTolls: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const isReal = realToll?.source === "overpass";
  const toll = realToll ?? route.tolls;
  const count = toll.count;
  const total = toll.totalValue;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3">
        {/* Card de pedágios */}
        <div className={cn("rounded-2xl p-4 border", isReal ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200")}>
          <div className="flex items-center justify-between mb-1">
            <p className={cn("text-[10px] font-bold uppercase tracking-widest flex items-center gap-1", isReal ? "text-emerald-600" : "text-amber-600")}>
              <Car className="w-3 h-3" />
              {loadingTolls ? "Buscando dados reais..." : isReal ? "Pedágios Reais" : "Pedágios Estimados"}
            </p>
            {loadingTolls
              ? <Loader2 className="w-3 h-3 animate-spin text-amber-500" />
              : isReal
                ? <span className="flex items-center gap-0.5 text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded-full">
                    <Database className="w-2.5 h-2.5" /> OSM
                  </span>
                : <span className="text-[9px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-full">Est.</span>}
          </div>
          <p className={cn("font-display text-2xl font-bold", isReal ? "text-emerald-800" : "text-amber-800")}>{count}</p>
          <p className={cn("text-sm font-bold mt-0.5", isReal ? "text-emerald-700" : "text-amber-700")}>{fmtCurrency(total)}</p>
          <p className={cn("text-[10px] mt-1", isReal ? "text-emerald-600" : "text-amber-600")}>
            {toll.axles} eixos · {toll.multiplier}× · média {fmtCurrency(toll.avgPerToll)}/praça
          </p>
        </div>

        {/* Card postos fiscais */}
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
          <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mb-1 flex items-center gap-1">
            <Building2 className="w-3 h-3" /> Postos Fiscais
          </p>
          <p className="font-display text-2xl font-bold text-blue-800">{route.fiscalPosts.count}</p>
          <p className="text-xs text-blue-700 font-semibold mt-0.5">{route.fiscalPosts.states.join(" → ")}</p>
          <p className="text-[10px] text-blue-600 mt-1">{route.states.length} estado{route.states.length !== 1 ? "s" : ""} no trajeto</p>
        </div>
      </div>

      {/* Lista de praças reais */}
      {isReal && realToll.booths.length > 0 && (
        <div className="bg-card border border-emerald-200 rounded-2xl overflow-hidden">
          <button
            onClick={() => setExpanded(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 hover:bg-emerald-50/50 transition text-left">
            <div className="flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-emerald-600" />
              <span className="text-xs font-bold text-emerald-700">
                {realToll.booths.length} praça{realToll.booths.length !== 1 ? "s" : ""} identificada{realToll.booths.length !== 1 ? "s" : ""} via OpenStreetMap
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-muted-foreground">{realToll.dataNote}</span>
              {expanded ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
            </div>
          </button>
          {/* CSS grid-rows — sem AnimatePresence para evitar conflito com React 18 concurrent mode */}
          <div
            style={{
              display: "grid",
              gridTemplateRows: expanded ? "1fr" : "0fr",
              transition: "grid-template-rows 0.22s ease",
            }}
          >
            <div className="overflow-hidden">
              <div className="border-t border-emerald-200 divide-y divide-border/50">
                {realToll.booths.map((b, i) => (
                  <div key={b.id} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="w-6 h-6 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold text-emerald-700">{i + 1}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">{b.name}</p>
                      <p className="text-[10px] text-muted-foreground truncate">
                        {b.ref && <span className="font-bold text-primary mr-1">{b.ref}</span>}
                        {b.operator} · {b.uf}
                        {b.distFromRoute > 0 && <span className="ml-1 text-muted-foreground/60">({b.distFromRoute}m da rota)</span>}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold text-foreground">{fmtCurrency(b.adjustedValue)}</p>
                      <p className="text-[10px] text-muted-foreground">base {fmtCurrency(b.baseValue)}</p>
                    </div>
                  </div>
                ))}
                <div className="px-4 py-2.5 bg-emerald-50/70 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[10px] text-emerald-600">
                    <ExternalLink className="w-3 h-3" />
                    <span>Dados: OpenStreetMap · Tarifas: Res. ANTT 6.076/2026 · Portaria SUROC 4/2026</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground">Atualizado {realToll.fetchedAt}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Nota de estimativa */}
      {!loadingTolls && !isReal && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200">
          <WifiOff className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <p className="text-[10px] text-amber-700">
            Dados OSM indisponíveis para esta rota — usando estimativa por densidade de praças ANTT/DNIT
          </p>
        </div>
      )}
    </div>
  );
}
