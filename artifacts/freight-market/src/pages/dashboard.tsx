import { useAuth } from "@/contexts/auth-context";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Package, Truck, CheckCircle2, DollarSign, Clock, AlertCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const { user } = useAuth();
  const { data: stats, isLoading } = useGetDashboardStats({ request: getAuthOptions() });

  if (isLoading || !stats) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-display font-bold">Dashboard</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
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
      bg: "bg-blue-100"
    },
    {
      title: isEmbarcador ? "Cargas Abertas" : "Propostas Pendentes",
      value: isEmbarcador ? stats.openCargos : stats.pendingProposals,
      icon: Clock,
      color: "text-amber-600",
      bg: "bg-amber-100"
    },
    {
      title: isEmbarcador ? "Cargas Alocadas" : "Propostas Aceitas",
      value: isEmbarcador ? stats.assignedCargos : stats.acceptedProposals,
      icon: CheckCircle2,
      color: "text-emerald-600",
      bg: "bg-emerald-100"
    },
    {
      title: "Valor Movimentado",
      value: formatCurrency(stats.totalValue),
      icon: DollarSign,
      color: "text-purple-600",
      bg: "bg-purple-100"
    }
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-slate-900">Olá, {user?.name.split(' ')[0]}!</h1>
        <p className="text-slate-500 mt-1">Aqui está o resumo das suas atividades.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <Card key={i} className="border-none shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500 mb-1">{stat.title}</p>
                    <h3 className="text-2xl font-bold text-slate-900">{stat.value}</h3>
                  </div>
                  <div className={`w-12 h-12 rounded-full ${stat.bg} flex items-center justify-center`}>
                    <Icon className={`w-6 h-6 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Placeholder for future charts or recent activity list */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 min-h-[400px] flex items-center justify-center bg-slate-50/50 border-dashed">
          <div className="text-center text-slate-400">
            <AlertCircle className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p>Gráficos de atividade em breve</p>
          </div>
        </Card>
        <Card className="min-h-[400px] flex items-center justify-center bg-slate-50/50 border-dashed">
          <div className="text-center text-slate-400">
            <Truck className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p>Últimas movimentações em breve</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
