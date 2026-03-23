import { useEffect, useState } from "react";
import { getAuthOptions } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, ShieldCheck, Star, Truck, FileCheck, CheckCircle2, XCircle, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface TrustScoreData {
  userId: string;
  score: number;
  tier: string;
  tierColor: string;
  tierEmoji: string;
  breakdown: {
    ratings:  { points: number; max: number; avgRating: number; ratingCount: number };
    freights: { points: number; max: number; completedFreights: number };
    docs:     { points: number; max: number; earned: number; maxRaw: number; fields: { label: string; ok: boolean }[] };
  };
}

const GRADIENT_MAP: Record<string, string> = {
  violet: "from-violet-600 to-violet-500",
  green:  "from-emerald-600 to-emerald-500",
  blue:   "from-blue-600 to-blue-500",
  yellow: "from-amber-500 to-amber-400",
  orange: "from-orange-500 to-orange-400",
  gray:   "from-slate-500 to-slate-400",
};

const BG_LIGHT_MAP: Record<string, string> = {
  violet: "bg-violet-50 border-violet-100",
  green:  "bg-emerald-50 border-emerald-100",
  blue:   "bg-blue-50 border-blue-100",
  yellow: "bg-amber-50 border-amber-100",
  orange: "bg-orange-50 border-orange-100",
  gray:   "bg-slate-50 border-slate-100",
};

const TEXT_MAP: Record<string, string> = {
  violet: "text-violet-700",
  green:  "text-emerald-700",
  blue:   "text-blue-700",
  yellow: "text-amber-700",
  orange: "text-orange-700",
  gray:   "text-slate-600",
};

// Animated circular progress
function ScoreRing({ score, color }: { score: number; color: string }) {
  const r = 54;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference - (score / 100) * circumference;
  const gradId = `grad-${color}`;

  const strokeMap: Record<string, string> = {
    violet: "#7c3aed", green: "#059669", blue: "#2563eb",
    yellow: "#d97706", orange: "#ea580c", gray: "#64748b",
  };

  return (
    <div className="relative w-40 h-40 flex items-center justify-center mx-auto">
      <svg className="absolute inset-0 -rotate-90" width={160} height={160} viewBox="0 0 120 120">
        <circle cx={60} cy={60} r={r} fill="none" stroke="#e2e8f0" strokeWidth={10} />
        <circle
          cx={60} cy={60} r={r} fill="none"
          stroke={strokeMap[color] ?? "#64748b"}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 1s ease" }}
        />
      </svg>
      <div className="text-center z-10">
        <p className="text-4xl font-display font-black text-foreground leading-none">{score}</p>
        <p className="text-xs font-bold text-slate-400 mt-1">/ 100</p>
      </div>
    </div>
  );
}

function ProgressBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = Math.round((value / max) * 100);
  const bgMap: Record<string, string> = {
    violet: "bg-violet-500", green: "bg-emerald-500", blue: "bg-blue-500",
    yellow: "bg-amber-500",  orange: "bg-orange-500", gray: "bg-slate-400",
  };
  return (
    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
      <div
        className={cn("h-full rounded-full transition-all duration-700", bgMap[color] ?? "bg-slate-400")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

const TIER_TIPS: Record<string, string> = {
  "Novo":          "Complete seu perfil e realize os primeiros fretes para subir de nível.",
  "Iniciante":     "Bom começo! Receba avaliações positivas para avançar.",
  "Em progresso":  "Você está crescendo. Mais fretes e avaliações vão te levar ao próximo nível.",
  "Confiável":     "Ótimo! Você é um usuário de confiança na plataforma.",
  "Verificado":    "Excelente! Seu perfil inspira confiança a todos na plataforma.",
  "Elite":         "Parabéns! Você está no nível mais alto de confiança da plataforma.",
};

export default function TrustScore() {
  const { token, user } = useAuth();
  const [data, setData] = useState<TrustScoreData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!token || !user) return;
    fetch(`/api/ratings/user/${user.id}/trust-score`, { headers: getAuthOptions(token).headers })
      .then(r => r.ok ? r.json() : null)
      .then(d => { setData(d); setIsLoading(false); })
      .catch(() => setIsLoading(false));
  }, [token, user]);

  if (isLoading) return (
    <div className="h-[60vh] flex items-center justify-center">
      <Loader2 className="w-12 h-12 animate-spin text-primary" />
    </div>
  );

  if (!data) return (
    <div className="flex items-center justify-center h-40">
      <p className="text-slate-400">Não foi possível carregar o Score de Confiança.</p>
    </div>
  );

  const color = data.tierColor;
  const gradCls   = GRADIENT_MAP[color] ?? GRADIENT_MAP.gray;
  const bgCls     = BG_LIGHT_MAP[color] ?? BG_LIGHT_MAP.gray;
  const textCls   = TEXT_MAP[color] ?? TEXT_MAP.gray;
  const tip       = TIER_TIPS[data.tier] ?? "";

  const { ratings, freights, docs } = data.breakdown;

  return (
    <div className="space-y-6 max-w-2xl mx-auto">

      {/* Hero card */}
      <Card className="rounded-3xl overflow-hidden border-0 shadow-xl">
        <div className={cn("bg-gradient-to-br px-6 py-8 text-white", gradCls)}>
          <div className="flex items-center gap-2 mb-6">
            <ShieldCheck className="w-6 h-6" />
            <h1 className="text-2xl font-display font-bold">Score de Confiança</h1>
          </div>

          <ScoreRing score={data.score} color={color} />

          <div className="text-center mt-5">
            <span className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-sm px-4 py-2 rounded-full font-bold text-lg">
              {data.tierEmoji} {data.tier}
            </span>
            <p className="text-white/80 text-sm mt-3 max-w-xs mx-auto">{tip}</p>
          </div>
        </div>

        {/* Tier scale */}
        <div className="bg-white px-6 py-4">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Níveis de Confiança</p>
          <div className="flex items-center gap-1">
            {[
              { label: "Novo",       color: "bg-slate-300" },
              { label: "Iniciante",  color: "bg-orange-400" },
              { label: "Progresso",  color: "bg-amber-400" },
              { label: "Confiável",  color: "bg-blue-500" },
              { label: "Verificado", color: "bg-emerald-500" },
              { label: "Elite",      color: "bg-violet-600" },
            ].map((t, i) => (
              <div key={i} className="flex-1 text-center">
                <div className={cn("h-2 rounded-full mb-1", t.color,
                  data.tier === t.label || (t.label === "Progresso" && data.tier === "Em progresso")
                    ? "ring-2 ring-offset-1 ring-foreground/30"
                    : "opacity-50"
                )} />
                <p className="text-[9px] text-slate-400 font-medium leading-tight hidden sm:block">{t.label}</p>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Breakdown cards */}
      <div className="grid gap-4">

        {/* Avaliações */}
        <Card className={cn("rounded-3xl border shadow-sm", bgCls)}>
          <CardContent className="p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-white shadow-sm flex items-center justify-center">
                <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
              </div>
              <div className="flex-1">
                <p className="font-bold text-foreground">Avaliações</p>
                <p className="text-xs text-slate-500">{ratings.ratingCount} avaliação{ratings.ratingCount !== 1 ? "ões" : ""} · média {ratings.avgRating > 0 ? ratings.avgRating.toFixed(1) : "—"}</p>
              </div>
              <div className="text-right">
                <p className={cn("text-2xl font-display font-black", textCls)}>{ratings.points}</p>
                <p className="text-xs text-slate-400">de {ratings.max} pts</p>
              </div>
            </div>
            <ProgressBar value={ratings.points} max={ratings.max} color={color} />
            <p className="text-xs text-slate-400 mt-2">
              Fórmula: (média ÷ 5) × 40. Receba mais avaliações para maximizar seus pontos.
            </p>
          </CardContent>
        </Card>

        {/* Fretes concluídos */}
        <Card className={cn("rounded-3xl border shadow-sm", bgCls)}>
          <CardContent className="p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-white shadow-sm flex items-center justify-center">
                <Truck className="w-5 h-5 text-blue-500" />
              </div>
              <div className="flex-1">
                <p className="font-bold text-foreground">Fretes Concluídos</p>
                <p className="text-xs text-slate-500">{freights.completedFreights} frete{freights.completedFreights !== 1 ? "s" : ""} entregue{freights.completedFreights !== 1 ? "s" : ""} · máximo em 20</p>
              </div>
              <div className="text-right">
                <p className={cn("text-2xl font-display font-black", textCls)}>{freights.points}</p>
                <p className="text-xs text-slate-400">de {freights.max} pts</p>
              </div>
            </div>
            <ProgressBar value={freights.points} max={freights.max} color={color} />
            <p className="text-xs text-slate-400 mt-2">
              2 pontos por frete concluído. Máximo de 40 pontos ao atingir 20 fretes.
            </p>
          </CardContent>
        </Card>

        {/* Documentação */}
        <Card className={cn("rounded-3xl border shadow-sm", bgCls)}>
          <CardContent className="p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-white shadow-sm flex items-center justify-center">
                <FileCheck className="w-5 h-5 text-emerald-500" />
              </div>
              <div className="flex-1">
                <p className="font-bold text-foreground">Perfil & Documentação</p>
                <p className="text-xs text-slate-500">{docs.fields.filter(f => f.ok).length} de {docs.fields.length} campos preenchidos</p>
              </div>
              <div className="text-right">
                <p className={cn("text-2xl font-display font-black", textCls)}>{docs.points}</p>
                <p className="text-xs text-slate-400">de {docs.max} pts</p>
              </div>
            </div>
            <ProgressBar value={docs.points} max={docs.max} color={color} />

            <div className="mt-4 space-y-2">
              {docs.fields.map((f, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {f.ok
                      ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      : <XCircle className="w-4 h-4 text-slate-300 shrink-0" />
                    }
                    <span className={cn("text-sm", f.ok ? "text-foreground font-medium" : "text-slate-400")}>{f.label}</span>
                  </div>
                  {!f.ok && (
                    <a href="/profile" className="text-xs text-primary font-bold flex items-center gap-0.5 hover:underline">
                      Preencher <ChevronRight className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* How it works */}
      <Card className="rounded-3xl border border-slate-100 bg-slate-50 shadow-sm">
        <CardContent className="p-5">
          <p className="font-bold text-foreground mb-3 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" />
            Como o Score é calculado
          </p>
          <div className="space-y-2 text-sm text-slate-600">
            <div className="flex justify-between items-center py-1 border-b border-slate-100">
              <span>⭐ Média de avaliações</span>
              <span className="font-bold text-foreground">até 40 pts</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-slate-100">
              <span>🚛 Fretes concluídos (×2 cada, max 20)</span>
              <span className="font-bold text-foreground">até 40 pts</span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span>📋 Perfil e documentação completos</span>
              <span className="font-bold text-foreground">até 20 pts</span>
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-3 leading-relaxed">
            O Score de Confiança ajuda outros usuários a identificarem parceiros confiáveis.
            Quanto maior o score, mais destaque seu perfil recebe na plataforma.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
