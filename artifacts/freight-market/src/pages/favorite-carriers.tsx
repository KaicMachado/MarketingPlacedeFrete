import { useEffect, useState, useCallback } from "react";
import { getAuthOptions } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Heart, Star, Phone, MapPin, Truck, PackageCheck, Building2, StarHalf, Bell, Zap, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

interface Carrier {
  transportadoraId: string;
  name: string;
  company: string | null;
  city: string | null;
  state: string | null;
  phone: string | null;
  avatarUrl: string | null;
  isFavorited: boolean;
  completedFreights: number;
  lastCargoTitle: string | null;
  myRating: number | null;
  myRatingCount: number;
}

function StarRating({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          onMouseEnter={() => setHovered(n)}
          onMouseLeave={() => setHovered(0)}
          onClick={() => onChange(n)}
          className="p-0.5 rounded transition-transform hover:scale-110"
        >
          <Star
            className={cn(
              "w-5 h-5 transition-colors",
              n <= (hovered || value) ? "text-amber-400 fill-amber-400" : "text-slate-200 fill-slate-100"
            )}
          />
        </button>
      ))}
    </div>
  );
}

function RateModal({
  carrier, onClose, onDone,
}: {
  carrier: Carrier;
  onClose: () => void;
  onDone: () => void;
}) {
  const { token, user } = useAuth();
  const { toast } = useToast();
  const [score, setScore] = useState(carrier.myRating ?? 0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cargos, setCargos] = useState<{ id: string; title: string }[]>([]);
  const [selectedCargo, setSelectedCargo] = useState("");

  useEffect(() => {
    if (!token || !user) return;
    fetch(`/api/cargos/my`, { headers: getAuthOptions(token).headers })
      .then(r => r.ok ? r.json() : [])
      .then((list: any[]) => {
        const delivered = list.filter(c => c.status === "delivered");
        setCargos(delivered);
        if (delivered.length > 0) setSelectedCargo(delivered[0].id);
      })
      .catch(() => {});
  }, [token, user]);

  const submit = async () => {
    if (score < 1) { toast({ title: "Selecione uma nota", variant: "destructive" }); return; }
    if (!selectedCargo) { toast({ title: "Selecione um frete para avaliar", variant: "destructive" }); return; }
    setSubmitting(true);
    try {
      const res = await fetch("/api/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthOptions(token).headers },
        body: JSON.stringify({ cargoId: selectedCargo, toUserId: carrier.transportadoraId, score, comment }),
      });
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        throw new Error(e.message ?? "Erro ao avaliar");
      }
      toast({ title: "Avaliação enviada!", description: `${carrier.company ?? carrier.name} recebeu sua nota.` });
      onDone();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-md rounded-3xl shadow-2xl">
        <CardContent className="p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center text-2xl">⭐</div>
            <div>
              <p className="font-bold text-lg text-foreground">Avaliar Transportadora</p>
              <p className="text-sm text-slate-500">{carrier.company ?? carrier.name}</p>
            </div>
          </div>

          {cargos.length > 0 && (
            <div>
              <label className="block text-sm font-bold text-foreground mb-2">Selecionar Frete</label>
              <select
                value={selectedCargo}
                onChange={e => setSelectedCargo(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-input bg-slate-50 text-sm font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                {cargos.map(c => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-foreground mb-3">Sua Nota</label>
            <StarRating value={score} onChange={setScore} />
          </div>

          <div>
            <label className="block text-sm font-bold text-foreground mb-2">Comentário (Opcional)</label>
            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              rows={3}
              className="w-full px-4 py-3 rounded-xl border border-input bg-slate-50 text-sm resize-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              placeholder="Como foi a experiência com esta transportadora?"
            />
          </div>

          <div className="flex gap-3">
            <Button variant="outline" className="flex-1 rounded-xl" onClick={onClose}>Cancelar</Button>
            <Button className="flex-1 rounded-xl" onClick={submit} disabled={submitting}>
              {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Enviar Avaliação
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function FavoriteCarriers() {
  const { token } = useAuth();
  const { toast } = useToast();
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [tab, setTab] = useState<"all" | "fav">("all");
  const [ratingTarget, setRatingTarget] = useState<Carrier | null>(null);

  const fetchCarriers = useCallback(() => {
    if (!token) return;
    const url = tab === "fav" ? "/api/favorite-carriers/favorited" : "/api/favorite-carriers";
    fetch(url, { headers: getAuthOptions(token).headers })
      .then(r => r.ok ? r.json() : [])
      .then(d => { setCarriers(d); setIsLoading(false); })
      .catch(() => setIsLoading(false));
  }, [token, tab]);

  useEffect(() => { setIsLoading(true); fetchCarriers(); }, [fetchCarriers]);

  const toggleFavorite = async (carrier: Carrier) => {
    try {
      const res = await fetch(`/api/favorite-carriers/${carrier.transportadoraId}/toggle`, {
        method: "POST",
        headers: getAuthOptions(token).headers,
      });
      if (!res.ok) throw new Error();
      const { favorited } = await res.json();
      setCarriers(prev => prev.map(c =>
        c.transportadoraId === carrier.transportadoraId ? { ...c, isFavorited: favorited } : c
      ));
      toast({
        title: favorited ? "✅ Adicionada aos favoritos!" : "Removido dos favoritos",
        description: favorited
          ? `${carrier.company ?? carrier.name} será notificada automaticamente quando você publicar novas cargas.`
          : carrier.company ?? carrier.name,
      });
    } catch {
      toast({ title: "Erro ao atualizar favorito", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-3xl sm:text-4xl font-display font-bold text-foreground">Transportadores Favoritos</h1>
        <p className="text-muted-foreground mt-1">Parceiras que já concluíram fretes com você — favorite para notificá-las automaticamente.</p>
      </div>

      {/* Banner de vantagem */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 p-5 text-white shadow-lg shadow-blue-200">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-base mb-1">Como funciona a Vantagem das Favoritas</p>
            <p className="text-sm text-blue-100 leading-relaxed">
              Ao favoritar uma transportadora com o ❤️, ela recebe uma <strong className="text-white">notificação automática em primeira mão</strong> toda vez que você publicar uma nova carga — antes de qualquer pesquisa no marketplace. Isso dá a ela a oportunidade de fechar o acordo antes das concorrentes.
            </p>
            <div className="flex flex-wrap gap-3 mt-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-100">
                <Zap className="w-3.5 h-3.5 text-yellow-300" />
                Notificação imediata ao publicar carga
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-100">
                <Shield className="w-3.5 h-3.5 text-green-300" />
                Apenas transportadoras com fretes concluídos
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-slate-100 p-1 rounded-2xl w-fit">
        {[
          { key: "all", label: "Todos os Parceiros" },
          { key: "fav", label: "❤️ Favoritos" },
        ].map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as any)}
            className={cn(
              "px-5 py-2 rounded-xl text-sm font-bold transition-all",
              tab === t.key
                ? "bg-white shadow-sm text-foreground"
                : "text-slate-500 hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* List */}
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-10 h-10 animate-spin text-primary" />
        </div>
      ) : carriers.length === 0 ? (
        <Card className="rounded-3xl border-border/60 shadow-sm">
          <CardContent className="p-12 text-center">
            <Truck className="w-14 h-14 mx-auto text-slate-200 mb-4" />
            <p className="font-bold text-lg text-foreground mb-1">
              {tab === "fav" ? "Nenhum favorito ainda" : "Nenhum frete concluído ainda"}
            </p>
            <p className="text-slate-400 text-sm max-w-xs mx-auto">
              {tab === "fav"
                ? "Favorite transportadoras após fechar um frete para acessá-las rapidamente."
                : "Após concluir um frete, as transportadoras parceiras aparecerão aqui."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {carriers.map(carrier => (
            <Card key={carrier.transportadoraId} className="rounded-3xl border-border/60 shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-start gap-4">
                  {/* Avatar */}
                  <div className="shrink-0">
                    {carrier.avatarUrl ? (
                      <img src={carrier.avatarUrl} alt={carrier.name} className="w-14 h-14 rounded-2xl object-cover border border-border" />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white text-2xl font-black shadow-md">
                        {(carrier.company ?? carrier.name).charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <p className="font-bold text-foreground text-base leading-tight">{carrier.name}</p>
                        {carrier.company && (
                          <div className="flex items-center gap-1 mt-0.5">
                            <Building2 className="w-3.5 h-3.5 text-slate-400" />
                            <p className="text-sm text-slate-500 font-medium">{carrier.company}</p>
                          </div>
                        )}
                      </div>

                      {/* Favorite button + badge */}
                      <div className="flex items-center gap-2 shrink-0">
                        {carrier.isFavorited && (
                          <span className="flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                            <Bell className="w-2.5 h-2.5" />
                            Notificação ativa
                          </span>
                        )}
                        <button
                          onClick={() => toggleFavorite(carrier)}
                          title={carrier.isFavorited ? "Remover dos favoritos" : "Favoritar — ela será notificada nas próximas cargas"}
                          className={cn(
                            "w-9 h-9 rounded-xl border-2 flex items-center justify-center transition-all",
                            carrier.isFavorited
                              ? "border-red-300 bg-red-50 text-red-500 hover:bg-red-100"
                              : "border-slate-200 bg-white text-slate-300 hover:border-red-200 hover:text-red-400"
                          )}
                        >
                          <Heart className={cn("w-4 h-4", carrier.isFavorited ? "fill-red-500" : "")} />
                        </button>
                      </div>
                    </div>

                    {/* Meta info */}
                    <div className="flex flex-wrap gap-3 mt-2">
                      {(carrier.city || carrier.state) && (
                        <span className="flex items-center gap-1 text-xs text-slate-500">
                          <MapPin className="w-3 h-3" />
                          {[carrier.city, carrier.state].filter(Boolean).join(" - ")}
                        </span>
                      )}
                      {carrier.phone && (
                        <a href={`tel:${carrier.phone}`} className="flex items-center gap-1 text-xs text-slate-500 hover:text-primary">
                          <Phone className="w-3 h-3" />
                          {carrier.phone}
                        </a>
                      )}
                      <span className="flex items-center gap-1 text-xs text-emerald-600 font-bold">
                        <PackageCheck className="w-3.5 h-3.5" />
                        {carrier.completedFreights} frete{carrier.completedFreights !== 1 ? "s" : ""} concluído{carrier.completedFreights !== 1 ? "s" : ""} com você
                      </span>
                    </div>

                    {carrier.lastCargoTitle && (
                      <p className="text-xs text-slate-400 mt-1 italic truncate">Último: {carrier.lastCargoTitle}</p>
                    )}

                    {/* Rating + action */}
                    <div className="flex items-center justify-between mt-3 flex-wrap gap-2">
                      <div className="flex items-center gap-1.5">
                        {carrier.myRatingCount > 0 ? (
                          <>
                            <span className="text-xs font-bold text-amber-600">Sua avaliação:</span>
                            <div className="flex gap-0.5">
                              {[1,2,3,4,5].map(n => (
                                <Star key={n} className={cn("w-3.5 h-3.5", n <= Math.round(carrier.myRating ?? 0) ? "text-amber-400 fill-amber-400" : "text-slate-200 fill-slate-100")} />
                              ))}
                            </div>
                            <span className="text-xs text-slate-400">({carrier.myRating})</span>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Ainda não avaliado</span>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-xl text-xs h-8 border-amber-200 text-amber-700 hover:bg-amber-50 hover:border-amber-300"
                        onClick={() => setRatingTarget(carrier)}
                      >
                        <StarHalf className="w-3.5 h-3.5 mr-1" />
                        {carrier.myRatingCount > 0 ? "Avaliar novamente" : "Avaliar"}
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Rating Modal */}
      {ratingTarget && (
        <RateModal
          carrier={ratingTarget}
          onClose={() => setRatingTarget(null)}
          onDone={() => { setRatingTarget(null); fetchCarriers(); }}
        />
      )}
    </div>
  );
}
