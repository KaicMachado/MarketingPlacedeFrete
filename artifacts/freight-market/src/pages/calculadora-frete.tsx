import { useState, useCallback } from "react";
import { useAuth } from "@/contexts/auth-context";
import { getAuthOptions } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calculator, Truck, Scale, Package, MapPin, Navigation,
  DollarSign, ShieldCheck, AlertTriangle, CheckCircle2, TrendingUp,
  ChevronDown, ChevronUp, Loader2, RefreshCcw, Info, Zap,
  BarChart3, BadgeCheck, Receipt, FileText, Percent,
} from "lucide-react";

const VEHICLE_TYPES = [
  "VUC","Toco","Truck","Bitruck","Carreta","Carreta LS",
  "Bi-trem","Vanderleia","Romeu e Julieta","Van / Utilitário","Moto",
];

const CARGO_TYPES = [
  "Geral","Granel Sólido","Granel Líquido","Frigorificado","Congelado",
  "Perecível","Químico","Perigoso","Valores","Agrícola","Industrial",
  "Papel / Celulose","Madeira","Veículos","Outros",
];

const ESTADOS = [
  "AC","AL","AM","AP","BA","CE","DF","ES","GO","MA",
  "MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN",
  "RO","RR","RS","SC","SE","SP","TO",
];

function fmtCurrency(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function fmtNumber(v: number, decimals = 2) {
  return v.toLocaleString("pt-BR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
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
  return (
    <input {...props} className={cn("w-full h-10 px-3 rounded-xl border border-border bg-background text-sm font-medium text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition", className)} />
  );
}
function Select({ children, className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={cn("w-full h-10 px-3 rounded-xl border border-border bg-background text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition", className)}>
      {children}
    </select>
  );
}
function Section({ title, icon: Icon, children, defaultOpen = true }: {
  title: string; icon: React.ElementType; children: React.ReactNode; defaultOpen?: boolean;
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

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex items-center gap-3 cursor-pointer">
      <div onClick={() => onChange(!checked)}
        className={cn("w-10 h-5.5 rounded-full relative transition-all duration-200 flex-shrink-0 cursor-pointer",
          checked ? "bg-primary" : "bg-border")}>
        <div className={cn("w-4 h-4 rounded-full bg-white shadow absolute top-0.5 transition-all duration-200",
          checked ? "left-5.5" : "left-0.5")} />
      </div>
      <span className="text-sm font-medium text-foreground">{label}</span>
    </label>
  );
}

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
  origin: "", destination: "", distanceKm: "", originUF: "SP", destUF: "SP",
  cargoType: "Geral", weightKg: "", volumeM3: "",
  vehicleType: "Truck", operationType: "lotacao" as "lotacao"|"fracionado",
  // Adicionais
  tollValue: "", cargoValue: "", insurancePercent: "", grisPercent: "0.30",
  adValoremPercent: "", adminFee: "",
  // Impostos
  applyIcms: true, icmsPercent: "12",
  applyIss: false, issPercent: "2.5",
  applyPisCofins: false, pisCofinsPercent: "3.65",
  // Extras
  isDangerousCargo: false, desiredMarginPercent: "15",
};

const MODEL_COLORS = ["blue","violet","emerald","amber","primary"] as const;
const MODEL_BG = ["bg-blue-50 border-blue-200 text-blue-700","bg-violet-50 border-violet-200 text-violet-700","bg-emerald-50 border-emerald-200 text-emerald-700","bg-amber-50 border-amber-200 text-amber-700","bg-primary/5 border-primary/30 text-primary"];

export default function CalculadoraFrete() {
  const { token } = useAuth() as any;
  const [form, setForm] = useState(DEFAULT_FORM);
  const [result, setResult] = useState<CalcResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }));
  const setBool = (k: string) => (v: boolean) => setForm(p => ({ ...p, [k]: v }));

  const calculate = useCallback(async () => {
    if (!form.distanceKm || !form.weightKg || !form.vehicleType) {
      setError("Preencha distância, peso e tipo de veículo");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const payload = {
        origin: `${form.origin} - ${form.originUF}`,
        destination: `${form.destination} - ${form.destUF}`,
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
        applyIcms: form.applyIcms,
        icmsPercent: form.icmsPercent ? Number(form.icmsPercent) : 12,
        applyIss: form.applyIss,
        issPercent: form.issPercent ? Number(form.issPercent) : 2.5,
        applyPisCofins: form.applyPisCofins,
        pisCofinsPercent: form.pisCofinsPercent ? Number(form.pisCofinsPercent) : 3.65,
        isDangerousCargo: form.isDangerousCargo,
        desiredMarginPercent: form.desiredMarginPercent ? Number(form.desiredMarginPercent) : 15,
      };

      const res = await fetch("/api/freight-calculator/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.message || "Erro no cálculo"); }
      const data = await res.json();
      setResult(data);
    } catch (e: any) {
      setError(e.message);
    } finally { setLoading(false); }
  }, [form, token]);

  const resetForm = () => { setForm(DEFAULT_FORM); setResult(null); setError(null); };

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
            Cálculo inteligente com conformidade ANTT — 5 modelos de precificação em tempo real
          </p>
        </div>
        <button onClick={resetForm} className="flex items-center gap-2 border border-border text-muted-foreground px-3 py-2 rounded-xl text-xs font-bold hover:text-foreground hover:border-primary/30 transition shrink-0">
          <RefreshCcw className="w-3.5 h-3.5" /> Limpar
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">

        {/* ─── FORMULÁRIO (col-span-3) ─── */}
        <div className="lg:col-span-3 space-y-4">

          {/* Rota */}
          <Section title="Rota de Transporte" icon={Navigation}>
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <Label>Cidade de Origem</Label>
                  <Input value={form.origin} onChange={set("origin")} placeholder="Ex: São Paulo" />
                </div>
                <div>
                  <Label>Estado (UF)</Label>
                  <Select value={form.originUF} onChange={set("originUF")}>
                    {ESTADOS.map(e => <option key={e}>{e}</option>)}
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <Label>Cidade de Destino</Label>
                  <Input value={form.destination} onChange={set("destination")} placeholder="Ex: Curitiba" />
                </div>
                <div>
                  <Label>Estado (UF)</Label>
                  <Select value={form.destUF} onChange={set("destUF")}>
                    {ESTADOS.map(e => <option key={e}>{e}</option>)}
                  </Select>
                </div>
              </div>
              <div>
                <Label tip="Distância total em quilômetros entre origem e destino">Distância (km) *</Label>
                <Input type="number" value={form.distanceKm} onChange={set("distanceKm")} placeholder="Ex: 450" min="1" />
              </div>
            </div>
          </Section>

          {/* Carga */}
          <Section title="Dados da Carga" icon={Package}>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Peso (kg) *</Label>
                  <Input type="number" value={form.weightKg} onChange={set("weightKg")} placeholder="Ex: 12000" min="1" />
                </div>
                <div>
                  <Label tip="Volume para cálculo de cubagem. 1m³ = 300kg">Volume (m³)</Label>
                  <Input type="number" step="0.01" value={form.volumeM3} onChange={set("volumeM3")} placeholder="Ex: 40" />
                </div>
              </div>
              <div>
                <Label>Tipo de Carga</Label>
                <Select value={form.cargoType} onChange={set("cargoType")}>
                  {CARGO_TYPES.map(c => <option key={c}>{c}</option>)}
                </Select>
              </div>
              <div className="flex items-center gap-4 pt-1">
                <Toggle checked={form.isDangerousCargo} onChange={setBool("isDangerousCargo")} label="Carga perigosa (+30% ANTT)" />
              </div>
            </div>
          </Section>

          {/* Veículo */}
          <Section title="Tipo de Veículo e Operação" icon={Truck}>
            <div className="space-y-3">
              <div>
                <Label>Tipo de Veículo *</Label>
                <Select value={form.vehicleType} onChange={set("vehicleType")}>
                  {VEHICLE_TYPES.map(v => <option key={v}>{v}</option>)}
                </Select>
              </div>
              <div>
                <Label>Tipo de Operação</Label>
                <div className="flex gap-2">
                  {(["lotacao","fracionado"] as const).map(op => (
                    <button key={op} onClick={() => setForm(p => ({ ...p, operationType: op }))}
                      className={cn("flex-1 py-2 rounded-xl border text-sm font-bold capitalize transition",
                        form.operationType === op ? "border-primary bg-primary/5 text-primary" : "border-border text-muted-foreground hover:border-primary/30")}>
                      {op === "lotacao" ? "Carga Fechada (CL)" : "Carga Fracionada (LTL)"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Section>

          {/* Custos adicionais */}
          <Section title="Custos Adicionais" icon={DollarSign} defaultOpen={false}>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label tip="Valor total de pedágio da rota (R$)">Pedágio (R$)</Label>
                  <Input type="number" step="0.01" value={form.tollValue} onChange={set("tollValue")} placeholder="0,00" />
                </div>
                <div>
                  <Label tip="Taxas administrativas fixas (R$)">Despesas Administrativas (R$)</Label>
                  <Input type="number" step="0.01" value={form.adminFee} onChange={set("adminFee")} placeholder="0,00" />
                </div>
              </div>
              <div>
                <Label tip="Valor declarado da mercadoria para cálculo dos percentuais abaixo">Valor da Mercadoria (R$)</Label>
                <Input type="number" step="0.01" value={form.cargoValue} onChange={set("cargoValue")} placeholder="0,00" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label tip="Seguro de carga (% sobre valor da mercadoria)">Seguro (%)</Label>
                  <Input type="number" step="0.01" value={form.insurancePercent} onChange={set("insurancePercent")} placeholder="0.30" />
                </div>
                <div>
                  <Label tip="Gerenciamento de Risco Intensificado (% sobre o valor da mercadoria)">GRIS (%)</Label>
                  <Input type="number" step="0.01" value={form.grisPercent} onChange={set("grisPercent")} placeholder="0.30" />
                </div>
                <div>
                  <Label tip="Ad Valorem — percentual sobre o valor da mercadoria">Ad Valorem (%)</Label>
                  <Input type="number" step="0.01" value={form.adValoremPercent} onChange={set("adValoremPercent")} placeholder="0.00" />
                </div>
              </div>
            </div>
          </Section>

          {/* Impostos */}
          <Section title="Impostos e Tributos" icon={Receipt} defaultOpen={false}>
            <div className="space-y-4">
              <div className="space-y-3">
                <div className={cn("p-3 rounded-xl border transition", form.applyIcms ? "border-primary/30 bg-primary/5" : "border-border")}>
                  <div className="flex items-center justify-between mb-2">
                    <Toggle checked={form.applyIcms} onChange={setBool("applyIcms")} label="ICMS sobre o frete" />
                  </div>
                  {form.applyIcms && (
                    <div>
                      <Label>Alíquota ICMS (%)</Label>
                      <Input type="number" step="0.1" value={form.icmsPercent} onChange={set("icmsPercent")} placeholder="12" />
                      <p className="text-xs text-muted-foreground mt-1">Alíquota estadual do destino. Padrão inter-estadual: 12%</p>
                    </div>
                  )}
                </div>

                <div className={cn("p-3 rounded-xl border transition", form.applyIss ? "border-primary/30 bg-primary/5" : "border-border")}>
                  <div className="flex items-center justify-between mb-2">
                    <Toggle checked={form.applyIss} onChange={setBool("applyIss")} label="ISS (Imposto Sobre Serviços)" />
                  </div>
                  {form.applyIss && (
                    <div>
                      <Label>Alíquota ISS (%)</Label>
                      <Input type="number" step="0.1" value={form.issPercent} onChange={set("issPercent")} placeholder="2.5" />
                    </div>
                  )}
                </div>

                <div className={cn("p-3 rounded-xl border transition", form.applyPisCofins ? "border-primary/30 bg-primary/5" : "border-border")}>
                  <div className="flex items-center justify-between mb-2">
                    <Toggle checked={form.applyPisCofins} onChange={setBool("applyPisCofins")} label="PIS/COFINS" />
                  </div>
                  {form.applyPisCofins && (
                    <div>
                      <Label>Alíquota PIS/COFINS (%)</Label>
                      <Input type="number" step="0.01" value={form.pisCofinsPercent} onChange={set("pisCofinsPercent")} placeholder="3.65" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Section>

          {/* Margem */}
          <Section title="Sugestão de Preço" icon={TrendingUp} defaultOpen={false}>
            <div>
              <Label tip="Margem de lucro desejada para calcular o preço sugerido ao embarcador">Margem de Lucro Desejada (%)</Label>
              <Input type="number" step="1" value={form.desiredMarginPercent} onChange={set("desiredMarginPercent")} placeholder="15" />
              <p className="text-xs text-muted-foreground mt-1.5">O preço sugerido = total bruto + margem aplicada</p>
            </div>
          </Section>

          {/* Botão calcular */}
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

        {/* ─── RESULTADO (col-span-2) ─── */}
        <div className="lg:col-span-2 space-y-4">
          {!result ? (
            <div className="bg-card border border-dashed border-border rounded-3xl p-10 text-center flex flex-col items-center gap-4 sticky top-4">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                <BarChart3 className="w-8 h-8 text-primary/40" />
              </div>
              <div>
                <p className="font-display font-bold text-foreground">Resultado aparecerá aqui</p>
                <p className="text-sm text-muted-foreground mt-1">Preencha os dados e clique em Calcular Frete</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4 sticky top-4">

              {/* ── Valor total destaque ── */}
              <div className="bg-gradient-to-br from-primary/10 to-primary/5 border-2 border-primary/20 rounded-3xl p-6">
                <p className="text-xs font-bold text-primary uppercase tracking-widest mb-1 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Valor Recomendado (Total Bruto)
                </p>
                <p className="font-display text-4xl font-bold text-foreground mt-1">{fmtCurrency(result.totalGross)}</p>
                <div className="flex items-center gap-3 mt-3 flex-wrap">
                  <span className="text-sm text-muted-foreground">Base: <strong className="text-foreground">{fmtCurrency(result.recommendedModel.baseValue)}</strong></span>
                  {result.totalAdditional > 0 && <span className="text-sm text-muted-foreground">+ Custos: <strong className="text-foreground">{fmtCurrency(result.totalAdditional)}</strong></span>}
                  {result.totalTaxes > 0 && <span className="text-sm text-muted-foreground">+ Impostos: <strong className="text-foreground">{fmtCurrency(result.totalTaxes)}</strong></span>}
                </div>

                {/* Preço sugerido */}
                <div className="mt-4 bg-white/70 rounded-2xl px-4 py-3 border border-primary/15 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Preço Sugerido ao Embarcador</p>
                    <p className="font-display text-xl font-bold text-primary">{fmtCurrency(result.suggestedPrice)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Margem</p>
                    <span className="flex items-center gap-1 text-sm font-bold text-emerald-600">
                      <TrendingUp className="w-3.5 h-3.5" /> {result.profitMarginPercent}%
                    </span>
                  </div>
                </div>
              </div>

              {/* ── ANTT ── */}
              <div className={cn("rounded-2xl border p-4", result.recommendedModel.baseValue < result.anttMinimum ? "bg-red-50 border-red-200" : "bg-emerald-50 border-emerald-200")}>
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-bold uppercase tracking-widest flex items-center gap-1.5"
                    style={{ color: result.recommendedModel.baseValue < result.anttMinimum ? "#b91c1c" : "#15803d" }}>
                    <ShieldCheck className="w-3.5 h-3.5" /> Piso Mínimo ANTT
                  </p>
                  {result.recommendedModel.baseValue >= result.anttMinimum
                    ? <span className="text-xs font-bold text-emerald-700 flex items-center gap-1"><BadgeCheck className="w-3.5 h-3.5" /> Conforme</span>
                    : <span className="text-xs font-bold text-red-700 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Abaixo do mínimo</span>
                  }
                </div>
                <p className="font-display text-xl font-bold" style={{ color: result.recommendedModel.baseValue < result.anttMinimum ? "#b91c1c" : "#15803d" }}>
                  {fmtCurrency(result.anttMinimum)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  R$ {fmtNumber(result.anttCostPerKm)}/km · Faixa: {result.anttFaixa} · Res. 6.442/2021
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

              {/* ── Comparação de modelos ── */}
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-slate-50/50">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5 text-primary" /> Comparação de Modelos
                  </p>
                </div>
                <div className="divide-y divide-border">
                  {result.models.map((m, i) => {
                    const isRecommended = m.name === "Frete Final";
                    return (
                      <div key={m.name} className={cn("px-4 py-3 flex items-center justify-between gap-2 transition",
                        isRecommended ? "bg-primary/5" : "hover:bg-slate-50/50")}>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full border", MODEL_BG[Math.min(i, MODEL_BG.length - 1)])}>
                              {m.name}
                            </span>
                            {isRecommended && <BadgeCheck className="w-3.5 h-3.5 text-primary" />}
                            {m.isBelowAntt && <AlertTriangle className="w-3.5 h-3.5 text-red-500" />}
                          </div>
                          <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{m.description}</p>
                        </div>
                        <span className={cn("font-display font-bold text-sm shrink-0", isRecommended ? "text-primary" : m.isBelowAntt ? "text-red-500" : "text-foreground")}>
                          {fmtCurrency(m.baseValue)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* ── Breakdown ── */}
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-slate-50/50">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-primary" /> Composição do Valor
                  </p>
                </div>
                <div className="p-4 space-y-2">
                  {[
                    { label: "Frete base (modelo final)", value: result.recommendedModel.baseValue },
                    result.tollValue > 0 && { label: "Pedágio", value: result.tollValue },
                    result.insuranceValue > 0 && { label: "Seguro de Carga", value: result.insuranceValue },
                    result.grisValue > 0 && { label: "GRIS", value: result.grisValue },
                    result.adValoremValue > 0 && { label: "Ad Valorem", value: result.adValoremValue },
                    result.adminFee > 0 && { label: "Despesas Administrativas", value: result.adminFee },
                  ].filter(Boolean).map((item: any) => (
                    <div key={item.label} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{item.label}</span>
                      <span className="font-semibold text-foreground">{fmtCurrency(item.value)}</span>
                    </div>
                  ))}
                  {result.totalAdditional > 0 && (
                    <div className="flex items-center justify-between text-sm border-t border-border pt-2">
                      <span className="font-bold text-foreground">Subtotal</span>
                      <span className="font-bold text-foreground">{fmtCurrency(result.subtotalBeforeTaxes)}</span>
                    </div>
                  )}
                  {result.icmsValue > 0 && (
                    <div className="flex items-center justify-between text-sm text-amber-700">
                      <span>ICMS</span>
                      <span className="font-semibold">{fmtCurrency(result.icmsValue)}</span>
                    </div>
                  )}
                  {result.issValue > 0 && (
                    <div className="flex items-center justify-between text-sm text-amber-700">
                      <span>ISS</span>
                      <span className="font-semibold">{fmtCurrency(result.issValue)}</span>
                    </div>
                  )}
                  {result.pisCofinsValue > 0 && (
                    <div className="flex items-center justify-between text-sm text-amber-700">
                      <span>PIS/COFINS</span>
                      <span className="font-semibold">{fmtCurrency(result.pisCofinsValue)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t-2 border-primary/20 pt-2">
                    <span className="font-display font-bold text-foreground">Total Bruto</span>
                    <span className="font-display font-bold text-primary text-lg">{fmtCurrency(result.totalGross)}</span>
                  </div>
                  {result.totalTaxes > 0 && (
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <span>Total Líquido (sem impostos)</span>
                      <span className="font-semibold">{fmtCurrency(result.totalNet)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* ── Info do Veículo ── */}
              <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-primary" /> Análise de Carga / Veículo
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Peso Efetivo</p>
                    <p className="text-sm font-bold text-foreground">{fmtNumber(result.effectiveWeightKg, 0)} kg</p>
                    {result.cubedWeightKg > 0 && (
                      <p className="text-[10px] text-muted-foreground">{result.cubedWeightKg > result.effectiveWeightKg - result.cubedWeightKg ? "Peso cubado prevalece" : "Peso físico prevalece"}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Capacidade</p>
                    <p className="text-sm font-bold text-foreground">{result.vehicleCapacityTons} t</p>
                    <p className="text-[10px] text-muted-foreground">{result.loadFactor}% aproveitado</p>
                  </div>
                </div>
                {/* Barra de aproveitamento */}
                <div>
                  <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                    <span>Aproveitamento do veículo</span>
                    <span className={cn("font-bold", result.loadFactor > 90 ? "text-emerald-600" : result.loadFactor > 60 ? "text-primary" : "text-amber-600")}>
                      {result.loadFactor}%
                    </span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className={cn("h-full rounded-full transition-all", result.loadFactor > 90 ? "bg-emerald-500" : result.loadFactor > 60 ? "bg-primary" : "bg-amber-500")}
                      style={{ width: `${Math.min(result.loadFactor, 100)}%` }} />
                  </div>
                </div>
                {result.cubedWeightKg > 0 && (
                  <div className="text-xs text-muted-foreground bg-muted/40 rounded-xl p-3">
                    Peso cubado: <strong>{fmtNumber(result.cubedWeightKg, 0)} kg</strong> (fator 300 kg/m³)
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
