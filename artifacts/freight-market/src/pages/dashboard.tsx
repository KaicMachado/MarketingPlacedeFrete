import { useAuth } from "@/contexts/auth-context";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Package, Truck, CheckCircle2, DollarSign, Clock, ArrowUpRight, TrendingUp } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Dashboard() {
  const { user } = useAuth();
  const { data: stats, isLoading } = useGetDashboardStats({ request: getAuthOptions() });

  if (isLoading || !stats) {
    return (
      <div className="space-y-8">
        <div>
          <Skeleton className="h-10 w-64 mb-2" />
          <Skeleton className="h-5 w-48" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-36 rounded-3xl" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="lg:col-span-2 h-[400px] rounded-3xl" />
          <Skeleton className="h-[400px] rounded-3xl" />
        </div>
      </div>
    );
  }

  const isEmbarcador = user?.role === "embarcador";

  const statCards = [
    {
      title: isEmbarcador ? "Total de Cargas" : "Propostas Enviadas",
      value: isEmbarcador ? stats.totalCargos : stats.totalProposals,
      icon: Package,
      color: "text-blue-600",
      bg: "bg-blue-100/50",
      trend: "+12% esta semana"
    },
    {
      title: isEmbarcador ? "Cargas Abertas" : "Propostas Pendentes",
      value: isEmbarcador ? stats.openCargos : stats.pendingProposals,
      icon: Clock,
      color: "text-amber-500",
      bg: "bg-amber-100/50",
      trend: "Aguardando ação"
    },
    {
      title: isEmbarcador ? "Cargas Alocadas" : "Propostas Aceitas",
      value: isEmbarcador ? stats.assignedCargos : stats.acceptedProposals,
      icon: CheckCircle2,
      color: "text-emerald-600",
      bg: "bg-emerald-100/50",
      trend: "Sucesso garantido"
    },
    {
      title: "Valor Movimentado",
      value: formatCurrency(stats.totalValue),
      icon: DollarSign,
      color: "text-indigo-600",
      bg: "bg-indigo-100/50",
      trend: "Total acumulado"
    }
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-display font-bold text-foreground">Olá, {user?.name.split(' ')[0]}!</h1>
          <p className="text-muted-foreground mt-2 text-lg">Aqui está o resumo das suas atividades no FreteFácil.</p>
        </div>
        {isEmbarcador ? (
          <Link href="/cargos/new">
            <Button size="lg" className="rounded-xl shadow-lg shadow-primary/20">
              Nova Carga <ArrowUpRight className="w-5 h-5 ml-2" />
            </Button>
          </Link>
        ) : (
          <Link href="/cargos">
            <Button size="lg" className="rounded-xl shadow-lg shadow-primary/20">
              Buscar Cargas <ArrowUpRight className="w-5 h-5 ml-2" />
            </Button>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <Card key={i} className="rounded-3xl border-border/50 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className={`w-14 h-14 rounded-2xl ${stat.bg} flex items-center justify-center`}>
                    <Icon className={`w-7 h-7 ${stat.color}`} />
                  </div>
                </div>
                <div>
                  <h3 className="text-3xl font-display font-bold text-foreground mb-1">{stat.value}</h3>
                  <p className="text-sm font-semibold text-muted-foreground">{stat.title}</p>
                </div>
                <div className="mt-4 flex items-center text-xs font-medium text-slate-500 bg-slate-50 w-fit px-2 py-1 rounded-md">
                  <TrendingUp className="w-3.5 h-3.5 mr-1" />
                  {stat.trend}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Content areas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 min-h-[400px] flex items-center justify-center bg-card rounded-3xl border-border/50 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary to-indigo-400" />
          <div className="text-center text-slate-400 p-8">
            <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100">
              <Truck className="w-10 h-10 text-slate-300" />
            </div>
            <h3 className="text-xl font-display font-bold text-slate-700 mb-2">Gráficos de Desempenho</h3>
            <p className="max-w-xs mx-auto">Em breve você poderá visualizar métricas detalhadas sobre suas operações de frete.</p>
          </div>
        </Card>
        
        <Card className="min-h-[400px] flex items-center justify-center bg-card rounded-3xl border-border/50 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-400 to-orange-500" />
          <div className="text-center text-slate-400 p-8">
            <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100">
              <Clock className="w-10 h-10 text-slate-300" />
            </div>
            <h3 className="text-xl font-display font-bold text-slate-700 mb-2">Atividade Recente</h3>
            <p>O histórico das suas últimas movimentações aparecerá aqui.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
