import { useState } from "react";
import { Link } from "wouter";
import { useGetMyCargos, useGetCargo } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Plus, PackageOpen, Loader2, ArrowRight, Eye, CheckCircle2, Star } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { RatingModal } from "@/components/ui/rating-modal";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

export default function MyCargos() {
  const { token } = useAuth();
  const { toast } = useToast();
  const { data: cargos, isLoading, refetch } = useGetMyCargos({ request: getAuthOptions() });
  const [delivering, setDelivering] = useState<string | null>(null);
  const [confirmDeliverCargo, setConfirmDeliverCargo] = useState<any | null>(null);
  const [ratingCargo, setRatingCargo] = useState<any | null>(null);
  const [ratingTargetId, setRatingTargetId] = useState<string>("");
  const [ratingTargetName, setRatingTargetName] = useState<string>("");

  const handleDeliver = async (cargoId: string) => {
    setDelivering(cargoId);
    try {
      const res = await fetch(`/api/cargos/${cargoId}/deliver`, {
        method: "PATCH",
        headers: getAuthOptions(token).headers,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Erro ao finalizar");
      }
      toast({ title: "Frete finalizado!", description: "A carga foi marcada como entregue." });
      setConfirmDeliverCargo(null);

      const cargo = cargos?.find(c => c.id === cargoId);
      if (cargo) {
        setRatingCargo(cargo);
        setRatingTargetId("");
        setRatingTargetName("transportadora");
      }
      refetch();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setDelivering(null);
    }
  };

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
                  <th className="px-6 py-5 rounded-tr-3xl text-right">Ações</th>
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
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        {cargo.status === "assigned" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="rounded-lg font-bold border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:border-emerald-400 transition-all"
                            onClick={() => setConfirmDeliverCargo(cargo)}
                          >
                            <CheckCircle2 className="w-4 h-4 mr-1.5" />
                            Finalizar
                          </Button>
                        )}
                        {cargo.status === "delivered" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="rounded-lg font-bold border-amber-200 text-amber-700 hover:bg-amber-50 hover:border-amber-400"
                            onClick={() => {
                              setRatingCargo(cargo);
                              setRatingTargetId("");
                              setRatingTargetName("transportadora parceira");
                            }}
                          >
                            <Star className="w-4 h-4 mr-1.5" />
                            Avaliar
                          </Button>
                        )}
                        <Link href={`/cargos/${cargo.id}`}>
                          <Button variant="outline" size="sm" className="rounded-lg font-bold border-slate-200 text-slate-600 hover:text-primary hover:border-primary/30 hover:bg-primary/5 transition-all">
                            <Eye className="w-4 h-4 mr-1.5" />
                            Detalhes
                          </Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Confirm Deliver Dialog */}
      <Dialog open={!!confirmDeliverCargo} onOpenChange={(o) => !o && setConfirmDeliverCargo(null)}>
        <DialogContent className="sm:max-w-[420px] rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-display font-bold flex items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-500" />
              Confirmar Entrega
            </DialogTitle>
            <DialogDescription className="text-base mt-2">
              Tem certeza que deseja marcar a carga <strong>"{confirmDeliverCargo?.title}"</strong> como entregue? Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-3 sm:gap-0 pt-4">
            <Button variant="outline" className="rounded-xl" onClick={() => setConfirmDeliverCargo(null)}>Cancelar</Button>
            <Button
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg"
              disabled={delivering === confirmDeliverCargo?.id}
              onClick={() => confirmDeliverCargo && handleDeliver(confirmDeliverCargo.id)}
            >
              {delivering === confirmDeliverCargo?.id ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
              Confirmar Entrega
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rating Modal */}
      {ratingCargo && (
        <RatingModal
          open={!!ratingCargo}
          onClose={() => setRatingCargo(null)}
          cargoId={ratingCargo.id}
          cargoTitle={ratingCargo.title}
          toUserId={ratingTargetId || "placeholder"}
          toUserName={ratingTargetName}
          onSuccess={() => refetch()}
        />
      )}
    </div>
  );
}
