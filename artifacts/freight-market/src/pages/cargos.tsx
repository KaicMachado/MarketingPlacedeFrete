import { useState, useMemo } from "react";
import { useListCargos, useCreateProposal, Cargo, CargoStatus } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency, formatWeight } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Scale, DollarSign, PackageOpen, Loader2, ArrowRight, Truck, Search, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

const proposalSchema = z.object({
  value: z.coerce.number().min(1, "Valor é obrigatório"),
  message: z.string().optional(),
});
type ProposalForm = z.infer<typeof proposalSchema>;

export default function CargosList() {
  const { user } = useAuth();
  const { data: cargos, isLoading, refetch } = useListCargos({ status: CargoStatus.open }, { request: getAuthOptions() });
  const [selectedCargo, setSelectedCargo] = useState<Cargo | null>(null);
  const [search, setSearch] = useState("");

  const { toast } = useToast();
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

  const filteredCargos = useMemo(() => {
    if (!cargos) return [];
    if (!search.trim()) return cargos;
    const term = search.toLowerCase().trim();
    return cargos.filter(c =>
      c.title.toLowerCase().includes(term) ||
      c.origin.toLowerCase().includes(term) ||
      c.destination.toLowerCase().includes(term)
    );
  }, [cargos, search]);

  if (isLoading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <Loader2 className="w-12 h-12 animate-spin text-primary" />
      <p className="text-muted-foreground font-medium">Buscando cargas disponíveis...</p>
    </div>
  );

  // Apenas transportadoras enviam propostas para embarcadores
  const canPropose = user?.role === "transportadora";

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-display font-bold text-foreground">Buscar Cargas</h1>
          <p className="text-muted-foreground mt-2 text-lg">Encontre as melhores oportunidades de frete no mercado.</p>
        </div>
        {cargos && cargos.length > 0 && (
          <div className="flex items-center text-sm text-slate-500 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl">
            <span className="font-bold text-foreground mr-1">{filteredCargos.length}</span>
            {search ? `de ${cargos.length} cargas encontradas` : "cargas disponíveis"}
          </div>
        )}
      </div>

      {/* Search bar */}
      {cargos && cargos.length > 0 && (
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 pointer-events-none" />
          <Input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por título, cidade de origem ou destino..."
            className="pl-12 pr-12 h-14 rounded-2xl border-border/60 bg-white shadow-sm text-base focus-visible:ring-2 focus-visible:ring-primary/40"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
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
            <p className="text-muted-foreground mt-2 max-w-md mx-auto text-lg">Tente buscar por outro termo, cidade ou rota.</p>
            <Button variant="outline" className="mt-6 rounded-xl" onClick={() => setSearch("")}>
              <X className="w-4 h-4 mr-2" /> Limpar busca
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
          {filteredCargos.map((cargo) => (
            <Card key={cargo.id} className="group overflow-hidden flex flex-col rounded-3xl border-border/60 hover:shadow-2xl hover:shadow-primary/5 transition-all duration-300 hover:-translate-y-1">
              <div className="p-6 border-b border-border/40 bg-slate-50/50 flex-1 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl -mr-10 -mt-10" />
                
                <div className="flex justify-between items-start mb-6 relative">
                  <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-200 border-none font-bold px-3 py-1">Disponível</Badge>
                  <span className="text-xs text-muted-foreground font-semibold bg-white px-2 py-1 rounded-md border border-slate-200 shadow-sm">
                    {format(new Date(cargo.createdAt), "dd MMM", { locale: ptBR })}
                  </span>
                </div>
                
                <h3 className="font-display font-bold text-xl mb-6 line-clamp-2 text-foreground relative">{cargo.title}</h3>
                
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
          ))}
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
