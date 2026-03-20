import { useState } from "react";
import { useListCargos, useCreateProposal, Cargo, CargoStatus } from "@workspace/api-client-react";
import { getAuthOptions, formatCurrency, formatWeight } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Scale, DollarSign, PackageOpen, Loader2 } from "lucide-react";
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
  
  const { toast } = useToast();
  const form = useForm<ProposalForm>({ resolver: zodResolver(proposalSchema) });

  const { mutate: submitProposal, isPending } = useCreateProposal({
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
    form.reset({ value: cargo.value }); // Suggest full value initially
  };

  if (isLoading) return <div className="p-8 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  const canPropose = user?.role === "transportadora" || user?.role === "motorista";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-slate-900">Buscar Cargas</h1>
          <p className="text-slate-500 mt-1">Encontre as melhores oportunidades de frete.</p>
        </div>
      </div>

      {(!cargos || cargos.length === 0) ? (
        <Card className="py-16 bg-slate-50 border-dashed">
          <div className="text-center">
            <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center mx-auto mb-4">
              <PackageOpen className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900">Nenhuma carga disponível</h3>
            <p className="text-slate-500 mt-1">Volte mais tarde para novas oportunidades.</p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {cargos.map((cargo) => (
            <Card key={cargo.id} className="group overflow-hidden flex flex-col">
              <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex-1">
                <div className="flex justify-between items-start mb-4">
                  <Badge variant="secondary" className="bg-blue-100 text-blue-700 hover:bg-blue-200">Disponível</Badge>
                  <span className="text-xs text-slate-400 font-medium">
                    {format(new Date(cargo.createdAt), "dd MMM", { locale: ptBR })}
                  </span>
                </div>
                
                <h3 className="font-display font-bold text-lg mb-4 line-clamp-2">{cargo.title}</h3>
                
                <div className="space-y-3">
                  <div className="flex gap-3">
                    <div className="flex flex-col items-center mt-1">
                      <div className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                      <div className="w-0.5 h-6 bg-slate-200" />
                      <div className="w-2.5 h-2.5 rounded-full bg-primary" />
                    </div>
                    <div className="flex-1 space-y-3">
                      <p className="text-sm text-slate-700 font-medium truncate" title={cargo.origin}>{cargo.origin}</p>
                      <p className="text-sm text-slate-900 font-bold truncate" title={cargo.destination}>{cargo.destination}</p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="p-5 bg-white border-t border-slate-100">
                <div className="flex justify-between items-center mb-5">
                  <div className="flex items-center gap-1.5 text-slate-600">
                    <Scale className="w-4 h-4" />
                    <span className="text-sm font-medium">{formatWeight(cargo.weight)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-600">
                    <DollarSign className="w-4 h-4" />
                    <span className="text-sm font-bold">{formatCurrency(cargo.value)}</span>
                  </div>
                </div>
                
                {canPropose && (
                  <Button 
                    className="w-full shadow-none hover:-translate-y-0" 
                    onClick={() => openProposalDialog(cargo)}
                  >
                    Enviar Proposta
                  </Button>
                )}
                {!canPropose && (
                  <p className="text-xs text-center text-slate-500 font-medium bg-slate-50 py-2 rounded-lg">
                    Embarcador: {cargo.shipperName}
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!selectedCargo} onOpenChange={(open) => !open && setSelectedCargo(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Enviar Proposta</DialogTitle>
            <DialogDescription>
              Você está enviando uma proposta para <strong>{selectedCargo?.title}</strong>.
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={form.handleSubmit(onSubmitProposal)} className="space-y-4 pt-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Valor da sua proposta (R$)</label>
              <input
                type="number"
                step="0.01"
                {...form.register("value")}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-primary/50"
              />
              {form.formState.errors.value && <p className="text-red-500 text-sm mt-1">{form.formState.errors.value.message}</p>}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Mensagem (Opcional)</label>
              <textarea
                {...form.register("message")}
                rows={3}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-primary/50 resize-none"
                placeholder="Ex: Tenho caminhão baú disponível nesta região amanhã..."
              />
            </div>
            
            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setSelectedCargo(null)}>Cancelar</Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                Confirmar Envio
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
