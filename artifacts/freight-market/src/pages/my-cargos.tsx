import { Link } from "wouter";
import { useGetMyCargos } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Plus, PackageOpen, Loader2, ArrowRight } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function MyCargos() {
  const { data: cargos, isLoading } = useGetMyCargos({ request: getAuthOptions() });

  if (isLoading) return <div className="p-8 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-slate-900">Minhas Cargas</h1>
          <p className="text-slate-500 mt-1">Gerencie as cargas que você publicou.</p>
        </div>
        <Link href="/cargos/new">
          <Button variant="gradient" className="shrink-0">
            <Plus className="w-5 h-5 mr-2" />
            Publicar Nova Carga
          </Button>
        </Link>
      </div>

      {(!cargos || cargos.length === 0) ? (
        <Card className="py-16 bg-slate-50 border-dashed">
          <div className="text-center">
            <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center mx-auto mb-4">
              <PackageOpen className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900">Você ainda não publicou cargas</h3>
            <p className="text-slate-500 mt-1 mb-6">Crie sua primeira oferta de frete para receber propostas.</p>
            <Link href="/cargos/new">
              <Button>Criar Minha Primeira Carga</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-sm font-medium text-slate-500 uppercase tracking-wider">
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Título / Rota</th>
                  <th className="px-6 py-4">Valor Original</th>
                  <th className="px-6 py-4">Propostas</th>
                  <th className="px-6 py-4">Data</th>
                  <th className="px-6 py-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cargos.map((cargo) => (
                  <tr key={cargo.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      {cargo.status === "open" && <Badge variant="secondary" className="bg-blue-100 text-blue-700">Aberta</Badge>}
                      {cargo.status === "assigned" && <Badge variant="success">Alocada</Badge>}
                      {cargo.status === "delivered" && <Badge variant="outline">Entregue</Badge>}
                    </td>
                    <td className="px-6 py-4 min-w-[250px]">
                      <p className="font-semibold text-slate-900 truncate">{cargo.title}</p>
                      <div className="flex items-center gap-2 text-sm text-slate-500 mt-1">
                        <span className="truncate max-w-[120px]">{cargo.origin}</span>
                        <ArrowRight className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate max-w-[120px]">{cargo.destination}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap font-medium text-slate-700">
                      {formatCurrency(cargo.value)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {cargo.proposalCount > 0 ? (
                        <Badge variant="secondary" className="bg-amber-100 text-amber-800">
                          {cargo.proposalCount} propostas
                        </Badge>
                      ) : (
                        <span className="text-slate-400 text-sm">Nenhuma ainda</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                      {format(new Date(cargo.createdAt), "dd/MM/yyyy", { locale: ptBR })}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <Link href={`/cargos/${cargo.id}`}>
                        <Button variant="outline" size="sm" className="font-medium text-primary border-primary/20 hover:bg-primary/5">
                          Ver Detalhes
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
