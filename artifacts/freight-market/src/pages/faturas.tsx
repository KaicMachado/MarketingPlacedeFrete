import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/auth-context";
import { getAuthOptions } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  CreditCard, Zap, Star, Building2, CheckCircle2, Clock, AlertCircle,
  Download, ArrowUpRight, Package, TrendingUp, FileText, ChevronRight,
  Sparkles, ShieldCheck,
} from "lucide-react";

const PLANS = [
  {
    id: "basico",
    name: "Básico",
    price: "Grátis",
    priceNum: 0,
    icon: Package,
    color: "text-slate-600",
    bg: "bg-slate-50",
    border: "border-slate-200",
    features: ["Até 5 cargas ativas", "Chat com transportadoras", "Painel básico", "1 usuário"],
  },
  {
    id: "pro",
    name: "Pro",
    price: "R$ 149/mês",
    priceNum: 149,
    icon: Star,
    color: "text-primary",
    bg: "bg-primary/5",
    border: "border-primary/30",
    popular: true,
    features: ["Cargas ilimitadas", "Score de Confiança", "Recomendações IA", "Até 5 colaboradores", "Relatórios avançados"],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: "Sob consulta",
    priceNum: -1,
    icon: Building2,
    color: "text-purple-600",
    bg: "bg-purple-50",
    border: "border-purple-200",
    features: ["Tudo do Pro", "Colaboradores ilimitados", "Integração API", "Suporte dedicado", "SLA garantido"],
  },
];

const STATUS_MAP: Record<string, { label: string; icon: typeof CheckCircle2; color: string }> = {
  paid: { label: "Pago", icon: CheckCircle2, color: "text-green-600" },
  pending: { label: "Pendente", icon: Clock, color: "text-yellow-600" },
  overdue: { label: "Vencida", icon: AlertCircle, color: "text-red-600" },
};

const MOCK_INVOICES = [
  { id: "INV-2026-003", period: "Março 2026", amount: 149, status: "pending", due: "2026-03-30", plan: "Pro" },
  { id: "INV-2026-002", period: "Fevereiro 2026", amount: 149, status: "paid", due: "2026-02-28", plan: "Pro" },
  { id: "INV-2026-001", period: "Janeiro 2026", amount: 149, status: "paid", due: "2026-01-31", plan: "Pro" },
  { id: "INV-2025-012", period: "Dezembro 2025", amount: 99, status: "paid", due: "2025-12-31", plan: "Starter" },
];

const MOCK_USAGE = {
  activeCargosBand: "5 / ilimitadas",
  collaborators: "2 / 5",
  messagesThisMonth: 47,
  freightsCompleted: 18,
  renewalDate: "30 de março de 2026",
  currentPlan: "pro",
};

function StatCard({ icon: Icon, label, value, sub }: { icon: React.ElementType; label: string; value: string; sub?: string }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="w-4 h-4 text-primary" />
        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">{label}</span>
      </div>
      <p className="font-display text-xl font-bold text-foreground">{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
}

export default function Faturas() {
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);

  const currentPlanData = PLANS.find(p => p.id === MOCK_USAGE.currentPlan)!;
  const CurrentIcon = currentPlanData.icon;

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
          <CreditCard className="w-6 h-6 text-primary" /> Plano e Faturas
        </h1>
        <p className="text-muted-foreground text-sm mt-1">Acompanhe seu plano atual, uso da plataforma e histórico de faturas.</p>
      </div>

      {/* Plano Atual */}
      <div className={cn("rounded-3xl border-2 p-6", currentPlanData.border, currentPlanData.bg)}>
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white border border-border shadow-sm flex items-center justify-center">
              <CurrentIcon className={cn("w-7 h-7", currentPlanData.color)} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-bold text-foreground">Plano {currentPlanData.name}</span>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-primary text-white">Ativo</span>
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">Próxima renovação: <span className="font-semibold text-foreground">{MOCK_USAGE.renewalDate}</span></p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-display text-2xl font-bold text-foreground">{currentPlanData.price}</p>
            {currentPlanData.priceNum > 0 && <p className="text-xs text-muted-foreground">cobrado mensalmente</p>}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard icon={Package} label="Cargas Ativas" value={MOCK_USAGE.activeCargosBand} />
          <StatCard icon={FileText} label="Colaboradores" value={MOCK_USAGE.collaborators} />
          <StatCard icon={TrendingUp} label="Fretes Concluídos" value={String(MOCK_USAGE.freightsCompleted)} sub="desde o início" />
          <StatCard icon={Zap} label="Mensagens" value={String(MOCK_USAGE.messagesThisMonth)} sub="este mês" />
        </div>
      </div>

      {/* Trocar de Plano */}
      <div className="bg-card border border-border rounded-3xl p-6 space-y-4">
        <h2 className="font-display font-bold text-base text-foreground flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" /> Planos Disponíveis
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {PLANS.map(plan => {
            const PlanIcon = plan.icon;
            const isCurrent = plan.id === MOCK_USAGE.currentPlan;
            return (
              <div key={plan.id} className={cn("rounded-2xl border p-5 relative transition cursor-pointer",
                isCurrent ? cn("border-2", plan.border, plan.bg) : "border-border hover:border-primary/30 hover:bg-slate-50/50",
                selectedPlan === plan.id && !isCurrent && "border-primary/40 bg-primary/5")}>
                {plan.popular && !isCurrent && (
                  <span className="absolute -top-2.5 left-4 text-xs font-bold px-3 py-1 rounded-full bg-primary text-white">Mais Popular</span>
                )}
                {isCurrent && (
                  <span className="absolute -top-2.5 left-4 text-xs font-bold px-3 py-1 rounded-full bg-green-600 text-white">Plano Atual</span>
                )}
                <div className="flex items-center gap-2 mb-3">
                  <PlanIcon className={cn("w-5 h-5", plan.color)} />
                  <span className="font-bold text-sm text-foreground">{plan.name}</span>
                </div>
                <p className="font-display text-lg font-bold text-foreground mb-3">{plan.price}</p>
                <ul className="space-y-1.5 mb-4">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-center gap-2 text-xs text-muted-foreground">
                      <CheckCircle2 className={cn("w-3.5 h-3.5 shrink-0", plan.color)} />
                      {f}
                    </li>
                  ))}
                </ul>
                {!isCurrent && (
                  <button
                    onClick={() => setSelectedPlan(plan.id)}
                    className={cn("w-full py-2 rounded-xl text-sm font-bold transition border",
                      selectedPlan === plan.id ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:text-foreground hover:border-primary/30")}>
                    {plan.priceNum < 0 ? "Falar com vendas" : "Mudar para este plano"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {selectedPlan && selectedPlan !== MOCK_USAGE.currentPlan && (
          <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <ShieldCheck className="w-4 h-4 text-primary" />
              Mudança de plano solicitada. Nossa equipe entrará em contato em até 1 dia útil.
            </div>
            <button onClick={() => setSelectedPlan(null)} className="text-xs font-bold text-primary hover:underline">Cancelar</button>
          </div>
        )}
      </div>

      {/* Histórico de Faturas */}
      <div className="bg-card border border-border rounded-3xl overflow-hidden">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border bg-slate-50/50">
          <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
            <FileText className="w-4 h-4 text-primary" />
          </div>
          <h2 className="font-display font-bold text-base text-foreground">Histórico de Faturas</h2>
        </div>
        <div className="divide-y divide-border">
          {MOCK_INVOICES.map(inv => {
            const st = STATUS_MAP[inv.status];
            const StIcon = st.icon;
            return (
              <div key={inv.id} className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50/50 transition">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-foreground">{inv.period}</span>
                    <span className="text-xs text-muted-foreground bg-slate-100 px-2 py-0.5 rounded-full">{inv.plan}</span>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="text-xs text-muted-foreground">{inv.id}</span>
                    <span className="text-xs text-muted-foreground">Venc. {new Date(inv.due).toLocaleDateString("pt-BR")}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-display font-bold text-sm text-foreground">
                    {inv.amount > 0 ? `R$ ${inv.amount.toLocaleString("pt-BR")}` : "Grátis"}
                  </span>
                  <div className={cn("flex items-center gap-1 text-xs font-bold", st.color)}>
                    <StIcon className="w-3.5 h-3.5" />
                    {st.label}
                  </div>
                  {inv.status === "paid" && (
                    <button title="Baixar PDF" className="w-8 h-8 rounded-xl border border-border flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/30 transition">
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {inv.status === "pending" && (
                    <button className="flex items-center gap-1 bg-primary text-white px-3 py-1.5 rounded-xl text-xs font-bold hover:bg-primary/90 transition">
                      Pagar <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Nota */}
      <p className="text-xs text-muted-foreground text-center pb-2">
        Para suporte ou dúvidas sobre sua fatura, entre em contato: <a href="mailto:financeiro@freteradar.com.br" className="text-primary font-medium hover:underline">financeiro@freteradar.com.br</a>
      </p>
    </div>
  );
}
