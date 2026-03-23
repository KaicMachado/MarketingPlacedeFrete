import { useAuth } from "@/contexts/auth-context";
import { useGetDashboardStats, useGetMyCargos, useGetMyProposals } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Package, Truck, CheckCircle2, DollarSign, Clock, ArrowUpRight, TrendingUp, ArrowRight, Plus, Search, ClipboardList, LayoutGrid, Megaphone, Star } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function Dashboard() {
  const { user } = useAuth();
  const { data: stats, isLoading } = useGetDashboardStats({ request: getAuthOptions() });
  const isEmbarcador = user?.role === "embarcador";
  const isMotorista = user?.role === "motorista";
  const isTransportadora = user?.role === "transportadora";

  const { data: myCargos } = useGetMyCargos({ request: getAuthOptions() });
  const { data: myProposals } = useGetMyProposals({ request: getAuthOptions() });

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

  const statCards = isMotorista ? [
    {
      title: "Atribuições Recebidas",
      value: (stats as any).totalAssignments ?? 0,
      icon: ClipboardList,
      color: "text-blue-600",
      bg: "bg-blue-100/50",
      href: "/my-assignments",
      trend: "Ver todas"
    },
    {
      title: "Pendentes de Resposta",
      value: (stats as any).pendingAssignments ?? 0,
      icon: Clock,
      color: "text-amber-500",
      bg: "bg-amber-100/50",
      href: "/my-assignments",
      trend: "Aguardando aceite"
    },
    {
      title: "Atribuições Aceitas",
      value: (stats as any).acceptedAssignments ?? 0,
      icon: CheckCircle2,
      color: "text-emerald-600",
      bg: "bg-emerald-100/50",
      href: "/my-assignments",
      trend: "Trabalhos confirmados"
    },
    {
      title: "Fretes Disponíveis",
      value: "Ver quadro",
      icon: LayoutGrid,
      color: "text-indigo-600",
      bg: "bg-indigo-100/50",
      href: "/freight-board",
      trend: "Portal de anúncios"
    }
  ] : [
    {
      title: isEmbarcador ? "Total de Cargas" : "Propostas Enviadas",
      value: isEmbarcador ? stats.totalCargos : stats.totalProposals,
      icon: Package,
      color: "text-blue-600",
      bg: "bg-blue-100/50",
      href: isEmbarcador ? "/my-cargos" : "/my-proposals",
      trend: "Ver todas"
    },
    {
      title: isEmbarcador ? "Cargas Abertas" : "Propostas Pendentes",
      value: isEmbarcador ? stats.openCargos : stats.pendingProposals,
      icon: Clock,
      color: "text-amber-500",
      bg: "bg-amber-100/50",
      href: isEmbarcador ? "/my-cargos" : "/my-proposals",
      trend: "Aguardando ação"
    },
    {
      title: isEmbarcador ? "Cargas Alocadas" : "Propostas Aceitas",
      value: isEmbarcador ? stats.assignedCargos : stats.acceptedProposals,
      icon: CheckCircle2,
      color: "text-emerald-600",
      bg: "bg-emerald-100/50",
      href: isEmbarcador ? "/my-cargos" : "/my-proposals",
      trend: "Concluídas com sucesso"
    },
    {
      title: "Valor Movimentado",
      value: formatCurrency(stats.totalValue),
      icon: DollarSign,
      color: "text-indigo-600",
      bg: "bg-indigo-100/50",
      href: null,
      trend: "Total acumulado"
    }
  ];

  const recentCargos = myCargos?.slice(0, 5) ?? [];
  const recentProposals = myProposals?.slice(0, 5) ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-display font-bold text-foreground">Olá, {user?.name.split(' ')[0]}!</h1>
          <p className="text-muted-foreground mt-2 text-lg">
            {isEmbarcador && "Aqui está o resumo das suas atividades no FreteFácil."}
            {isTransportadora && "Gerencie suas propostas, motoristas e anúncios."}
            {isMotorista && "Veja suas atribuições e encontre novos fretes."}
          </p>
        </div>
        {isEmbarcador && (
          <Link href="/cargos/new">
            <Button size="lg" className="rounded-xl shadow-lg shadow-primary/20">
              Nova Carga <ArrowUpRight className="w-5 h-5 ml-2" />
            </Button>
          </Link>
        )}
        {isTransportadora && (
          <Link href="/cargos">
            <Button size="lg" className="rounded-xl shadow-lg shadow-primary/20">
              Buscar Cargas <ArrowUpRight className="w-5 h-5 ml-2" />
            </Button>
          </Link>
        )}
        {isMotorista && (
          <Link href="/freight-board">
            <Button size="lg" className="rounded-xl shadow-lg shadow-primary/20">
              <LayoutGrid className="w-5 h-5 mr-2" />
              Ver Quadro de Fretes
            </Button>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, i) => {
          const Icon = stat.icon;
          const card = (
            <Card key={i} className="rounded-3xl border-border/50 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer">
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
          return stat.href ? <Link key={i} href={stat.href}>{card}</Link> : card;
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main activity panel */}
        <Card className="lg:col-span-2 rounded-3xl border-border/50 shadow-sm overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary to-indigo-400 relative" />
          <div className="px-6 py-5 border-b border-border/40 bg-slate-50/80 flex items-center justify-between">
            <h3 className="font-display font-bold text-xl text-foreground">
              {isEmbarcador ? "Minhas Cargas Recentes" : isMotorista ? "Últimas Atribuições" : "Minhas Propostas Recentes"}
            </h3>
            <Link href={isEmbarcador ? "/my-cargos" : isMotorista ? "/my-assignments" : "/my-proposals"}>
              <Button variant="ghost" size="sm" className="text-primary font-bold hover:bg-primary/5 rounded-lg">
                Ver todas <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </div>

          {isEmbarcador ? (
            recentCargos.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center text-slate-400 px-8">
                <Package className="w-12 h-12 text-slate-200 mb-4" />
                <p className="font-semibold text-slate-500 mb-4">Você ainda não publicou nenhuma carga.</p>
                <Link href="/cargos/new">
                  <Button className="rounded-xl">
                    <Plus className="w-4 h-4 mr-2" /> Publicar Primeira Carga
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentCargos.map(cargo => (
                  <Link key={cargo.id} href={`/cargos/${cargo.id}`}>
                    <div className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50/70 transition-colors cursor-pointer group">
                      <div className="w-10 h-10 rounded-xl bg-primary/5 flex items-center justify-center shrink-0">
                        <Package className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-foreground truncate">{cargo.title}</p>
                        <div className="flex items-center gap-1.5 text-sm text-slate-500 mt-0.5">
                          <span className="truncate max-w-[100px]">{cargo.origin}</span>
                          <ArrowRight className="w-3 h-3 shrink-0 text-slate-300" />
                          <span className="truncate max-w-[100px]">{cargo.destination}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-bold text-sm text-foreground">{formatCurrency(cargo.value)}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{format(new Date(cargo.createdAt), "dd MMM", { locale: ptBR })}</p>
                      </div>
                      <div className="shrink-0 ml-1">
                        {cargo.status === "open" && <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 border-none text-xs">Aberta</Badge>}
                        {cargo.status === "assigned" && <Badge variant="success" className="border-none text-xs">Alocada</Badge>}
                        {cargo.status === "delivered" && <Badge variant="outline" className="bg-slate-100 border-none text-xs">Entregue</Badge>}
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                    </div>
                  </Link>
                ))}
              </div>
            )
          ) : isMotorista ? (
            <div className="flex flex-col items-center justify-center py-20 text-center text-slate-400 px-8">
              <ClipboardList className="w-12 h-12 text-slate-200 mb-4" />
              <p className="font-semibold text-slate-500 mb-2">Seus fretes atribuídos aparecem aqui.</p>
              <p className="text-sm text-slate-400 mb-6">Explore o quadro de fretes para novas oportunidades!</p>
              <div className="flex gap-3">
                <Link href="/my-assignments">
                  <Button variant="outline" className="rounded-xl">
                    <ClipboardList className="w-4 h-4 mr-2" /> Ver Atribuições
                  </Button>
                </Link>
                <Link href="/freight-board">
                  <Button className="rounded-xl">
                    <LayoutGrid className="w-4 h-4 mr-2" /> Quadro de Fretes
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            recentProposals.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center text-slate-400 px-8">
                <Truck className="w-12 h-12 text-slate-200 mb-4" />
                <p className="font-semibold text-slate-500 mb-4">Você ainda não enviou nenhuma proposta.</p>
                <Link href="/cargos">
                  <Button className="rounded-xl">
                    <Search className="w-4 h-4 mr-2" /> Buscar Cargas
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentProposals.map(proposal => (
                  <div key={proposal.id} className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50/70 transition-colors">
                    <div className="w-10 h-10 rounded-xl bg-primary/5 flex items-center justify-center shrink-0">
                      <Truck className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-foreground truncate">{proposal.cargoTitle}</p>
                      <div className="flex items-center gap-1.5 text-sm text-slate-500 mt-0.5">
                        <span className="truncate max-w-[100px]">{proposal.cargoOrigin}</span>
                        <ArrowRight className="w-3 h-3 shrink-0 text-slate-300" />
                        <span className="truncate max-w-[100px]">{proposal.cargoDestination}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-sm text-foreground">{formatCurrency(proposal.value)}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{format(new Date(proposal.createdAt), "dd MMM", { locale: ptBR })}</p>
                    </div>
                    <div className="shrink-0 ml-1">
                      {proposal.status === "pending" && <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 border-none text-xs">Pendente</Badge>}
                      {proposal.status === "accepted" && <Badge variant="success" className="border-none text-xs">Aceita</Badge>}
                      {proposal.status === "rejected" && <Badge variant="destructive" className="border-none text-xs">Recusada</Badge>}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </Card>

        {/* Quick actions panel */}
        <Card className="rounded-3xl border-border/50 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-border/40 bg-slate-50/80">
            <h3 className="font-display font-bold text-xl text-foreground">Ações Rápidas</h3>
          </div>
          <div className="p-4 space-y-3">
            {isEmbarcador && (
              <>
                <Link href="/cargos/new">
                  <div className="flex items-center gap-4 p-4 rounded-2xl bg-primary/5 hover:bg-primary/10 transition-colors cursor-pointer border border-primary/10">
                    <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shrink-0">
                      <Plus className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="font-bold text-foreground">Publicar Nova Carga</p>
                      <p className="text-xs text-slate-500 mt-0.5">Receba propostas de transportadores</p>
                    </div>
                  </div>
                </Link>
                <Link href="/my-cargos">
                  <div className="flex items-center gap-4 p-4 rounded-2xl hover:bg-slate-50 transition-colors cursor-pointer border border-slate-100">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                      <Package className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-bold text-foreground">Gerenciar Cargas</p>
                      <p className="text-xs text-slate-500 mt-0.5">Ver propostas e alocações</p>
                    </div>
                  </div>
                </Link>
              </>
            )}

            {isTransportadora && (
              <>
                <Link href="/cargos">
                  <div className="flex items-center gap-4 p-4 rounded-2xl bg-primary/5 hover:bg-primary/10 transition-colors cursor-pointer border border-primary/10">
                    <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shrink-0">
                      <Search className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="font-bold text-foreground">Buscar Cargas</p>
                      <p className="text-xs text-slate-500 mt-0.5">Encontre fretes disponíveis</p>
                    </div>
                  </div>
                </Link>
                <Link href="/my-proposals">
                  <div className="flex items-center gap-4 p-4 rounded-2xl hover:bg-slate-50 transition-colors cursor-pointer border border-slate-100">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div>
                      <p className="font-bold text-foreground">Minhas Propostas</p>
                      <p className="text-xs text-slate-500 mt-0.5">Acompanhe seus lances enviados</p>
                    </div>
                  </div>
                </Link>
                <Link href="/my-announcements">
                  <div className="flex items-center gap-4 p-4 rounded-2xl hover:bg-slate-50 transition-colors cursor-pointer border border-slate-100">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center shrink-0">
                      <Megaphone className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <p className="font-bold text-foreground">Portal de Motoristas</p>
                      <p className="text-xs text-slate-500 mt-0.5">Anuncie fretes para motoristas</p>
                    </div>
                  </div>
                </Link>
              </>
            )}

            {isMotorista && (
              <>
                <Link href="/freight-board">
                  <div className="flex items-center gap-4 p-4 rounded-2xl bg-primary/5 hover:bg-primary/10 transition-colors cursor-pointer border border-primary/10">
                    <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shrink-0">
                      <LayoutGrid className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="font-bold text-foreground">Quadro de Fretes</p>
                      <p className="text-xs text-slate-500 mt-0.5">Fretes anunciados por transportadoras</p>
                    </div>
                  </div>
                </Link>
                <Link href="/my-assignments">
                  <div className="flex items-center gap-4 p-4 rounded-2xl hover:bg-slate-50 transition-colors cursor-pointer border border-slate-100">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                      <ClipboardList className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div>
                      <p className="font-bold text-foreground">Minhas Atribuições</p>
                      <p className="text-xs text-slate-500 mt-0.5">Fretes atribuídos a você</p>
                    </div>
                  </div>
                </Link>
                <Link href="/profile">
                  <div className="flex items-center gap-4 p-4 rounded-2xl hover:bg-slate-50 transition-colors cursor-pointer border border-slate-100">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                      <Star className="w-5 h-5 text-amber-500" />
                    </div>
                    <div>
                      <p className="font-bold text-foreground">Meu Perfil & Avaliações</p>
                      <p className="text-xs text-slate-500 mt-0.5">Documentos e reputação</p>
                    </div>
                  </div>
                </Link>
              </>
            )}

            <div className="pt-4 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Resumo</p>
              <div className="space-y-2">
                {isMotorista ? (
                  <>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-500">Atribuições totais</span>
                      <span className="font-bold text-foreground">{(stats as any).totalAssignments ?? 0}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-500">Pendentes</span>
                      <span className="font-bold text-foreground">{(stats as any).pendingAssignments ?? 0}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-500">{isEmbarcador ? "Cargas ativas" : "Lances enviados"}</span>
                      <span className="font-bold text-foreground">{isEmbarcador ? stats.openCargos : stats.totalProposals}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-500">{isEmbarcador ? "Aguardando proposta" : "Lances aceitos"}</span>
                      <span className="font-bold text-foreground">{isEmbarcador ? stats.openCargos : stats.acceptedProposals}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-500">Total movimentado</span>
                      <span className="font-bold text-emerald-600">{formatCurrency(stats.totalValue)}</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
