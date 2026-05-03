import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import {
  Calculator, Truck, DollarSign, Info, RotateCcw, ChevronDown, ChevronUp,
  Package, Fuel, Wrench, ShieldCheck, Receipt, TrendingUp, Users,
  Clock, BarChart3, AlertTriangle, CheckCircle2, Scale, Zap,
} from "lucide-react";

// ─── helpers ─────────────────────────────────────────────────────────────────
function fmtBRL(v: number) {
  if (!isFinite(v) || isNaN(v)) return "R$ –";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function fmtNum(v: number, d = 2) {
  if (!isFinite(v) || isNaN(v)) return "–";
  return v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
}
function pct(v: number) { return `${fmtNum(v)}%`; }
function n(s: string) { return parseFloat(s) || 0; }

// ─── mini UI ─────────────────────────────────────────────────────────────────
function Label({ children, tip }: { children: React.ReactNode; tip?: string }) {
  return (
    <label className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1.5">
      {children}
      {tip && <span title={tip}><Info className="w-3 h-3 text-muted-foreground/40 cursor-help" /></span>}
    </label>
  );
}
function Inp({ className, ...p }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input {...p} className={cn(
      "w-full h-10 px-3 rounded-xl border border-border bg-background text-sm font-medium",
      "text-foreground placeholder:text-muted-foreground/40 focus:outline-none",
      "focus:ring-2 focus:ring-primary/30 focus:border-primary transition", className,
    )} />
  );
}
function Sel({ children, className, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...p} className={cn(
      "w-full h-10 px-3 rounded-xl border border-border bg-background text-sm font-medium",
      "focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition", className,
    )}>
      {children}
    </select>
  );
}

function Sec({ num, title, icon: Icon, color = "bg-primary", children, defaultOpen = true, accent }: {
  num: number; title: string; icon: React.ElementType; color?: string;
  children: React.ReactNode; defaultOpen?: boolean; accent?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <button onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-muted/30 transition text-left gap-3">
        <div className="flex items-center gap-3">
          <div className={cn("w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs text-white shrink-0", color)}>{num}</div>
          <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Icon className="w-3.5 h-3.5 text-primary" />
          </div>
          <span className="font-display font-bold text-sm text-foreground">{title}</span>
          {accent && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">{accent}</span>}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>
      <div style={{ display: "grid", gridTemplateRows: open ? "1fr" : "0fr", transition: "grid-template-rows .25s ease" }}>
        <div className="overflow-hidden">
          <div className="px-5 pb-5 pt-2 border-t border-border/50">{children}</div>
        </div>
      </div>
    </div>
  );
}

function ResultRow({ label, value, sub, highlight, big, warn }: {
  label: string; value: string; sub?: string;
  highlight?: boolean; big?: boolean; warn?: boolean;
}) {
  return (
    <div className={cn(
      "flex items-center justify-between py-2.5 px-3 rounded-xl gap-2",
      highlight ? "bg-primary/8 border border-primary/20" : "",
      warn ? "bg-amber-50 border border-amber-200" : "",
      !highlight && !warn ? "hover:bg-muted/40" : "",
    )}>
      <div>
        <p className={cn("text-sm font-medium text-foreground", big && "font-bold")}>{label}</p>
        {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      </div>
      <p className={cn("font-bold text-sm shrink-0", big ? "text-lg" : "", highlight ? "text-primary" : warn ? "text-amber-700" : "text-foreground")}>
        {value}
      </p>
    </div>
  );
}

function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 py-1">
      <div className="h-px flex-1 bg-border" />
      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">{label}</span>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}

// ─── VEHICLE TYPES ────────────────────────────────────────────────────────────
const VEHICLE_OPTS = [
  "Moto", "Utilitário", "VUC", "Van", "3/4", "Toco", "Truck", "Bitruck", "Carreta",
];
const VEHICLE_CONSUMPTION: Record<string, number> = {
  "Moto": 25, "Utilitário": 12, "VUC": 8.5, "Van": 9, "3/4": 7.5,
  "Toco": 7.0, "Truck": 5.5, "Bitruck": 4.5, "Carreta": 3.2,
};
const VEHICLE_DEP_MONTHLY: Record<string, number> = {
  "Moto": 280, "Utilitário": 600, "VUC": 800, "Van": 950, "3/4": 1100,
  "Toco": 1500, "Truck": 2200, "Bitruck": 2800, "Carreta": 3800,
};

// ─── FORM ─────────────────────────────────────────────────────────────────────
interface DForm {
  // Veículo & Modelo
  vehicleType: string;
  modeloPagamento: "diaria_km" | "mensal" | "por_entrega";
  // Custos Fixos Mensais
  salarioMensal: string;     // salário/diária base do motorista
  depreciacaoMensal: string;
  seguroMensal: string;
  ipvaAnttMensal: string;    // IPVA + ANTT rateado mensal
  licenciamentoMensal: string;
  outrosFixos: string;
  // Variáveis (por km)
  dieselPreco: string;
  dieselConsumo: string;     // km/L
  pneusPorKm: string;        // R$/km
  manutencaoPorKm: string;   // R$/km
  lubrificacaoPorKm: string; // R$/km
  lavagemMensal: string;     // R$/mês → ÷ km totais
  // Operacional (por dia/entrega)
  pedagiosDia: string;       // R$/dia
  tdePorEntrega: string;     // TDE (taxa dificuldade entrega) por entrega
  trtDia: string;            // TRT (restrição trânsito) por dia
  entregasPorDia: string;    // qtd de entregas por dia
  // Operação
  kmPorDia: string;
  diasUteismes: string;
  // Proposta Diária + Km (modo fixo-variável)
  diariaProposta: string;   // R$/dia (componente fixo cobrado)
  kmProposto: string;       // R$/km (componente variável cobrado)
  // Seguro da Carga
  valorCargaMes: string;       // valor total das mercadorias transportadas/mês
  applyGris: boolean;
  grisPercent: string;         // GRIS %
  applyAdValorem: boolean;
  adValoremPercent: string;    // Ad Valorem %
  // Impostos
  applyIcms: boolean;
  icmsPercent: string;         // %
  applyIss: boolean;
  iss: string;                 // %
  applyPisCofins: boolean;
  pisCofinsPercent: string;    // %
  // Margem
  margemLucro: string;         // %
  // Cubagem (opcional)
  pesoRealKg: string;
  comprimentoM: string;
  larguraM: string;
  alturaM: string;
  fatorCubagem: string;      // padrão 300 kg/m³
}

const DEFAULT: DForm = {
  vehicleType: "VUC",
  modeloPagamento: "diaria_km",
  salarioMensal: "3500",
  depreciacaoMensal: "800",
  seguroMensal: "400",
  ipvaAnttMensal: "200",
  licenciamentoMensal: "80",
  outrosFixos: "0",
  dieselPreco: "7.35",
  dieselConsumo: "",
  pneusPorKm: "0.08",
  manutencaoPorKm: "0.12",
  lubrificacaoPorKm: "0.03",
  lavagemMensal: "200",
  pedagiosDia: "0",
  tdePorEntrega: "0",
  trtDia: "0",
  entregasPorDia: "10",
  kmPorDia: "80",
  diasUteismes: "22",
  diariaProposta: "",
  kmProposto: "",
  valorCargaMes: "",
  applyGris: false,
  grisPercent: "0.30",
  applyAdValorem: false,
  adValoremPercent: "0.20",
  applyIcms: false,
  icmsPercent: "12",
  applyIss: false,
  iss: "2.5",
  applyPisCofins: false,
  pisCofinsPercent: "3.65",
  margemLucro: "20",
  pesoRealKg: "",
  comprimentoM: "",
  larguraM: "",
  alturaM: "",
  fatorCubagem: "300",
};

// ─── COMPONENT ────────────────────────────────────────────────────────────────
export default function CalculadoraDistribuicao() {
  const [f, setF] = useState<DForm>(DEFAULT);
  const set = (k: keyof DForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setF(p => ({ ...p, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  // ─── Cálculos ──────────────────────────────────────────────────────────────
  const calc = useMemo(() => {
    const kmDia = n(f.kmPorDia);
    const diasMes = n(f.diasUteismes);
    const kmMes = kmDia * diasMes;
    const entregasDia = n(f.entregasPorDia);
    const entregasMes = entregasDia * diasMes;
    const consumo = n(f.dieselConsumo) || VEHICLE_CONSUMPTION[f.vehicleType] || 7;

    // ── Custos fixos mensais ──
    const fixSalario    = n(f.salarioMensal);
    const fixDep        = n(f.depreciacaoMensal) || VEHICLE_DEP_MONTHLY[f.vehicleType] || 1000;
    const fixSeguro     = n(f.seguroMensal);
    const fixIpvaAntt   = n(f.ipvaAnttMensal);
    const fixLicenc     = n(f.licenciamentoMensal);
    const fixOutros     = n(f.outrosFixos);
    const totalFixo     = fixSalario + fixDep + fixSeguro + fixIpvaAntt + fixLicenc + fixOutros;

    // ── Custos variáveis (por km × km totais) ──
    const dieselPorKm   = n(f.dieselPreco) / consumo;
    const pneuPorKm     = n(f.pneusPorKm);
    const manutPorKm    = n(f.manutencaoPorKm);
    const lubPorKm      = n(f.lubrificacaoPorKm);
    const totalVarPorKm = dieselPorKm + pneuPorKm + manutPorKm + lubPorKm;
    const lavagemPorKm  = kmMes > 0 ? n(f.lavagemMensal) / kmMes : 0;
    const totalVarMes   = (totalVarPorKm + lavagemPorKm) * kmMes;

    // ── Custos operacionais mensais ──
    const pedagioMes    = n(f.pedagiosDia) * diasMes;
    const tdeMes        = n(f.tdePorEntrega) * entregasMes;
    const trtMes        = n(f.trtDia) * diasMes;
    const totalOpMes    = pedagioMes + tdeMes + trtMes;

    // ── Seguro da Carga (GRIS + Ad Valorem) ──
    const valorCarga    = n(f.valorCargaMes);
    const grisMes       = f.applyGris      ? valorCarga * n(f.grisPercent)      / 100 : 0;
    const adValoremMes  = f.applyAdValorem ? valorCarga * n(f.adValoremPercent) / 100 : 0;
    const seguroCargaMes = grisMes + adValoremMes;

    // ── Total de custos operacionais (sem impostos) ──
    const totalCustoMes  = totalFixo + totalVarMes + totalOpMes + seguroCargaMes;
    const custoPorDia    = diasMes > 0 ? totalCustoMes / diasMes : 0;
    const custoPorKm     = kmMes  > 0 ? totalCustoMes / kmMes   : 0;
    const custoPorEntrega = entregasMes > 0 ? totalCustoMes / entregasMes : 0;

    // ── Impostos & Margem (todos "por dentro") ──
    const margem      = n(f.margemLucro) / 100;
    const icmsRate    = f.applyIcms      ? n(f.icmsPercent)      / 100 : 0;
    const issRate     = f.applyIss       ? n(f.iss)              / 100 : 0;
    const pisCofRate  = f.applyPisCofins ? n(f.pisCofinsPercent) / 100 : 0;

    // Preço final: custo / (1 – margem – ICMS – ISS – PIS/COFINS)
    const divisor = 1 - margem - icmsRate - issRate - pisCofRate;
    const priceMes   = divisor > 0 ? totalCustoMes   / divisor : totalCustoMes   * (1 + margem);
    const priceDia   = divisor > 0 ? custoPorDia     / divisor : custoPorDia     * (1 + margem);
    const priceKm    = divisor > 0 ? custoPorKm      / divisor : custoPorKm      * (1 + margem);
    const priceEnt   = divisor > 0 ? custoPorEntrega / divisor : custoPorEntrega * (1 + margem);

    const lucroMes      = priceMes * margem;
    const icmsMes       = priceMes * icmsRate;
    const issMes        = priceMes * issRate;
    const pisCofMes     = priceMes * pisCofRate;
    const totalImpostos = icmsMes + issMes + pisCofMes;

    // ── Diesel ──
    const litrosMes  = kmMes > 0 ? kmMes / consumo : 0;
    const dieselMes  = litrosMes * n(f.dieselPreco);

    // ── Proposta Fixo-Variável (Diária + Km) ──
    const diariaProp   = n(f.diariaProposta);
    const kmProp       = n(f.kmProposto);
    const hasProposta  = diariaProp > 0 || kmProp > 0;
    const recDiaria    = diariaProp * diasMes;          // receita componente fixo
    const recKm        = kmProp    * kmMes;             // receita componente variável
    const receitaTotalProp = recDiaria + recKm;
    // Aplica impostos sobre a receita proposta (mesma alíquota configurada)
    const impostosProp = receitaTotalProp * (icmsRate + issRate + pisCofRate);
    const receitaLiqProp = receitaTotalProp - impostosProp;
    const lucroProp    = receitaLiqProp - totalCustoMes;
    const margemProp   = receitaTotalProp > 0 ? lucroProp / receitaTotalProp * 100 : 0;
    const coberturaFixa = diariaProp > 0 ? recDiaria / (totalFixo > 0 ? totalFixo : 1) * 100 : 0;
    const coberturaVar  = kmProp > 0 ? recKm / (totalVarMes + totalOpMes > 0 ? totalVarMes + totalOpMes : 1) * 100 : 0;

    // ── Cubagem ──
    const pesoReal = n(f.pesoRealKg);
    const vol      = n(f.comprimentoM) * n(f.larguraM) * n(f.alturaM);
    const fator    = n(f.fatorCubagem) || 300;
    const pesoCub  = vol * fator;
    const pesoEfetivo = Math.max(pesoReal, pesoCub);

    return {
      kmMes, entregasMes, consumo, diasMes, kmDia,
      // Fixos
      fixSalario, fixDep, fixSeguro, fixIpvaAntt, fixLicenc, fixOutros, totalFixo,
      // Variáveis
      dieselPorKm, totalVarPorKm: totalVarPorKm + lavagemPorKm, totalVarMes,
      litrosMes, dieselMes,
      // Operacional
      pedagioMes, tdeMes, trtMes, totalOpMes,
      // Seguro de Carga
      grisMes, adValoremMes, seguroCargaMes,
      // Totais
      totalCustoMes, custoPorDia, custoPorKm, custoPorEntrega,
      // Impostos
      icmsMes, issMes, pisCofMes, totalImpostos,
      // Preço sugerido (calculado bottom-up)
      priceMes, priceDia, priceKm, priceEnt, lucroMes,
      // Proposta Fixo-Variável
      hasProposta, diariaProp, kmProp,
      recDiaria, recKm, receitaTotalProp, impostosProp, receitaLiqProp,
      lucroProp, margemProp, coberturaFixa, coberturaVar,
      // Cubagem
      pesoReal, pesoCub, pesoEfetivo, vol,
    };
  }, [f]);

  const resetAll = () => setF(DEFAULT);

  return (
    <div className="max-w-6xl space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 border border-orange-200 uppercase tracking-wide">
              Dedicado · Distribuição
            </span>
          </div>
          <p className="text-muted-foreground text-sm">
            Custos fixos + variáveis + operacionais · Diária · Por km · Por entrega · Cubagem
          </p>
        </div>
        <button onClick={resetAll}
          className="flex items-center gap-2 border border-border text-muted-foreground px-3 py-2 rounded-xl text-xs font-bold hover:text-foreground hover:border-primary/30 transition shrink-0">
          <RotateCcw className="w-3.5 h-3.5" /> Limpar
        </button>
      </div>

      {/* Explicação */}
      <div className="bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-orange-100 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 text-orange-600" />
          </div>
          <div>
            <p className="font-bold text-sm text-orange-900">Frete Dedicado com Distribuição</p>
            <p className="text-xs text-orange-700 mt-0.5 leading-relaxed">
              No modelo dedicado, o veículo fica à disposição exclusiva da contratante durante toda a operação.
              A remuneração combina <strong className="mx-1">valor fixo diário</strong> (cobre custos fixos) +
              <strong className="mx-1">por km rodado</strong> (cobre combustível e variáveis).
              O rateio das entregas define o custo unitário por nota fiscal distribuída.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        {/* ─── FORMULÁRIO ─── */}
        <div className="xl:col-span-3 space-y-3">

          {/* 1 - Veículo & Modelo */}
          <Sec num={1} title="Veículo & Modelo de Remuneração" icon={Truck} color="bg-blue-600">
            <div className="space-y-4 mt-2">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Tipo de Veículo</Label>
                  <Sel value={f.vehicleType} onChange={e => setF(p => ({ ...p, vehicleType: e.target.value, dieselConsumo: "" }))}>
                    {VEHICLE_OPTS.map(v => <option key={v}>{v}</option>)}
                  </Sel>
                </div>
                <div>
                  <Label>Modelo de Pagamento</Label>
                  <Sel value={f.modeloPagamento} onChange={set("modeloPagamento")}>
                    <option value="diaria_km">Diária + Por Km</option>
                    <option value="mensal">Fixo Mensal</option>
                    <option value="por_entrega">Por Entrega</option>
                  </Sel>
                </div>
              </div>

              {/* Sub-modo Fixo-Variável: só aparece no modelo Diária + Km */}
              {f.modeloPagamento === "diaria_km" && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
                      <TrendingUp className="w-3 h-3 text-white" />
                    </div>
                    <p className="text-xs font-bold text-blue-900">Simular Proposta Fixo-Variável</p>
                    <span className="ml-auto text-[10px] text-blue-600 font-semibold bg-blue-100 px-2 py-0.5 rounded-full">opcional</span>
                  </div>
                  <p className="text-[11px] text-blue-700 leading-relaxed">
                    Informe os valores que pretende cobrar. O sistema calcula receita total, cobertura de custos e margem real.
                    A <strong>diária</strong> cobre os custos fixos; o <strong>valor por km</strong> cobre os variáveis.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label tip="Componente fixo: valor cobrado por dia de operação, independente dos km rodados">
                        Diária cobrada (R$/dia)
                      </Label>
                      <Inp type="number" min={0} step={10} value={f.diariaProposta}
                        onChange={set("diariaProposta")} placeholder={`Sugestão: ${fmtBRL(calc.priceDia)}`} />
                    </div>
                    <div>
                      <Label tip="Componente variável: valor cobrado por cada km efetivamente rodado">
                        Valor por km (R$/km)
                      </Label>
                      <Inp type="number" min={0} step={0.01} value={f.kmProposto}
                        onChange={set("kmProposto")} placeholder={`Sugestão: ${fmtBRL(calc.priceKm)}`} />
                    </div>
                  </div>
                  {calc.hasProposta && (
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="bg-white border border-blue-200 rounded-lg p-2 text-center">
                        <p className="text-[10px] text-blue-600 font-semibold uppercase">Receita/mês</p>
                        <p className="text-sm font-black text-blue-900">{fmtBRL(calc.receitaTotalProp)}</p>
                      </div>
                      <div className={cn("border rounded-lg p-2 text-center",
                        calc.lucroProp >= 0 ? "bg-emerald-50 border-emerald-200" : "bg-red-50 border-red-200")}>
                        <p className={cn("text-[10px] font-semibold uppercase", calc.lucroProp >= 0 ? "text-emerald-700" : "text-red-700")}>Lucro/mês</p>
                        <p className={cn("text-sm font-black", calc.lucroProp >= 0 ? "text-emerald-800" : "text-red-800")}>{fmtBRL(calc.lucroProp)}</p>
                      </div>
                      <div className={cn("border rounded-lg p-2 text-center",
                        calc.margemProp >= 10 ? "bg-emerald-50 border-emerald-200" : calc.margemProp >= 0 ? "bg-amber-50 border-amber-200" : "bg-red-50 border-red-200")}>
                        <p className={cn("text-[10px] font-semibold uppercase",
                          calc.margemProp >= 10 ? "text-emerald-700" : calc.margemProp >= 0 ? "text-amber-700" : "text-red-700")}>Margem</p>
                        <p className={cn("text-sm font-black",
                          calc.margemProp >= 10 ? "text-emerald-800" : calc.margemProp >= 0 ? "text-amber-800" : "text-red-800")}>
                          {fmtNum(calc.margemProp, 1)}%
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </Sec>

          {/* 2 - Custos Fixos Mensais */}
          <Sec num={2} title="Custos Fixos Mensais" icon={DollarSign} color="bg-violet-600"
            accent={`Total: ${fmtBRL(calc.totalFixo)}/mês`}>
            <div className="space-y-3 mt-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label tip="Salário ou diária base do motorista">Salário/Diária Motorista (R$/mês)</Label>
                  <Inp type="number" min={0} value={f.salarioMensal} onChange={set("salarioMensal")} placeholder="Ex: 3500" />
                </div>
                <div>
                  <Label tip="Perda de valor do veículo por uso — recomendado ≥ 1,5% do valor do veículo/mês">
                    Depreciação (R$/mês)
                  </Label>
                  <Inp type="number" min={0} value={f.depreciacaoMensal}
                    onChange={set("depreciacaoMensal")}
                    placeholder={`Sugestão: ${VEHICLE_DEP_MONTHLY[f.vehicleType]}`} />
                </div>
                <div>
                  <Label tip="Seguro do veículo rateado por mês">Seguro Veículo (R$/mês)</Label>
                  <Inp type="number" min={0} value={f.seguroMensal} onChange={set("seguroMensal")} placeholder="Ex: 400" />
                </div>
                <div>
                  <Label tip="IPVA + RNTRC/ANTT divididos por 12">IPVA + ANTT (R$/mês)</Label>
                  <Inp type="number" min={0} value={f.ipvaAnttMensal} onChange={set("ipvaAnttMensal")} placeholder="Ex: 200" />
                </div>
                <div>
                  <Label>Licenciamento (R$/mês)</Label>
                  <Inp type="number" min={0} value={f.licenciamentoMensal} onChange={set("licenciamentoMensal")} placeholder="Ex: 80" />
                </div>
                <div>
                  <Label>Outros fixos (R$/mês)</Label>
                  <Inp type="number" min={0} value={f.outrosFixos} onChange={set("outrosFixos")} placeholder="0" />
                </div>
              </div>
            </div>
          </Sec>

          {/* 3 - Custos Variáveis */}
          <Sec num={3} title="Custos Variáveis (por km)" icon={Fuel} color="bg-emerald-600"
            accent={`${fmtBRL(calc.totalVarPorKm)}/km`}>
            <div className="space-y-3 mt-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label tip="Preço atual do diesel na bomba">Diesel (R$/litro)</Label>
                  <Inp type="number" min={0} step={0.01} value={f.dieselPreco} onChange={set("dieselPreco")} />
                </div>
                <div>
                  <Label tip="Consumo médio com carga. Deixe em branco para usar o valor padrão do veículo.">
                    Consumo (km/L)
                  </Label>
                  <Inp type="number" min={0} step={0.1} value={f.dieselConsumo}
                    onChange={set("dieselConsumo")}
                    placeholder={`Padrão: ${VEHICLE_CONSUMPTION[f.vehicleType]} km/L`} />
                </div>
                <div>
                  <Label tip="Custo de pneus por km rodado. Média mercado: R$ 0,05–0,15/km">Pneus (R$/km)</Label>
                  <Inp type="number" min={0} step={0.01} value={f.pneusPorKm} onChange={set("pneusPorKm")} />
                </div>
                <div>
                  <Label tip="Manutenção preventiva + corretiva. Média: R$ 0,10–0,20/km">Manutenção (R$/km)</Label>
                  <Inp type="number" min={0} step={0.01} value={f.manutencaoPorKm} onChange={set("manutencaoPorKm")} />
                </div>
                <div>
                  <Label>Lubrificação/Óleo (R$/km)</Label>
                  <Inp type="number" min={0} step={0.01} value={f.lubrificacaoPorKm} onChange={set("lubrificacaoPorKm")} />
                </div>
                <div>
                  <Label>Lavagem/Higienização (R$/mês)</Label>
                  <Inp type="number" min={0} value={f.lavagemMensal} onChange={set("lavagemMensal")} placeholder="Ex: 200" />
                </div>
              </div>
              {/* Referência diesel */}
              {calc.litrosMes > 0 && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  <p className="text-xs text-emerald-700 font-semibold">
                    Diesel estimado: <strong>{fmtNum(calc.litrosMes, 0)} L/mês</strong>
                    {" · "}<strong>{fmtBRL(calc.dieselMes)}/mês</strong>
                    {" · "}{fmtBRL(calc.dieselPorKm)}/km
                  </p>
                </div>
              )}
            </div>
          </Sec>

          {/* 4 - Custos Operacionais */}
          <Sec num={4} title="Custos Operacionais" icon={Receipt} color="bg-amber-600"
            accent={`${fmtBRL(calc.totalOpMes)}/mês`}>
            <div className="space-y-3 mt-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label tip="Soma de pedágios pagos por dia na rota">Pedágios por dia (R$)</Label>
                  <Inp type="number" min={0} step={0.5} value={f.pedagiosDia} onChange={set("pedagiosDia")} placeholder="0" />
                </div>
                <div>
                  <Label tip="TDE — Taxa por dificuldade de entrega: condomínio, zona restrita, escada, etc.">
                    TDE por entrega (R$)
                  </Label>
                  <Inp type="number" min={0} step={0.5} value={f.tdePorEntrega} onChange={set("tdePorEntrega")} placeholder="0" />
                </div>
                <div>
                  <Label tip="TRT — Taxa de Restrição de Trânsito: rodízio, ZMRC, janela horária, etc.">
                    TRT por dia (R$)
                  </Label>
                  <Inp type="number" min={0} step={0.5} value={f.trtDia} onChange={set("trtDia")} placeholder="0" />
                </div>
                <div>
                  <Label>Entregas por dia</Label>
                  <Inp type="number" min={1} value={f.entregasPorDia} onChange={set("entregasPorDia")} placeholder="10" />
                </div>
              </div>
            </div>
          </Sec>

          {/* 5 - Dados da Operação */}
          <Sec num={5} title="Dados da Operação" icon={Clock} color="bg-slate-600"
            accent={`${fmtNum(calc.kmMes, 0)} km/mês`}>
            <div className="space-y-3 mt-2">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label>Km por dia</Label>
                  <Inp type="number" min={0} value={f.kmPorDia} onChange={set("kmPorDia")} placeholder="80" />
                </div>
                <div>
                  <Label>Dias úteis/mês</Label>
                  <Inp type="number" min={1} max={31} value={f.diasUteismes} onChange={set("diasUteismes")} placeholder="22" />
                </div>
                <div>
                  <Label>Km totais/mês</Label>
                  <div className="flex items-center h-10 px-3 rounded-xl border border-border bg-muted/50 text-sm font-bold text-foreground">
                    {fmtNum(calc.kmMes, 0)} km
                  </div>
                </div>
              </div>
            </div>
          </Sec>

          {/* 6 - Seguro da Carga */}
          <Sec num={6} title="Seguro da Carga" icon={ShieldCheck} color="bg-teal-600"
            accent={calc.seguroCargaMes > 0 ? `${fmtBRL(calc.seguroCargaMes)}/mês` : undefined}>
            <div className="space-y-3 mt-2">
              <p className="text-xs text-muted-foreground leading-relaxed">
                <strong>GRIS</strong> (Gerenciamento de Risco) e <strong>Ad Valorem</strong> são cobrados sobre o valor das
                mercadorias e repassados como custo ao tomador do serviço. Insira o valor total das cargas transportadas por mês.
              </p>
              <div>
                <Label tip="Valor total das mercadorias transportadas por mês (NF somadas)">Valor das Mercadorias / Mês (R$)</Label>
                <Inp type="number" min={0} step={100} value={f.valorCargaMes} onChange={set("valorCargaMes")} placeholder="Ex: 500000" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {/* GRIS */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="gris-chk" checked={f.applyGris}
                      onChange={e => setF(p => ({ ...p, applyGris: e.target.checked }))}
                      className="w-4 h-4 accent-primary rounded" />
                    <label htmlFor="gris-chk" className="text-sm font-medium text-foreground cursor-pointer">
                      GRIS (%)
                    </label>
                  </div>
                  <Inp type="number" min={0} max={5} step={0.05} value={f.grisPercent}
                    onChange={set("grisPercent")} disabled={!f.applyGris}
                    className={cn(!f.applyGris && "opacity-40")}
                    placeholder="0.30" />
                  {f.applyGris && calc.grisMes > 0 && (
                    <p className="text-xs text-teal-700 font-semibold">{fmtBRL(calc.grisMes)}/mês</p>
                  )}
                </div>
                {/* Ad Valorem */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="adv-chk" checked={f.applyAdValorem}
                      onChange={e => setF(p => ({ ...p, applyAdValorem: e.target.checked }))}
                      className="w-4 h-4 accent-primary rounded" />
                    <label htmlFor="adv-chk" className="text-sm font-medium text-foreground cursor-pointer">
                      Ad Valorem (%)
                    </label>
                  </div>
                  <Inp type="number" min={0} max={5} step={0.05} value={f.adValoremPercent}
                    onChange={set("adValoremPercent")} disabled={!f.applyAdValorem}
                    className={cn(!f.applyAdValorem && "opacity-40")}
                    placeholder="0.20" />
                  {f.applyAdValorem && calc.adValoremMes > 0 && (
                    <p className="text-xs text-teal-700 font-semibold">{fmtBRL(calc.adValoremMes)}/mês</p>
                  )}
                </div>
              </div>
            </div>
          </Sec>

          {/* 7 - Impostos & Margem */}
          <Sec num={7} title="Impostos & Margem" icon={TrendingUp} color="bg-rose-600">
            <div className="space-y-4 mt-2">
              <p className="text-xs text-muted-foreground leading-relaxed">
                Todos os impostos são calculados <strong>por dentro</strong> (incidem sobre o preço de venda).
                O preço final já os absorve para garantir a margem pretendida.
              </p>

              {/* Margem */}
              <div>
                <Label tip="Percentual de lucro desejado sobre o preço final cobrado">Margem de Lucro Pretendida (%)</Label>
                <Inp type="number" min={0} max={80} step={0.5} value={f.margemLucro} onChange={set("margemLucro")} />
              </div>

              <div className="border-t border-border pt-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Impostos sobre o Frete</p>
                <div className="space-y-3">

                  {/* ICMS */}
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex items-center gap-2 shrink-0">
                      <input type="checkbox" id="icms-chk" checked={f.applyIcms}
                        onChange={e => setF(p => ({ ...p, applyIcms: e.target.checked }))}
                        className="w-4 h-4 accent-primary rounded" />
                      <label htmlFor="icms-chk" className="text-sm font-medium text-foreground cursor-pointer w-36">
                        ICMS – Transporte (%)
                      </label>
                    </div>
                    <Inp type="number" min={0} max={25} step={0.5} value={f.icmsPercent}
                      onChange={set("icmsPercent")} disabled={!f.applyIcms}
                      className={cn("max-w-[80px]", !f.applyIcms && "opacity-40")} />
                    {f.applyIcms && calc.icmsMes > 0 && (
                      <span className="text-xs text-rose-700 font-semibold">{fmtBRL(calc.icmsMes)}/mês</span>
                    )}
                  </div>

                  {/* ISS */}
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex items-center gap-2 shrink-0">
                      <input type="checkbox" id="iss-dist" checked={f.applyIss}
                        onChange={e => setF(p => ({ ...p, applyIss: e.target.checked }))}
                        className="w-4 h-4 accent-primary rounded" />
                      <label htmlFor="iss-dist" className="text-sm font-medium text-foreground cursor-pointer w-36">
                        ISS – Município (%)
                      </label>
                    </div>
                    <Inp type="number" min={0} max={5} step={0.5} value={f.iss}
                      onChange={set("iss")} disabled={!f.applyIss}
                      className={cn("max-w-[80px]", !f.applyIss && "opacity-40")} />
                    {f.applyIss && calc.issMes > 0 && (
                      <span className="text-xs text-rose-700 font-semibold">{fmtBRL(calc.issMes)}/mês</span>
                    )}
                  </div>

                  {/* PIS/COFINS */}
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex items-center gap-2 shrink-0">
                      <input type="checkbox" id="piscof-chk" checked={f.applyPisCofins}
                        onChange={e => setF(p => ({ ...p, applyPisCofins: e.target.checked }))}
                        className="w-4 h-4 accent-primary rounded" />
                      <label htmlFor="piscof-chk" className="text-sm font-medium text-foreground cursor-pointer w-36">
                        PIS/COFINS (%)
                      </label>
                    </div>
                    <Inp type="number" min={0} max={10} step={0.05} value={f.pisCofinsPercent}
                      onChange={set("pisCofinsPercent")} disabled={!f.applyPisCofins}
                      className={cn("max-w-[80px]", !f.applyPisCofins && "opacity-40")} />
                    {f.applyPisCofins && calc.pisCofMes > 0 && (
                      <span className="text-xs text-rose-700 font-semibold">{fmtBRL(calc.pisCofMes)}/mês</span>
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed">
                  ICMS incide sobre transporte interestadual/intermunicipal (verificar convênio do estado).
                  ISS incide para transportadores optantes do Simples ou serviços dentro do município.
                  PIS/COFINS: 3,65% (Lucro Presumido) ou 9,25% (Lucro Real).
                </p>
              </div>
            </div>
          </Sec>

          {/* 8 - Cubagem (opcional) */}
          <Sec num={8} title="Cubagem & Peso Tarifado" icon={Scale} color="bg-indigo-600" defaultOpen={false}>
            <div className="space-y-3 mt-2">
              <p className="text-xs text-muted-foreground">
                Em distribuição, o peso cubado muitas vezes supera o peso real. A cobrança é feita pelo <strong>maior entre os dois</strong>.
                Fórmula: <code className="text-xs bg-muted px-1 rounded">C × L × A × fator</code>
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Peso real (kg)</Label>
                  <Inp type="number" min={0} value={f.pesoRealKg} onChange={set("pesoRealKg")} placeholder="Ex: 50" />
                </div>
                <div>
                  <Label tip="Fator padrão ANTT/mercado: 300 kg/m³">Fator cubagem (kg/m³)</Label>
                  <Inp type="number" min={100} max={500} value={f.fatorCubagem} onChange={set("fatorCubagem")} />
                </div>
                <div>
                  <Label>Comprimento (m)</Label>
                  <Inp type="number" min={0} step={0.01} value={f.comprimentoM} onChange={set("comprimentoM")} placeholder="Ex: 1.20" />
                </div>
                <div>
                  <Label>Largura (m)</Label>
                  <Inp type="number" min={0} step={0.01} value={f.larguraM} onChange={set("larguraM")} placeholder="Ex: 0.80" />
                </div>
                <div>
                  <Label>Altura (m)</Label>
                  <Inp type="number" min={0} step={0.01} value={f.alturaM} onChange={set("alturaM")} placeholder="Ex: 1.00" />
                </div>
              </div>
              {calc.vol > 0 && (
                <div className={cn("rounded-xl p-3 border text-sm", calc.pesoCub > calc.pesoReal
                  ? "bg-amber-50 border-amber-200 text-amber-800"
                  : "bg-emerald-50 border-emerald-200 text-emerald-800")}>
                  <div className="flex items-center gap-2 mb-1">
                    {calc.pesoCub > calc.pesoReal
                      ? <AlertTriangle className="w-4 h-4 text-amber-600" />
                      : <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                    <span className="font-bold">
                      {calc.pesoCub > calc.pesoReal
                        ? "Peso cubado é maior — cobrança pelo volume"
                        : "Peso real é maior — cobrança pelo peso"}
                    </span>
                  </div>
                  <p className="text-xs">
                    Volume: {fmtNum(calc.vol, 3)} m³ · Peso cubado: <strong>{fmtNum(calc.pesoCub, 1)} kg</strong> · Peso real: <strong>{fmtNum(calc.pesoReal, 1)} kg</strong>
                    {" · "}Peso tarifado: <strong>{fmtNum(calc.pesoEfetivo, 1)} kg</strong>
                  </p>
                </div>
              )}
            </div>
          </Sec>
        </div>

        {/* ─── RESULTADO ─── */}
        <div className="xl:col-span-2">
          <div className="sticky top-4 space-y-3">
            <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
              {/* Header resultado */}
              <div className="bg-gradient-to-br from-orange-500 to-amber-600 px-5 py-4">
                <div className="flex items-center gap-2 mb-1">
                  <BarChart3 className="w-5 h-5 text-white" />
                  <p className="font-bold text-white text-base">Resultado do Cálculo</p>
                </div>
                <p className="text-xs text-orange-100">
                  {f.vehicleType} · {fmtNum(calc.kmDia, 0)} km/dia · {calc.diasMes} dias/mês
                </p>
              </div>

              <div className="px-4 py-4 space-y-0.5">

                {/* Custos mensais */}
                <Divider label="Composição de Custos / Mês" />
                <ResultRow label="Custos Fixos" value={fmtBRL(calc.totalFixo)} sub="Salário, depreciação, seguro, IPVA..." />
                <ResultRow label="Custos Variáveis" value={fmtBRL(calc.totalVarMes)}
                  sub={`${fmtNum(calc.kmMes, 0)} km × ${fmtBRL(calc.totalVarPorKm)}/km`} />
                <ResultRow label="Custos Operacionais" value={fmtBRL(calc.totalOpMes)} sub="Pedágio, TDE, TRT" />
                {calc.seguroCargaMes > 0 && (
                  <ResultRow label="Seguro da Carga" value={fmtBRL(calc.seguroCargaMes)} sub="GRIS + Ad Valorem" />
                )}
                <ResultRow label="Custo Total Mensal" value={fmtBRL(calc.totalCustoMes)} big />

                <div className="pt-2" />
                <Divider label="Custo Unitário (sem impostos)" />
                <ResultRow label="Custo por Dia" value={fmtBRL(calc.custoPorDia)} sub={`${fmtNum(calc.kmDia, 0)} km/dia`} />
                <ResultRow label="Custo por Km" value={fmtBRL(calc.custoPorKm)} />
                <ResultRow label="Custo por Entrega" value={fmtBRL(calc.custoPorEntrega)}
                  sub={`Rateio: ${fmtNum(calc.entregasMes, 0)} entregas/mês`} />

                <div className="pt-2" />
                <Divider label="Impostos & Margem sobre o Preço Final" />
                <ResultRow label="Diesel" value={fmtBRL(calc.dieselMes)}
                  sub={`${fmtNum(calc.litrosMes, 0)} L/mês · ${fmtBRL(calc.dieselPorKm)}/km`} />
                {f.applyIcms && calc.icmsMes > 0 && (
                  <ResultRow label={`ICMS (${pct(n(f.icmsPercent))})`} value={fmtBRL(calc.icmsMes)} />
                )}
                {f.applyIss && calc.issMes > 0 && (
                  <ResultRow label={`ISS (${pct(n(f.iss))})`} value={fmtBRL(calc.issMes)} />
                )}
                {f.applyPisCofins && calc.pisCofMes > 0 && (
                  <ResultRow label={`PIS/COFINS (${pct(n(f.pisCofinsPercent))})`} value={fmtBRL(calc.pisCofMes)} />
                )}
                {calc.totalImpostos > 0 && (
                  <ResultRow label="Total de Impostos" value={fmtBRL(calc.totalImpostos)} />
                )}
                <ResultRow label={`Lucro Pretendido (${pct(n(f.margemLucro))})`} value={fmtBRL(calc.lucroMes)} />

                <div className="pt-1" />
                <div className="grid grid-cols-1 gap-2 py-2">
                  {f.modeloPagamento === "diaria_km" && (
                    <>
                      {/* Preços sugeridos (bottom-up) */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-primary/5 border border-primary/20 rounded-xl px-3 py-3 text-center">
                          <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wide mb-0.5">Diária mínima</p>
                          <p className="text-xl font-black text-primary">{fmtBRL(calc.priceDia)}</p>
                          <p className="text-[10px] text-muted-foreground">/dia</p>
                        </div>
                        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-3 text-center">
                          <p className="text-[10px] text-emerald-700 font-semibold uppercase tracking-wide mb-0.5">Km mínimo</p>
                          <p className="text-xl font-black text-emerald-700">{fmtBRL(calc.priceKm)}</p>
                          <p className="text-[10px] text-emerald-600">/km rodado</p>
                        </div>
                      </div>

                      {/* Análise da proposta fixo-variável */}
                      {calc.hasProposta && (
                        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-3">
                          <p className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                            <TrendingUp className="w-3.5 h-3.5" /> Análise da Proposta Fixo-Variável
                          </p>

                          {/* Composição da receita */}
                          <div className="space-y-1.5">
                            <div className="flex justify-between text-xs">
                              <span className="text-blue-700">Diária ({fmtBRL(calc.diariaProp)} × {calc.diasMes} dias)</span>
                              <span className="font-bold text-blue-900">{fmtBRL(calc.recDiaria)}</span>
                            </div>
                            <div className="flex justify-between text-xs">
                              <span className="text-blue-700">Km ({fmtBRL(calc.kmProp)}/km × {fmtNum(calc.kmMes, 0)} km)</span>
                              <span className="font-bold text-blue-900">{fmtBRL(calc.recKm)}</span>
                            </div>
                            <div className="flex justify-between text-xs border-t border-blue-200 pt-1.5">
                              <span className="font-semibold text-blue-800">Receita Bruta / mês</span>
                              <span className="font-black text-blue-900">{fmtBRL(calc.receitaTotalProp)}</span>
                            </div>
                            {calc.impostosProp > 0 && (
                              <div className="flex justify-between text-xs">
                                <span className="text-rose-600">( – ) Impostos</span>
                                <span className="font-bold text-rose-700">– {fmtBRL(calc.impostosProp)}</span>
                              </div>
                            )}
                            <div className="flex justify-between text-xs">
                              <span className="text-slate-600">( – ) Custos operacionais</span>
                              <span className="font-bold text-slate-700">– {fmtBRL(calc.totalCustoMes)}</span>
                            </div>
                            <div className={cn("flex justify-between text-sm font-black border-t pt-1.5",
                              calc.lucroProp >= 0 ? "border-emerald-300 text-emerald-800" : "border-red-300 text-red-700")}>
                              <span>= Lucro líquido / mês</span>
                              <span>{fmtBRL(calc.lucroProp)}</span>
                            </div>
                          </div>

                          {/* Indicadores de cobertura */}
                          <div className="grid grid-cols-3 gap-1.5 pt-1">
                            <div className={cn("rounded-lg p-2 text-center border",
                              calc.margemProp >= 10 ? "bg-emerald-50 border-emerald-200" :
                              calc.margemProp >= 0  ? "bg-amber-50 border-amber-200" : "bg-red-50 border-red-200")}>
                              <p className="text-[9px] font-bold uppercase text-muted-foreground">Margem real</p>
                              <p className={cn("text-sm font-black",
                                calc.margemProp >= 10 ? "text-emerald-700" :
                                calc.margemProp >= 0  ? "text-amber-700" : "text-red-700")}>
                                {fmtNum(calc.margemProp, 1)}%
                              </p>
                            </div>
                            <div className={cn("rounded-lg p-2 text-center border",
                              calc.coberturaFixa >= 100 ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200")}>
                              <p className="text-[9px] font-bold uppercase text-muted-foreground">Cobre fixos</p>
                              <p className={cn("text-sm font-black",
                                calc.coberturaFixa >= 100 ? "text-emerald-700" : "text-amber-700")}>
                                {fmtNum(Math.min(calc.coberturaFixa, 999), 0)}%
                              </p>
                            </div>
                            <div className={cn("rounded-lg p-2 text-center border",
                              calc.coberturaVar >= 100 ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200")}>
                              <p className="text-[9px] font-bold uppercase text-muted-foreground">Cobre variáveis</p>
                              <p className={cn("text-sm font-black",
                                calc.coberturaVar >= 100 ? "text-emerald-700" : "text-amber-700")}>
                                {fmtNum(Math.min(calc.coberturaVar, 999), 0)}%
                              </p>
                            </div>
                          </div>

                          {/* Alerta se preço abaixo do mínimo */}
                          {(calc.diariaProp > 0 && calc.diariaProp < calc.priceDia * 0.95) && (
                            <div className="flex items-start gap-1.5 bg-amber-50 border border-amber-200 rounded-lg p-2">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <p className="text-[11px] text-amber-700">
                                Diária proposta abaixo do mínimo calculado ({fmtBRL(calc.priceDia)}/dia).
                                Risco de não cobrir os custos fixos.
                              </p>
                            </div>
                          )}
                          {(calc.kmProp > 0 && calc.kmProp < calc.priceKm * 0.95) && (
                            <div className="flex items-start gap-1.5 bg-amber-50 border border-amber-200 rounded-lg p-2">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <p className="text-[11px] text-amber-700">
                                Valor por km proposto abaixo do mínimo calculado ({fmtBRL(calc.priceKm)}/km).
                                Risco de não cobrir os custos variáveis.
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                  {f.modeloPagamento === "mensal" && (
                    <div className="bg-primary/5 border border-primary/20 rounded-xl px-4 py-3 text-center">
                      <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wide mb-0.5">Valor mensal sugerido</p>
                      <p className="text-2xl font-black text-primary">{fmtBRL(calc.priceMes)}</p>
                      <p className="text-xs text-muted-foreground">/mês</p>
                    </div>
                  )}
                  {f.modeloPagamento === "por_entrega" && (
                    <div className="bg-primary/5 border border-primary/20 rounded-xl px-4 py-3 text-center">
                      <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wide mb-0.5">Por entrega sugerido</p>
                      <p className="text-2xl font-black text-primary">{fmtBRL(calc.priceEnt)}</p>
                      <p className="text-xs text-muted-foreground">/entrega</p>
                    </div>
                  )}
                </div>

                {/* Referência ANTT */}
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 mt-2">
                  <p className="text-xs font-bold text-blue-800 mb-1 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" /> Referência ANTT
                  </p>
                  <p className="text-xs text-blue-700 leading-relaxed">
                    Para distribuição urbana com VUC/utilitários, consulte a Res. 6.076/2026 + SUROC 4/2026 como piso mínimo.
                    O custo por km calculado acima serve de base para negociação.
                  </p>
                </div>

                {/* Dica de cubagem */}
                {calc.vol > 0 && (
                  <div className={cn("rounded-xl p-3 border", calc.pesoCub > calc.pesoReal
                    ? "bg-amber-50 border-amber-200" : "bg-emerald-50 border-emerald-200")}>
                    <p className="text-xs font-bold mb-0.5 flex items-center gap-1.5">
                      <Scale className="w-3.5 h-3.5" />
                      Peso Tarifado: {fmtNum(calc.pesoEfetivo, 1)} kg
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {calc.pesoCub > calc.pesoReal
                        ? "Cobrar pelo volume cubado — ele supera o peso real"
                        : "Cobrar pelo peso real"}
                    </p>
                  </div>
                )}

                {/* Sumário rateio */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mt-1">
                  <p className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-primary" /> Resumo da Operação
                  </p>
                  <div className="space-y-1">
                    {[
                      { l: "Km totais/mês", v: `${fmtNum(calc.kmMes, 0)} km` },
                      { l: "Entregas/mês", v: fmtNum(calc.entregasMes, 0) },
                      { l: "Consumo diesel", v: `${fmtNum(calc.consumo, 1)} km/L` },
                      { l: "Custo/km total", v: fmtBRL(calc.custoPorKm) },
                      { l: "Custo/entrega", v: fmtBRL(calc.custoPorEntrega) },
                    ].map(({ l, v }) => (
                      <div key={l} className="flex justify-between text-xs">
                        <span className="text-muted-foreground">{l}</span>
                        <span className="font-bold text-foreground">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
