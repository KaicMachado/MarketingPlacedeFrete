import { Link } from "wouter";
import { useGetMyCargos } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Plus, PackageOpen, Loader2, ArrowRight, Eye } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function MyCargos() {
  const { data: cargos, isLoading } = useGetMyCargos({ request: getAuthOptions() });

  if (isLoading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <Loader2 className="w-12 h-12 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-display font-bold text-foreground">Minhas Cargas</h1>
          <p className="text-muted-foreground mt-2 text-lg">Acompanhe as publicações e gerencie suas ofertas.</p>
        </div>
        <Link href="/cargos/new">
          <Button size="lg" className="rounded-xl shadow-lg shadow-primary/20 shrink-0">
            <Plus className="w-5 h-5 mr-2" />
            Nova Carga
          </Button>
        </Link>
      </div>

      {(!cargos || cargos.length === 0) ? (
        <Card className="py-24 bg-slate-50/50 border-dashed rounded-3xl">
          <div className="text-center">
            <div className="w-24 h-24 bg-white shadow-sm border border-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <PackageOpen className="w-10 h-10 text-primary/40" />
            </div>
            <h3 className="text-2xl font-display font-bold text-foreground">Você ainda não publicou cargas</h3>
            <p className="text-muted-foreground mt-2 mb-8 text-lg max-w-md mx-auto">Crie sua primeira oferta de frete para começar a receber propostas de transportadores do Brasil inteiro.</p>
            <Link href="/cargos/new">
              <Button size="lg" className="rounded-xl shadow-lg shadow-primary/20">
                <Plus className="w-5 h-5 mr-2" />
                Criar Minha Primeira Carga
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden rounded-3xl border-border/60 shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-border text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  <th className="px-6 py-5 rounded-tl-3xl">Status</th>
                  <th className="px-6 py-5">Identificação / Rota</th>
                  <th className="px-6 py-5">Valor Ofertado</th>
                  <th className="px-6 py-5">Interessados</th>
                  <th className="px-6 py-5">Data</th>
                  <th className="px-6 py-5 rounded-tr-3xl"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cargos.map((cargo) => (
                  <tr key={cargo.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-6 py-5 whitespace-nowrap">
                      {cargo.status === "open" && <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 border-none">Aberta</Badge>}
                      {cargo.status === "assigned" && <Badge variant="success" className="border-none">Alocada</Badge>}
                      {cargo.status === "delivered" && <Badge variant="outline" className="bg-slate-100 border-none">Entregue</Badge>}
                    </td>
                    <td className="px-6 py-5 min-w-[300px]">
                      <p className="font-display font-bold text-base text-foreground truncate mb-1.5">{cargo.title}</p>
                      <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
                        <span className="truncate max-w-[120px]">{cargo.origin}</span>
                        <ArrowRight className="w-4 h-4 text-slate-300 flex-shrink-0" />
                        <span className="truncate max-w-[120px]">{cargo.destination}</span>
                      </div>
                    </td>
                    <td className="px-6 py-5 whitespace-nowrap">
                      <span className="font-bold text-foreground">{formatCurrency(cargo.value)}</span>
                    </td>
                    <td className="px-6 py-5 whitespace-nowrap">
                      {cargo.proposalCount > 0 ? (
                        <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-200 border-none px-3 py-1">
                          {cargo.proposalCount} propostas
                        </Badge>
                      ) : (
                        <span className="text-slate-400 text-sm font-medium bg-slate-50 px-3 py-1 rounded-md border border-slate-100">Zero Lances</span>
                      )}
                    </td>
                    <td className="px-6 py-5 whitespace-nowrap text-sm font-medium text-slate-500">
                      {format(new Date(cargo.createdAt), "dd MMM, yyyy", { locale: ptBR })}
                    </td>
                    <td className="px-6 py-5 whitespace-nowrap text-right">
                      <Link href={`/cargos/${cargo.id}`}>
                        <Button variant="outline" size="sm" className="rounded-lg font-bold border-slate-200 text-slate-600 hover:text-primary hover:border-primary/30 hover:bg-primary/5 transition-all opacity-0 group-hover:opacity-100 focus:opacity-100">
                          <Eye className="w-4 h-4 mr-1.5" />
                          Detalhes
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
