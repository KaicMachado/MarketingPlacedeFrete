import { useEffect, useState } from "react";
import { Sparkles, MapPin, ArrowRight, Scale, DollarSign, Zap, UserCircle } from "lucide-react";
import { getAuthOptions, formatCurrency, formatWeight, cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface RecommendedCargo {
  id: string;
  title: string;
  origin: string;
  destination: string;
  value: number;
  weight: number;
  vehicleType?: string;
  isUrgent?: number;
  createdAt: string;
}

interface RecommendedResponse {
  cargos: RecommendedCargo[];
  matchedBy: string | null;
  hasLocation: boolean;
}

interface Props {
  onPropose?: (cargo: RecommendedCargo) => void;
  canPropose?: boolean;
}

export function RecommendedCargos({ onPropose, canPropose }: Props) {
  const { token, user } = useAuth();
  const [data, setData] = useState<RecommendedResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    setIsLoading(true);
    fetch("/api/cargos/recommended", { headers: getAuthOptions(token).headers })
      .then(r => r.ok ? r.json() : null)
      .then(d => setData(d))
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, [token]);

  if (isLoading || !data || data.cargos.length === 0) return null;

  const isPersonalized = data.matchedBy !== null;

  return (
    <div className="mb-10">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-500/25 shrink-0">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-display font-bold text-foreground">
              {isPersonalized ? "Recomendados para você" : "Fretes em Destaque"}
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {isPersonalized
                ? <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-violet-500" /> Com base na sua região: <strong className="text-foreground">{data.matchedBy}</strong></span>
                : <span className="flex items-center gap-1">
                    <Link href="/profile" className="text-violet-600 hover:underline font-medium inline-flex items-center gap-1">
                      <UserCircle className="w-3.5 h-3.5" /> Complete seu perfil
                    </Link>
                    {" para recomendações personalizadas"}
                  </span>
              }
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold text-slate-400 bg-slate-100 px-3 py-1.5 rounded-full">
          {data.cargos.length} {data.cargos.length === 1 ? "resultado" : "resultados"}
        </span>
      </div>

      {/* Horizontal scroll cards */}
      <div className="flex gap-4 overflow-x-auto pb-3 -mx-1 px-1 snap-x snap-mandatory scrollbar-none">
        {data.cargos.map((cargo) => {
          const isUrgent = !!(cargo.isUrgent);
          return (
            <div
              key={cargo.id}
              className={cn(
                "flex-none w-72 snap-start bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col",
                isUrgent && "ring-2 ring-amber-400/50"
              )}
            >
              {/* Top accent bar */}
              <div className={cn(
                "h-1.5 w-full",
                isPersonalized ? "bg-gradient-to-r from-violet-500 to-purple-600" : "bg-gradient-to-r from-slate-300 to-slate-400"
              )} />

              <div className="p-4 flex-1 flex flex-col gap-3">
                {/* Badges */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {isPersonalized && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700">
                      <Sparkles className="w-2.5 h-2.5" /> Para você
                    </span>
                  )}
                  {isUrgent && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                      <Zap className="w-2.5 h-2.5 fill-amber-600" /> Urgente
                    </span>
                  )}
                  <span className="text-[10px] text-slate-400 ml-auto font-medium">
                    {format(new Date(cargo.createdAt), "dd MMM", { locale: ptBR })}
                  </span>
                </div>

                {/* Title */}
                <h3 className="font-display font-bold text-sm text-foreground line-clamp-2 leading-snug">{cargo.title}</h3>

                {/* Route */}
                <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="flex flex-col items-center shrink-0">
                      <div className="w-2 h-2 rounded-full bg-slate-300 ring-2 ring-white" />
                      <div className="w-px h-4 bg-slate-200 my-0.5" />
                      <div className="w-2 h-2 rounded-full bg-violet-500 ring-2 ring-white" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <p className="text-[10px] text-slate-600 font-bold truncate leading-none">{cargo.origin}</p>
                      <p className="text-[10px] text-foreground font-bold truncate leading-none">{cargo.destination}</p>
                    </div>
                  </div>
                </div>

                {/* Stats */}
                <div className="flex items-center justify-between mt-auto">
                  <div className="flex items-center gap-1 text-slate-500">
                    <Scale className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-xs font-bold">{formatWeight(cargo.weight)}</span>
                  </div>
                  <div className="flex items-center gap-1 text-emerald-600">
                    <DollarSign className="w-3.5 h-3.5" />
                    <span className="text-sm font-display font-bold">{formatCurrency(cargo.value).replace('R$', '')}</span>
                  </div>
                </div>

                {/* Action */}
                {canPropose && onPropose ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full rounded-xl border-violet-200 text-violet-700 hover:bg-violet-50 hover:border-violet-400 text-xs font-bold"
                    onClick={() => onPropose(cargo as any)}
                  >
                    Enviar Proposta
                  </Button>
                ) : (
                  <Link href="/cargos">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="w-full rounded-xl text-xs text-slate-500 hover:text-foreground"
                    >
                      Ver no mercado <ArrowRight className="w-3 h-3 ml-1" />
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
