import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { useCreateCargo } from "@workspace/api-client-react";
import { getAuthOptions } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

const cargoSchema = z.object({
  title: z.string().min(5, "O título deve ser descritivo"),
  origin: z.string().min(3, "Origem obrigatória"),
  destination: z.string().min(3, "Destino obrigatório"),
  value: z.coerce.number().min(10, "Valor mínimo inválido"),
  weight: z.coerce.number().min(1, "Peso obrigatório (kg)"),
  description: z.string().optional(),
});

type CargoForm = z.infer<typeof cargoSchema>;

export default function CreateCargo() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const form = useForm<CargoForm>({
    resolver: zodResolver(cargoSchema)
  });

  const { mutate: create, isPending } = useCreateCargo({
    mutation: {
      onSuccess: () => {
        toast({ title: "Carga publicada!", description: "Sua oferta já está visível para os transportadores." });
        setLocation("/my-cargos");
      },
      onError: (err: any) => {
        toast({ title: "Erro ao publicar", description: err.message, variant: "destructive" });
      }
    }
  });

  const onSubmit = (data: CargoForm) => {
    create({ data });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/my-cargos">
          <Button variant="ghost" size="icon" className="rounded-full bg-white shadow-sm border border-slate-200">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-display font-bold text-slate-900">Publicar Nova Carga</h1>
          <p className="text-slate-500 mt-1">Preencha os detalhes do frete.</p>
        </div>
      </div>

      <Card>
        <CardContent className="p-6 sm:p-8">
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-2">Título do Frete</label>
              <input
                {...form.register("title")}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white"
                placeholder="Ex: Carga Paletizada, Cimento em Sacos..."
              />
              {form.formState.errors.title && <p className="text-red-500 text-sm mt-1.5">{form.formState.errors.title.message}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold text-slate-900 mb-2">Origem (Coleta)</label>
                <input
                  {...form.register("origin")}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white"
                  placeholder="Cidade - UF"
                />
                {form.formState.errors.origin && <p className="text-red-500 text-sm mt-1.5">{form.formState.errors.origin.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-900 mb-2">Destino (Entrega)</label>
                <input
                  {...form.register("destination")}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white"
                  placeholder="Cidade - UF"
                />
                {form.formState.errors.destination && <p className="text-red-500 text-sm mt-1.5">{form.formState.errors.destination.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-900 mb-2">Valor Estimado (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  {...form.register("value")}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white"
                  placeholder="0,00"
                />
                {form.formState.errors.value && <p className="text-red-500 text-sm mt-1.5">{form.formState.errors.value.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-900 mb-2">Peso Bruto (kg)</label>
                <input
                  type="number"
                  {...form.register("weight")}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white"
                  placeholder="Ex: 12000"
                />
                {form.formState.errors.weight && <p className="text-red-500 text-sm mt-1.5">{form.formState.errors.weight.message}</p>}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-2">Descrição / Observações (Opcional)</label>
              <textarea
                {...form.register("description")}
                rows={4}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white resize-none"
                placeholder="Detalhes sobre a carga, horário de coleta, necessidades especiais do veículo..."
              />
            </div>

            <div className="pt-4 flex justify-end">
              <Button type="submit" variant="gradient" className="h-12 px-8 text-base shadow-lg hover:shadow-xl" disabled={isPending}>
                {isPending ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Save className="w-5 h-5 mr-2" />}
                Publicar Carga
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
