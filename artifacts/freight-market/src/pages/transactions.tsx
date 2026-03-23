import { useState, useEffect, useCallback } from "react";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Wallet, Loader2, TrendingUp, TrendingDown, Clock,
  ArrowUpRight, ArrowDownLeft, CheckCircle2, XCircle,
  RotateCcw, QrCode, Copy, ShieldCheck, Percent, AlertCircle,
  RefreshCw,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

interface Transaction {
  id: string;
  type: string;
  amount: number;
  commission: number;
  netAmount: number;
  feeRate: number;
  status: string;
  payerId: string;
  receiverId: string;
  cargoId?: string;
  pixKey?: string;
  description?: string;
  payerName?: string;
  createdAt: string;
}

interface Stats {
  totalPaid: number;
  totalReceived: number;
  totalCommission: number;
  pendingAmount: number;
  pending: number;
  total: number;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  pending:  { label: "Aguardando PIX", color: "bg-amber-100 text-amber-800 border-amber-200", icon: Clock },
  paid:     { label: "Pago",           color: "bg-emerald-100 text-emerald-800 border-emerald-200", icon: CheckCircle2 },
  failed:   { label: "Falhou",         color: "bg-red-100 text-red-700 border-red-200", icon: XCircle },
  refunded: { label: "Reembolsado",    color: "bg-slate-100 text-slate-700 border-slate-200", icon: RotateCcw },
};

const TYPE_LABEL: Record<string, string> = {
  freight_payment: "Frete",
  commission: "Comissão",
  payout: "Repasse",
};

// PIX QR code simulated as SVG pattern
function PixQrCode({ pixKey }: { pixKey: string }) {
  const seed = pixKey.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const cells = Array.from({ length: 21 * 21 }, (_, i) => {
    const x = i % 21, y = Math.floor(i / 21);
    // Finder patterns
    const inFinder = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
    return inFinder || ((seed * (i + 1) * 37) % 3 === 0);
  });

  return (
    <div className="bg-white p-3 rounded-2xl shadow-inner border border-slate-100 inline-block">
      <svg width={168} height={168} viewBox="0 0 21 21">
        {cells.map((on, i) => {
          if (!on) return null;
          return (
            <rect
              key={i}
              x={i % 21}
              y={Math.floor(i / 21)}
              width={1} height={1}
              fill="#111"
            />
          );
        })}
      </svg>
    </div>
  );
}

function PixPaymentModal({
  tx,
  open,
  onOpenChange,
  onConfirm,
}: {
  tx: Transaction;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onConfirm: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const commission = tx.commission ?? (tx.amount * 0.07);
  const netAmount = tx.netAmount ?? (tx.amount - commission);
  const feePercent = Math.round((tx.feeRate ?? 0.07) * 100);

  const copyKey = () => {
    if (!tx.pixKey) return;
    navigator.clipboard.writeText(tx.pixKey).then(() => {
      setCopied(true);
      toast({ title: "Chave PIX copiada!", description: tx.pixKey });
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch {
      toast({ title: "Erro ao confirmar pagamento", variant: "destructive" });
    } finally {
      setConfirming(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px] p-0 rounded-3xl overflow-hidden">
        <div className="bg-gradient-to-br from-[#32BCAD] to-[#1a9e91] px-6 py-5">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2 text-xl font-display font-bold">
              <QrCode className="w-6 h-6" />
              Pagar via PIX
            </DialogTitle>
            <p className="text-white/80 text-sm mt-1">{tx.description ?? "Pagamento de frete"}</p>
          </DialogHeader>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* QR Code */}
          <div className="flex flex-col items-center gap-3">
            <PixQrCode pixKey={tx.pixKey ?? tx.id} />
            <p className="text-xs text-slate-500 text-center">Escaneie com o app do seu banco</p>
          </div>

          {/* PIX Key */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
            <p className="text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">Chave PIX (copia e cola)</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-xs text-slate-700 font-mono bg-white px-3 py-2 rounded-xl border border-slate-200 truncate">
                {tx.pixKey ?? `pix.frete+${tx.id.slice(0, 8)}@fretemkt.com.br`}
              </code>
              <Button size="icon" variant="outline" className="rounded-xl h-9 w-9 shrink-0" onClick={copyKey}>
                {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
          </div>

          {/* Breakdown */}
          <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 space-y-2">
            <p className="text-xs font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
              <Percent className="w-3.5 h-3.5" />
              Detalhamento do pagamento
            </p>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Valor do frete</span>
                <span className="font-bold text-foreground">{formatCurrency(tx.amount)}</span>
              </div>
              <div className="flex justify-between text-amber-700">
                <span>Comissão da plataforma ({feePercent}%)</span>
                <span className="font-bold">- {formatCurrency(commission)}</span>
              </div>
              <div className="h-px bg-amber-200 my-1" />
              <div className="flex justify-between text-emerald-700">
                <span className="font-bold">Transportadora recebe</span>
                <span className="font-bold text-lg">{formatCurrency(netAmount)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2 text-xs text-slate-500 bg-blue-50 rounded-xl px-3 py-2 border border-blue-100">
            <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
            <span>Após realizar o pagamento no seu banco, clique em "Já paguei" para liberar o frete.</span>
          </div>

          <div className="flex gap-3">
            <Button variant="outline" className="flex-1 rounded-2xl" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              className="flex-1 rounded-2xl bg-[#32BCAD] hover:bg-[#28a99a] text-white font-bold shadow-md"
              onClick={handleConfirm}
              disabled={confirming}
            >
              {confirming ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
              Já paguei!
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Transactions() {
  const { token, user } = useAuth();
  const { toast } = useToast();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [pixOpen, setPixOpen] = useState(false);

  const load = useCallback(async () => {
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
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const openPix = (tx: Transaction) => {
    setSelectedTx(tx);
    setPixOpen(true);
  };

  const confirmPix = async () => {
    if (!selectedTx) return;
    const res = await fetch(`/api/transactions/${selectedTx.id}/confirm-pix`, {
      method: "POST",
      headers: getAuthOptions(token).headers,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message ?? "Erro ao confirmar");
    }
    toast({ title: "Pagamento confirmado!", description: "O frete foi liberado para a transportadora." });
    await load();
  };

  if (isLoading) return (
    <div className="h-[60vh] flex items-center justify-center">
      <Loader2 className="w-12 h-12 animate-spin text-primary" />
    </div>
  );

  const isEmbarcador = user?.role === "embarcador";
  const pendingPayments = transactions.filter(tx => tx.status === "pending" && tx.type === "freight_payment" && tx.payerId === user?.id);

  const summaryCards = [
    isEmbarcador
      ? { title: "Total Pago em Fretes", value: formatCurrency(stats?.totalPaid ?? 0), icon: TrendingDown, color: "text-red-500", bg: "bg-red-50", border: "border-red-100" }
      : { title: "Total Recebido Líquido", value: formatCurrency(stats?.totalReceived ?? 0), icon: TrendingUp, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-100" },
    { title: "Comissão da Plataforma", value: formatCurrency(stats?.totalCommission ?? 0), icon: Percent, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-100" },
    { title: "Pagamentos Pendentes", value: stats?.pending ?? 0, icon: Clock, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-100" },
    { title: "Total de Fretes", value: stats?.total ?? 0, icon: Wallet, color: "text-violet-600", bg: "bg-violet-50", border: "border-violet-100" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-4xl font-display font-bold text-foreground flex items-center gap-3">
            <Wallet className="w-9 h-9 text-primary" />
            Carteira & Pagamentos
          </h1>
          <p className="text-muted-foreground mt-2 text-lg">
            Gerencie pagamentos de fretes com comissão de 7% da plataforma.
          </p>
        </div>
        <Button variant="outline" size="icon" className="rounded-2xl" onClick={load} title="Atualizar">
          <RefreshCw className="w-4 h-4" />
        </Button>
      </div>

      {/* Pending payment alert for embarcador */}
      {pendingPayments.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-3xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="font-bold text-amber-900">
                {pendingPayments.length} pagamento{pendingPayments.length > 1 ? "s" : ""} pendente{pendingPayments.length > 1 ? "s" : ""}
              </p>
              <p className="text-sm text-amber-700">Realize o pagamento via PIX para liberar o frete.</p>
            </div>
          </div>
          <div className="space-y-2">
            {pendingPayments.map(tx => (
              <div key={tx.id} className="flex items-center gap-3 bg-white rounded-2xl px-4 py-3 border border-amber-100 shadow-sm">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">{tx.description ?? "Pagamento de frete"}</p>
                  <p className="text-xs text-slate-500">
                    Vencimento imediato · {format(new Date(tx.createdAt), "dd MMM yyyy", { locale: ptBR })}
                  </p>
                </div>
                <div className="text-right shrink-0 mr-2">
                  <p className="text-lg font-display font-bold text-foreground">{formatCurrency(tx.amount)}</p>
                  <p className="text-xs text-amber-600">+7% plataforma incluso</p>
                </div>
                <Button
                  size="sm"
                  className="rounded-xl bg-[#32BCAD] hover:bg-[#28a99a] text-white font-bold shrink-0"
                  onClick={() => openPix(tx)}
                >
                  <QrCode className="w-4 h-4 mr-1.5" />
                  Pagar PIX
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <Card key={i} className={cn("rounded-3xl border shadow-sm", card.border)}>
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
            <p className="text-muted-foreground max-w-sm">
              Quando fretes forem aceitos e pagos, eles aparecerão aqui com o detalhamento de comissão.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {transactions.map((tx) => {
              const isIncoming = tx.receiverId === user?.id && tx.type === "payout";
              const isPayment = tx.payerId === user?.id && tx.type === "freight_payment";
              const cfg = STATUS_CONFIG[tx.status] ?? STATUS_CONFIG.pending;
              const StatusIcon = cfg.icon;
              const isPending = tx.status === "pending" && isPayment;
              const commission = tx.commission ?? 0;
              const netAmount = tx.netAmount ?? tx.amount;

              return (
                <div
                  key={tx.id}
                  className={cn(
                    "flex items-center gap-4 px-6 py-4 transition-colors",
                    isPending ? "bg-amber-50/60 hover:bg-amber-50" : "hover:bg-slate-50/70"
                  )}
                >
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center shrink-0",
                    isIncoming ? "bg-emerald-50" : isPending ? "bg-amber-50" : "bg-red-50"
                  )}>
                    {isIncoming
                      ? <ArrowDownLeft className="w-6 h-6 text-emerald-600" />
                      : <ArrowUpRight className={cn("w-6 h-6", isPending ? "text-amber-500" : "text-red-500")} />
                    }
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-foreground text-sm truncate">
                        {tx.description ?? (isIncoming ? "Repasse recebido" : "Pagamento de frete")}
                      </p>
                      <span className="text-[10px] font-bold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full">
                        {TYPE_LABEL[tx.type] ?? tx.type}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {format(new Date(tx.createdAt), "dd MMM yyyy, HH:mm", { locale: ptBR })}
                    </p>
                    {isPayment && commission > 0 && (
                      <p className="text-[11px] text-amber-600 mt-0.5 font-medium">
                        7% comissão: {formatCurrency(commission)} · Transportadora recebe: {formatCurrency(netAmount)}
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <p className={cn(
                      "text-lg font-display font-bold",
                      isIncoming ? "text-emerald-600" : isPending ? "text-amber-600" : "text-red-500"
                    )}>
                      {isIncoming ? "+" : "-"}{formatCurrency(isIncoming ? netAmount : tx.amount)}
                    </p>
                  </div>

                  <div className="shrink-0 flex flex-col items-end gap-2">
                    <Badge className={cn("border text-xs font-bold px-2.5 py-1 flex items-center gap-1", cfg.color)}>
                      <StatusIcon className="w-3 h-3" />
                      {cfg.label}
                    </Badge>
                    {isPending && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs rounded-xl text-[#32BCAD] hover:text-[#28a99a] hover:bg-[#32BCAD]/10 px-2"
                        onClick={() => openPix(tx)}
                      >
                        <QrCode className="w-3.5 h-3.5 mr-1" />
                        Ver PIX
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* PIX Modal */}
      {selectedTx && (
        <PixPaymentModal
          tx={selectedTx}
          open={pixOpen}
          onOpenChange={setPixOpen}
          onConfirm={confirmPix}
        />
      )}
    </div>
  );
}
