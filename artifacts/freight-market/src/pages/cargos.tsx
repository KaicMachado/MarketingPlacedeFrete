import { useState, useMemo, useEffect, useCallback } from "react";
import { useListCargos, useCreateProposal, Cargo, CargoStatus } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency, formatWeight } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Scale, DollarSign, PackageOpen, Loader2, ArrowRight, Truck, Search, X, SlidersHorizontal, Zap, Heart } from "lucide-react";
import { RecommendedCargos } from "@/components/recommended-cargos";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

const VEHICLE_TYPES = [
  { value: "", label: "Todos" },
  { value: "truck", label: "Caminhão" },
  { value: "van", label: "Van / Utilitário" },
  { value: "semi", label: "Carreta" },
  { value: "refrigerated", label: "Refrigerado" },
  { value: "flatbed", label: "Prancha" },
  { value: "tanker", label: "Tanque" },
  { value: "any", label: "Qualquer" },
];

const proposalSchema = z.object({
  value: z.coerce.number().min(1, "Valor é obrigatório"),
  message: z.string().optional(),
});
type ProposalForm = z.infer<typeof proposalSchema>;

export default function CargosList() {
  const { user, token } = useAuth();
  const { data: cargos, isLoading, refetch } = useListCargos({ status: CargoStatus.open }, { request: getAuthOptions() });
  const [selectedCargo, setSelectedCargo] = useState<Cargo | null>(null);
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [filterVehicle, setFilterVehicle] = useState("");
  const [filterMaxValue, setFilterMaxValue] = useState("");
  const [filterMinWeight, setFilterMinWeight] = useState("");
  const [filterUrgentOnly, setFilterUrgentOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [togglingFav, setTogglingFav] = useState<string | null>(null);

  const { toast } = useToast();

  const canFavorite = user?.role === "transportadora" || user?.role === "motorista";

  useEffect(() => {
    if (!canFavorite || !token) return;
    fetch("/api/favorites/ids", { headers: getAuthOptions(token).headers })
      .then(r => r.ok ? r.json() : [])
      .then((ids: string[]) => setFavoriteIds(new Set(ids)))
      .catch(() => {});
  }, [canFavorite, token]);

  const toggleFavorite = useCallback(async (cargoId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token || togglingFav) return;
    setTogglingFav(cargoId);
    try {
      const res = await fetch(`/api/favorites/${cargoId}/toggle`, {
        method: "POST",
        headers: getAuthOptions(token).headers,
      });
      if (res.ok) {
        const data = await res.json();
        setFavoriteIds(prev => {
          const next = new Set(prev);
          data.favorited ? next.add(cargoId) : next.delete(cargoId);
          return next;
        });
        toast({ title: data.favorited ? "Adicionado aos favoritos" : "Removido dos favoritos" });
      }
    } catch {}
    finally { setTogglingFav(null); }
  }, [token, togglingFav, toast]);

  const form = useForm<ProposalForm>({ resolver: zodResolver(proposalSchema) });

  const { mutate: submitProposal, isPending } = useCreateProposal({
    request: getAuthOptions(),
    mutation: {
      onSuccess: () => {
        toast({ title: "Sucesso!", description: "Sua proposta foi enviada." });
        setSelectedCargo(null);
        form.reset();
        refetch();
      },
      onError: (err: any) => {
        toast({ title: "Erro", description: err.message, variant: "destructive" });
      }
    }
  });

  const onSubmitProposal = (data: ProposalForm) => {
    if (!selectedCargo) return;
    submitProposal({ data: { ...data, cargoId: selectedCargo.id } });
  };

  const openProposalDialog = (cargo: Cargo) => {
    setSelectedCargo(cargo);
    form.reset({ value: cargo.value });
  };

  const hasActiveFilters = filterVehicle || filterMaxValue || filterMinWeight || filterUrgentOnly;

  const clearFilters = () => {
    setFilterVehicle("");
    setFilterMaxValue("");
    setFilterMinWeight("");
    setFilterUrgentOnly(false);
    setSearch("");
  };

  const filteredCargos = useMemo(() => {
    if (!cargos) return [];
    return cargos.filter(c => {
      const term = search.toLowerCase().trim();
      if (term && !c.title.toLowerCase().includes(term) && !c.origin.toLowerCase().includes(term) && !c.destination.toLowerCase().includes(term)) return false;
      if (filterVehicle && (c as any).vehicleType !== filterVehicle) return false;
      if (filterMaxValue && c.value > Number(filterMaxValue)) return false;
      if (filterMinWeight && c.weight < Number(filterMinWeight)) return false;
      if (filterUrgentOnly && !(c as any).isUrgent) return false;
      return true;
    });
  }, [cargos, search, filterVehicle, filterMaxValue, filterMinWeight, filterUrgentOnly]);

  if (isLoading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <Loader2 className="w-12 h-12 animate-spin text-primary" />
      <p className="text-muted-foreground font-medium">Buscando cargas disponíveis...</p>
    </div>
  );

  const canPropose = user?.role === "transportadora";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-display font-bold text-foreground">Buscar Cargas</h1>
          <p className="text-muted-foreground mt-2 text-lg">Encontre as melhores oportunidades de frete no mercado.</p>
        </div>
        {cargos && cargos.length > 0 && (
          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button onClick={clearFilters} className="text-xs font-bold text-red-500 hover:text-red-700 transition-colors flex items-center gap-1">
                <X className="w-3 h-3" /> Limpar filtros
              </button>
            )}
            <div className="flex items-center text-sm text-slate-500 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl">
              <span className="font-bold text-foreground mr-1">{filteredCargos.length}</span>
              {hasActiveFilters || search ? `de ${cargos.length} cargas` : "cargas disponíveis"}
            </div>
          </div>
        )}
      </div>

      {/* Recommended cargos */}
      {user?.role !== "embarcador" && (
        <RecommendedCargos
          canPropose={canPropose}
          onPropose={canPropose ? openProposalDialog : undefined}
        />
      )}

      {/* Search + filter bar */}
      {cargos && cargos.length > 0 && (
        <div className="space-y-3">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 pointer-events-none" />
              <Input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Buscar por título, cidade de origem ou destino..."
                className="pl-12 pr-12 h-12 rounded-2xl border-border/60 bg-white shadow-sm text-base focus-visible:ring-2 focus-visible:ring-primary/40"
              />
              {search && (
                <button onClick={() => setSearch("")} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
            <Button
              variant="outline"
              onClick={() => setShowFilters(v => !v)}
              className={cn("h-12 rounded-2xl gap-2 px-4 shrink-0", hasActiveFilters && "border-primary text-primary bg-primary/5")}
            >
              <SlidersHorizontal className="w-4 h-4" />
              Filtros
              {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-primary ml-1" />}
            </Button>
          </div>

          {showFilters && (
            <Card className="rounded-2xl border-border/60 shadow-sm">
              <CardContent className="p-5 space-y-5">
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Tipo de Veículo</p>
                  <div className="flex flex-wrap gap-2">
                    {VEHICLE_TYPES.map((vt) => (
                      <button
                        key={vt.value}
                        onClick={() => setFilterVehicle(vt.value)}
                        className={cn(
                          "px-3 py-1.5 rounded-xl border text-xs font-bold transition-all",
                          filterVehicle === vt.value
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-slate-200 bg-white text-slate-600 hover:border-primary/40"
                        )}
                      >
                        {vt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">Valor Máximo (R$)</label>
                    <input
                      type="number"
                      value={filterMaxValue}
                      onChange={e => setFilterMaxValue(e.target.value)}
                      placeholder="Ex: 5000"
                      className="w-full px-4 py-2.5 rounded-xl border border-input bg-slate-50 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">Peso Mínimo (kg)</label>
                    <input
                      type="number"
                      value={filterMinWeight}
                      onChange={e => setFilterMinWeight(e.target.value)}
                      placeholder="Ex: 1000"
                      className="w-full px-4 py-2.5 rounded-xl border border-input bg-slate-50 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                </div>

                <button
                  onClick={() => setFilterUrgentOnly(v => !v)}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-xl border-2 font-bold text-sm transition-all",
                    filterUrgentOnly
                      ? "border-amber-400 bg-amber-50 text-amber-700"
                      : "border-slate-200 bg-white text-slate-500 hover:border-amber-300"
                  )}
                >
                  <Zap className={cn("w-4 h-4", filterUrgentOnly ? "text-amber-500 fill-amber-500" : "text-slate-300")} />
                  Apenas Fretes Urgentes
                </button>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {(!cargos || cargos.length === 0) ? (
        <Card className="py-20 bg-slate-50/50 border-dashed rounded-3xl">
          <div className="text-center">
            <div className="w-24 h-24 bg-slate-200/50 rounded-full flex items-center justify-center mx-auto mb-6">
              <PackageOpen className="w-12 h-12 text-slate-400" />
            </div>
            <h3 className="text-2xl font-display font-bold text-foreground">Nenhuma carga disponível no momento</h3>
            <p className="text-muted-foreground mt-2 max-w-md mx-auto text-lg">As cargas são publicadas a todo momento. Fique de olho ou ajuste seus filtros.</p>
          </div>
        </Card>
      ) : filteredCargos.length === 0 ? (
        <Card className="py-20 bg-slate-50/50 border-dashed rounded-3xl">
          <div className="text-center">
            <div className="w-24 h-24 bg-slate-200/50 rounded-full flex items-center justify-center mx-auto mb-6">
              <Search className="w-12 h-12 text-slate-400" />
            </div>
            <h3 className="text-2xl font-display font-bold text-foreground">Nenhuma carga encontrada</h3>
            <p className="text-muted-foreground mt-2 max-w-md mx-auto text-lg">Tente outros filtros ou limpe a busca.</p>
            <Button variant="outline" className="mt-6 rounded-xl" onClick={clearFilters}>
              <X className="w-4 h-4 mr-2" /> Limpar filtros
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
          {filteredCargos.map((cargo) => {
            const isUrgent = !!(cargo as any).isUrgent;
            const vehicleType = (cargo as any).vehicleType;
            return (
              <Card key={cargo.id} className={cn(
                "group overflow-hidden flex flex-col rounded-3xl border-border/60 hover:shadow-2xl hover:shadow-primary/5 transition-all duration-300 hover:-translate-y-1",
                isUrgent && "ring-2 ring-amber-400/60"
              )}>
                <div className="p-6 border-b border-border/40 bg-slate-50/50 flex-1 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl -mr-10 -mt-10" />

                  <div className="flex justify-between items-start mb-6 relative">
                    <div className="flex items-center gap-2">
                      <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-200 border-none font-bold px-3 py-1">Disponível</Badge>
                      {isUrgent && (
                        <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-200 border-none font-bold px-2.5 py-1 flex items-center gap-1">
                          <Zap className="w-3 h-3 fill-amber-600" /> Urgente
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-muted-foreground font-semibold bg-white px-2 py-1 rounded-md border border-slate-200 shadow-sm">
                        {format(new Date(cargo.createdAt), "dd MMM", { locale: ptBR })}
                      </span>
                      {canFavorite && (
                        <button
                          onClick={(e) => toggleFavorite(cargo.id, e)}
                          disabled={togglingFav === cargo.id}
                          className={cn(
                            "w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200 border shadow-sm",
                            favoriteIds.has(cargo.id)
                              ? "bg-red-50 border-red-200 text-red-500 hover:bg-red-100"
                              : "bg-white border-slate-200 text-slate-300 hover:text-red-400 hover:border-red-200"
                          )}
                          title={favoriteIds.has(cargo.id) ? "Remover dos favoritos" : "Adicionar aos favoritos"}
                        >
                          {togglingFav === cargo.id
                            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            : <Heart className={cn("w-3.5 h-3.5", favoriteIds.has(cargo.id) && "fill-red-500")} />
                          }
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="font-display font-bold text-xl mb-4 line-clamp-2 text-foreground relative">{cargo.title}</h3>

                  {vehicleType && (
                    <div className="flex items-center gap-2 mb-4">
                      <Truck className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="text-xs font-semibold text-slate-500">
                        {VEHICLE_TYPES.find(v => v.value === vehicleType)?.label ?? vehicleType}
                      </span>
                    </div>
                  )}

                  <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 relative">
                    <div className="flex items-center gap-3">
                      <div className="flex flex-col items-center">
                        <div className="w-3 h-3 rounded-full bg-slate-300 ring-4 ring-slate-100" />
                        <div className="w-0.5 h-8 bg-slate-200 my-1" />
                        <div className="w-3 h-3 rounded-full bg-primary ring-4 ring-primary/20" />
                      </div>
                      <div className="flex-1 space-y-4">
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Origem</p>
                          <p className="text-sm text-foreground font-bold truncate" title={cargo.origin}>{cargo.origin}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Destino</p>
                          <p className="text-sm text-foreground font-bold truncate" title={cargo.destination}>{cargo.destination}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-6 bg-white border-t border-slate-100">
                  <div className="flex justify-between items-end mb-6">
                    <div>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Peso</p>
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <Scale className="w-4 h-4 text-primary" />
                        <span className="font-bold">{formatWeight(cargo.weight)}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Valor</p>
                      <div className="flex items-center gap-1.5 text-emerald-600 justify-end">
                        <DollarSign className="w-5 h-5" />
                        <span className="text-xl font-display font-bold">{formatCurrency(cargo.value).replace('R$', '')}</span>
                      </div>
                    </div>
                  </div>

                  {canPropose ? (
                    <Button
                      className="w-full h-12 rounded-xl text-base shadow-lg shadow-primary/20"
                      onClick={() => openProposalDialog(cargo)}
                    >
                      <Truck className="w-5 h-5 mr-2" />
                      Enviar Proposta
                    </Button>
                  ) : user?.role === "motorista" ? (
                    <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 text-center">
                      <p className="text-xs font-bold text-amber-600 uppercase tracking-wider mb-1">Canal Transportadora</p>
                      <p className="text-xs text-amber-700">Aguarde atribuição de uma transportadora</p>
                    </div>
                  ) : (
                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-center">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Embarcador</p>
                      <p className="text-sm text-slate-700 font-semibold truncate">{cargo.shipperName}</p>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={!!selectedCargo} onOpenChange={(open) => !open && setSelectedCargo(null)}>
        <DialogContent className="sm:max-w-[500px] p-0 overflow-hidden rounded-3xl">
          <div className="bg-primary/5 p-6 border-b border-slate-100">
            <DialogHeader>
              <DialogTitle className="text-2xl font-display font-bold flex items-center gap-2">
                <Truck className="w-6 h-6 text-primary" />
                Enviar Proposta
              </DialogTitle>
              <DialogDescription className="text-base mt-2">
                Oferta para <strong className="text-foreground">{selectedCargo?.title}</strong>
              </DialogDescription>
            </DialogHeader>
          </div>

          <form onSubmit={form.handleSubmit(onSubmitProposal)} className="p-6 space-y-6">
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-600">Valor Original:</span>
              <span className="text-lg font-bold text-slate-900">{selectedCargo ? formatCurrency(selectedCargo.value) : ''}</span>
            </div>

            <div>
              <label className="block text-sm font-bold text-foreground mb-2">Seu Lance (R$)</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <span className="text-slate-500 font-bold">R$</span>
                </div>
                <input
                  type="number"
                  step="0.01"
                  {...form.register("value")}
                  className="w-full pl-12 pr-4 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/50 text-lg font-bold shadow-sm"
                  placeholder="0.00"
                />
              </div>
              {form.formState.errors.value && <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.value.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-bold text-foreground mb-2">Mensagem Adicional (Opcional)</label>
              <textarea
                {...form.register("message")}
                rows={3}
                className="w-full px-4 py-3 rounded-xl border border-input focus:ring-2 focus:ring-primary/50 resize-none shadow-sm"
                placeholder="Ex: Tenho caminhão baú disponível nesta região para coletar amanhã..."
              />
            </div>

            <DialogFooter className="pt-2 gap-3 sm:gap-0">
              <Button type="button" variant="outline" className="h-12 rounded-xl" onClick={() => setSelectedCargo(null)}>Cancelar</Button>
              <Button type="submit" className="h-12 rounded-xl shadow-lg shadow-primary/20 px-8" disabled={isPending}>
                {isPending ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : null}
                Confirmar Lance
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
