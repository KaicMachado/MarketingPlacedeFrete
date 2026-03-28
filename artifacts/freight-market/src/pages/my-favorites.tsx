import { useState, useEffect } from "react";
import { getAuthOptions, formatCurrency, formatWeight } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Heart, PackageOpen, Loader2, ArrowRight, Scale, DollarSign, Trash2, Zap } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { cn } from "@/lib/utils";

interface FavoritedCargo {
  id: string;
  title: string;
  origin: string;
  destination: string;
  value: number;
  weight: number;
  status: string;
  vehicleType?: string;
  isUrgent?: number;
  createdAt: string;
  favoritedAt: string;
}

const VEHICLE_LABELS: Record<string, string> = {
  truck: "Truck (3 eixos)", van: "Van / Utilitário", semi: "Carreta",
  refrigerated: "Refrigerado", flatbed: "Prancha", tanker: "Tanque", any: "Qualquer",
};

export default function MyFavorites() {
  const { token } = useAuth();
  const { toast } = useToast();
  const [cargos, setCargos] = useState<FavoritedCargo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [removing, setRemoving] = useState<string | null>(null);

  const load = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/favorites", { headers: getAuthOptions(token).headers });
      if (res.ok) setCargos(await res.json());
    } catch {}
    finally { setIsLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const removeFavorite = async (cargoId: string) => {
    setRemoving(cargoId);
    try {
      const res = await fetch(`/api/favorites/${cargoId}`, {
        method: "DELETE",
        headers: getAuthOptions(token).headers,
      });
      if (res.ok) {
        toast({ title: "Removido dos favoritos" });
        setCargos(prev => prev.filter(c => c.id !== cargoId));
      }
    } catch {
      toast({ title: "Erro", description: "Não foi possível remover.", variant: "destructive" });
    } finally { setRemoving(null); }
  };

  if (isLoading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <Loader2 className="w-12 h-12 animate-spin text-primary" />
      <p className="text-muted-foreground font-medium">Carregando seus favoritos...</p>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-display font-bold text-foreground flex items-center gap-3">
            <Heart className="w-9 h-9 text-red-500 fill-red-500" />
            Fretes Favoritos
          </h1>
          <p className="text-muted-foreground mt-2 text-lg">Cargas que você salvou para acompanhar.</p>
        </div>
        {cargos.length > 0 && (
          <div className="flex items-center text-sm text-slate-500 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl">
            <span className="font-bold text-foreground mr-1">{cargos.length}</span>
            {cargos.length === 1 ? "favorito" : "favoritos"}
          </div>
        )}
      </div>

      {cargos.length === 0 ? (
        <Card className="py-24 bg-slate-50/50 border-dashed rounded-3xl">
          <div className="text-center">
            <div className="w-24 h-24 bg-red-50 border border-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <Heart className="w-12 h-12 text-red-300" />
            </div>
            <h3 className="text-2xl font-display font-bold text-foreground">Nenhum favorito ainda</h3>
            <p className="text-muted-foreground mt-2 mb-8 text-lg max-w-md mx-auto">Clique no coração de qualquer carga para salvar aqui.</p>
            <Link href="/cargos">
              <Button size="lg" className="rounded-xl shadow-lg shadow-primary/20">
                Buscar Cargas
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {cargos.map((cargo) => (
            <Card key={cargo.id} className={cn(
              "group overflow-hidden flex flex-col rounded-3xl border-border/60 hover:shadow-xl hover:-translate-y-1 transition-all duration-300",
              cargo.isUrgent && "ring-2 ring-amber-400/50"
            )}>
              <div className="p-5 border-b border-border/40 bg-slate-50/50 flex-1">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-2 flex-wrap">
                    {cargo.status === "open" && <Badge className="bg-blue-100 text-blue-700 border-none text-xs">Disponível</Badge>}
                    {cargo.status === "assigned" && <Badge variant="success" className="border-none text-xs">Alocada</Badge>}
                    {cargo.status === "delivered" && <Badge variant="outline" className="bg-slate-100 border-none text-xs">Entregue</Badge>}
                    {cargo.isUrgent ? <Badge className="bg-amber-100 text-amber-700 border-none text-xs flex items-center gap-1"><Zap className="w-2.5 h-2.5" />Urgente</Badge> : null}
                  </div>
                  <span className="text-xs text-slate-400 font-medium bg-white px-2 py-1 rounded-md border border-slate-200">
                    {format(new Date(cargo.createdAt), "dd MMM", { locale: ptBR })}
                  </span>
                </div>

                <h3 className="font-display font-bold text-lg mb-4 line-clamp-2 text-foreground">{cargo.title}</h3>

                {cargo.vehicleType && (
                  <p className="text-xs text-slate-500 font-medium mb-3">{VEHICLE_LABELS[cargo.vehicleType] ?? cargo.vehicleType}</p>
                )}

                <div className="bg-white rounded-xl p-3 border border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="flex flex-col items-center">
                      <div className="w-2.5 h-2.5 rounded-full bg-slate-300 ring-2 ring-slate-100" />
                      <div className="w-0.5 h-6 bg-slate-200 my-0.5" />
                      <div className="w-2.5 h-2.5 rounded-full bg-primary ring-2 ring-primary/20" />
                    </div>
                    <div className="flex-1 space-y-3">
                      <div>
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Origem</p>
                        <p className="text-xs text-foreground font-bold truncate">{cargo.origin}</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Destino</p>
                        <p className="text-xs text-foreground font-bold truncate">{cargo.destination}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-5 bg-white border-t border-slate-100">
                <div className="flex justify-between items-center mb-4">
                  <div className="flex items-center gap-1.5 text-slate-600">
                    <Scale className="w-4 h-4 text-primary" />
                    <span className="text-sm font-bold">{formatWeight(cargo.weight)}</span>
                  </div>
                  <div className="flex items-center gap-1 text-emerald-600">
                    <DollarSign className="w-4 h-4" />
                    <span className="text-lg font-display font-bold">{formatCurrency(cargo.value).replace('R$', '')}</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 rounded-xl border-red-100 text-red-500 hover:bg-red-50 hover:border-red-300 hover:text-red-600"
                    onClick={() => removeFavorite(cargo.id)}
                    disabled={removing === cargo.id}
                  >
                    {removing === cargo.id
                      ? <Loader2 className="w-4 h-4 animate-spin" />
                      : <><Trash2 className="w-4 h-4 mr-1" /> Remover</>
                    }
                  </Button>
                  <Link href="/cargos" className="flex-1">
                    <Button size="sm" className="w-full rounded-xl">
                      <ArrowRight className="w-4 h-4 mr-1" /> Ver Mercado
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
