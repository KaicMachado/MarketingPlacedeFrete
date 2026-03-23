import { useState, useEffect } from "react";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Wallet, Loader2, TrendingUp, TrendingDown, Clock, ArrowUpRight, ArrowDownLeft, CheckCircle2, XCircle, RotateCcw } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

interface Transaction {
  id: string;
  amount: number;
  status: string;
  payerId: string;
  receiverId: string;
  cargoId?: string;
  description?: string;
  payerName?: string;
  createdAt: string;
}

interface Stats { totalPaid: number; totalReceived: number; pending: number; total: number; }

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  pending:  { label: "Pendente",   color: "bg-amber-100 text-amber-800", icon: Clock },
  paid:     { label: "Paga",       color: "bg-emerald-100 text-emerald-800", icon: CheckCircle2 },
  failed:   { label: "Falhou",     color: "bg-red-100 text-red-700", icon: XCircle },
  refunded: { label: "Reembolsada", color: "bg-slate-100 text-slate-700", icon: RotateCcw },
};

export default function Transactions() {
  const { token, user } = useAuth();
  const { toast } = useToast();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const load = async () => {
    setIsLoading(true);
    try {
      const [txRes, statsRes] = await Promise.all([
        fetch("/api/transactions", { headers: getAuthOptions(token).headers }),
        fetch("/api/transactions/stats", { headers: getAuthOptions(token).headers }),
      ]);
      if (txRes.ok) setTransactions(await txRes.json());
      if (statsRes.ok) setStats(await statsRes.json());
    } catch {}
    finally { setIsLoading(false); }
  };

  useEffect(() => { load(); }, []);

  if (isLoading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <Loader2 className="w-12 h-12 animate-spin text-primary" />
    </div>
  );

  const summaryCards = [
    {
      title: "Total Recebido",
      value: formatCurrency(stats?.totalReceived ?? 0),
      icon: TrendingUp,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      title: "Total Pago",
      value: formatCurrency(stats?.totalPaid ?? 0),
      icon: TrendingDown,
      color: "text-red-500",
      bg: "bg-red-50",
    },
    {
      title: "Pendentes",
      value: stats?.pending ?? 0,
      icon: Clock,
      color: "text-amber-500",
      bg: "bg-amber-50",
    },
    {
      title: "Total de Transações",
      value: stats?.total ?? 0,
      icon: Wallet,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-display font-bold text-foreground flex items-center gap-3">
          <Wallet className="w-9 h-9 text-primary" />
          Carteira & Transações
        </h1>
        <p className="text-muted-foreground mt-2 text-lg">Histórico financeiro e movimentações da sua conta.</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <Card key={i} className="rounded-3xl border-border/50 shadow-sm">
              <CardContent className="p-5">
                <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-4", card.bg)}>
                  <Icon className={cn("w-6 h-6", card.color)} />
                </div>
                <p className="text-2xl font-display font-bold text-foreground">{card.value}</p>
                <p className="text-sm font-semibold text-muted-foreground mt-1">{card.title}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Transactions list */}
      <Card className="rounded-3xl border-border/60 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-border/40 bg-slate-50/80 flex items-center justify-between">
          <h3 className="font-display font-bold text-xl text-foreground">Histórico de Transações</h3>
          <span className="text-sm text-slate-500 font-medium">{transactions.length} registros</span>
        </div>

        {transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-8">
            <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-6">
              <Wallet className="w-10 h-10 text-slate-300" />
            </div>
            <h3 className="text-xl font-display font-bold text-foreground mb-2">Nenhuma transação ainda</h3>
            <p className="text-muted-foreground max-w-sm">Quando fretes forem pagos ou recebidos, eles aparecerão aqui.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {transactions.map((tx) => {
              const isIncoming = tx.receiverId === user?.id;
              const cfg = STATUS_CONFIG[tx.status] ?? STATUS_CONFIG.pending;
              const StatusIcon = cfg.icon;
              return (
                <div key={tx.id} className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50/70 transition-colors">
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center shrink-0",
                    isIncoming ? "bg-emerald-50" : "bg-red-50"
                  )}>
                    {isIncoming
                      ? <ArrowDownLeft className="w-6 h-6 text-emerald-600" />
                      : <ArrowUpRight className="w-6 h-6 text-red-500" />
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-foreground text-sm truncate">
                      {tx.description ?? (isIncoming ? "Pagamento recebido" : "Pagamento enviado")}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {isIncoming ? "De: " : "Para: "}{tx.payerName ?? "Usuário"}
                      {" · "}{format(new Date(tx.createdAt), "dd MMM yyyy, HH:mm", { locale: ptBR })}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={cn("text-lg font-display font-bold", isIncoming ? "text-emerald-600" : "text-red-500")}>
                      {isIncoming ? "+" : "-"}{formatCurrency(tx.amount)}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <Badge className={cn("border-none text-xs font-bold px-2.5 py-1 flex items-center gap-1", cfg.color)}>
                      <StatusIcon className="w-3 h-3" />
                      {cfg.label}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
