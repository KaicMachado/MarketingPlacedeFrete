import { useEffect, useState } from "react";
import { cn, getAuthOptions } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { ShieldCheck } from "lucide-react";

interface TrustScore {
  score: number;
  tier: string;
  tierColor: string;
  tierEmoji: string;
}

const COLOR_MAP: Record<string, string> = {
  violet: "bg-violet-100 text-violet-700 border-violet-200",
  green:  "bg-emerald-100 text-emerald-700 border-emerald-200",
  blue:   "bg-blue-100 text-blue-700 border-blue-200",
  yellow: "bg-amber-100 text-amber-700 border-amber-200",
  orange: "bg-orange-100 text-orange-700 border-orange-200",
  gray:   "bg-slate-100 text-slate-500 border-slate-200",
};

const RING_MAP: Record<string, string> = {
  violet: "text-violet-600",
  green:  "text-emerald-600",
  blue:   "text-blue-600",
  yellow: "text-amber-500",
  orange: "text-orange-500",
  gray:   "text-slate-400",
};

interface Props {
  userId: string;
  size?: "sm" | "md";
}

export function TrustScoreBadge({ userId, size = "sm" }: Props) {
  const { token } = useAuth();
  const [data, setData] = useState<TrustScore | null>(null);

  useEffect(() => {
    if (!userId || !token) return;
    fetch(`/api/ratings/user/${userId}/trust-score`, { headers: getAuthOptions(token).headers })
      .then(r => r.ok ? r.json() : null)
      .then(d => d && setData(d))
      .catch(() => {});
  }, [userId, token]);

  if (!data) return null;

  const colorCls = COLOR_MAP[data.tierColor] ?? COLOR_MAP.gray;
  const iconCls  = RING_MAP[data.tierColor] ?? RING_MAP.gray;

  if (size === "sm") {
    return (
      <span className={cn(
        "inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full border",
        colorCls
      )}>
        <ShieldCheck className={cn("w-3 h-3", iconCls)} />
        {data.score}
      </span>
    );
  }

  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border",
      colorCls
    )}>
      <ShieldCheck className={cn("w-3.5 h-3.5", iconCls)} />
      Score {data.score} · {data.tier}
    </span>
  );
}
