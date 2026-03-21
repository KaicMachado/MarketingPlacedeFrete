import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, Save, PackageSearch, MapPin, DollarSign, AlignLeft } from "lucide-react";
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
        toast({ title: "Carga publicada com sucesso!", description: "Sua oferta já está visível para os transportadores na rede." });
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
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/my-cargos">
          <Button variant="outline" size="icon" className="rounded-xl bg-white shadow-sm border-slate-200 hover:bg-slate-50 hover:text-primary">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-foreground">Publicar Nova Carga</h1>
          <p className="text-muted-foreground mt-1 text-lg">Forneça as informações precisas para atrair bons transportadores.</p>
        </div>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        
        {/* Section 1: Info */}
        <Card className="rounded-3xl border-border/60 shadow-sm overflow-hidden">
          <div className="bg-slate-50/80 px-6 py-4 border-b border-border/40 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <PackageSearch className="w-5 h-5 text-blue-600" />
            </div>
            <h2 className="text-xl font-display font-bold text-foreground">Informações da Carga</h2>
          </div>
          <CardContent className="p-6 sm:p-8 space-y-6">
            <div>
              <label className="block text-sm font-bold text-foreground mb-2">Título do Frete</label>
              <input
                {...form.register("title")}
                className="w-full px-5 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white text-base font-medium placeholder:font-normal"
                placeholder="Ex: Carga Paletizada, Cimento em Sacos, Bobinas..."
              />
              {form.formState.errors.title && <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.title.message}</p>}
            </div>
            
            <div>
              <label className="block text-sm font-bold text-foreground mb-2">Peso Bruto Estimado (kg)</label>
              <input
                type="number"
                {...form.register("weight")}
                className="w-full px-5 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white text-base font-medium placeholder:font-normal"
                placeholder="Ex: 12000"
              />
              {form.formState.errors.weight && <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.weight.message}</p>}
            </div>
          </CardContent>
        </Card>

        {/* Section 2: Rota */}
        <Card className="rounded-3xl border-border/60 shadow-sm overflow-hidden">
          <div className="bg-slate-50/80 px-6 py-4 border-b border-border/40 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-emerald-600" />
            </div>
            <h2 className="text-xl font-display font-bold text-foreground">Rota</h2>
          </div>
          <CardContent className="p-6 sm:p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative">
              {/* Decorative connector for desktop */}
              <div className="hidden md:block absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-0.5 bg-slate-200 mt-2" />
              <div className="hidden md:flex absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-white border border-slate-200 rounded-full items-center justify-center text-slate-400 mt-2 shadow-sm z-10">
                <ArrowRight className="w-4 h-4" />
              </div>

              <div>
                <label className="block text-sm font-bold text-foreground mb-2">Origem (Local de Coleta)</label>
                <input
                  {...form.register("origin")}
                  className="w-full px-5 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white text-base font-medium placeholder:font-normal"
                  placeholder="Cidade - UF"
                />
                {form.formState.errors.origin && <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.origin.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-bold text-foreground mb-2">Destino (Local de Entrega)</label>
                <input
                  {...form.register("destination")}
                  className="w-full px-5 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white text-base font-medium placeholder:font-normal"
                  placeholder="Cidade - UF"
                />
                {form.formState.errors.destination && <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.destination.message}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Section 3: Finanças & Descrição */}
        <Card className="rounded-3xl border-border/60 shadow-sm overflow-hidden">
          <div className="bg-slate-50/80 px-6 py-4 border-b border-border/40 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-100 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-indigo-600" />
            </div>
            <h2 className="text-xl font-display font-bold text-foreground">Detalhes Financeiros & Extras</h2>
          </div>
          <CardContent className="p-6 sm:p-8 space-y-8">
            <div>
              <label className="block text-sm font-bold text-foreground mb-2">Valor Estimado do Frete (R$)</label>
              <div className="relative max-w-md">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <span className="text-slate-500 font-bold">R$</span>
                </div>
                <input
                  type="number"
                  step="0.01"
                  {...form.register("value")}
                  className="w-full pl-12 pr-5 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white text-xl font-bold"
                  placeholder="0.00"
                />
              </div>
              {form.formState.errors.value && <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.value.message}</p>}
            </div>

            <div>
              <label className="flex items-center gap-2 text-sm font-bold text-foreground mb-2">
                <AlignLeft className="w-4 h-4 text-slate-400" />
                Descrição / Observações (Opcional)
              </label>
              <textarea
                {...form.register("description")}
                rows={4}
                className="w-full px-5 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white resize-none text-base"
                placeholder="Forneça detalhes sobre tipo de veículo necessário, horários de coleta/entrega, ou cuidados especiais com a mercadoria..."
              />
            </div>
          </CardContent>
        </Card>

        {/* Action Bottom */}
        <div className="pt-4 pb-12 flex justify-end">
          <Button type="submit" size="lg" className="h-14 px-10 text-lg rounded-2xl shadow-xl shadow-primary/30" disabled={isPending}>
            {isPending ? <Loader2 className="w-6 h-6 mr-2 animate-spin" /> : <Save className="w-6 h-6 mr-2" />}
            Publicar Carga no Marketplace
          </Button>
        </div>
      </form>
    </div>
  );
}
