import { AlertTriangle, AlertCircle, Info, ChevronDown, ChevronUp, Clock, Car, Building2, FileText, Shield } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { RouteAlert } from "@/lib/route-alerts";

const TYPE_ICONS: Record<RouteAlert["type"], React.ElementType> = {
  restricao_horario: Clock,
  rodizio: Car,
  balanca: Building2,
  licenca: FileText,
  pedaggio_info: Car,
  atencao: AlertCircle,
};

const SEVERITY_STYLES = {
  danger: {
    border: "border-red-200",
    header: "bg-red-50 text-red-800",
    icon: "text-red-500",
    badge: "bg-red-100 text-red-700 border-red-200",
    dot: "bg-red-500",
  },
  warning: {
    border: "border-amber-200",
    header: "bg-amber-50 text-amber-800",
    icon: "text-amber-500",
    badge: "bg-amber-100 text-amber-700 border-amber-200",
    dot: "bg-amber-500",
  },
  info: {
    border: "border-blue-200",
    header: "bg-blue-50 text-blue-800",
    icon: "text-blue-500",
    badge: "bg-blue-100 text-blue-700 border-blue-200",
    dot: "bg-blue-400",
  },
};

const TYPE_LABELS: Record<RouteAlert["type"], string> = {
  restricao_horario: "Restrição Horária",
  rodizio: "Rodízio",
  balanca: "Pesagem",
  licenca: "Licença / Doc.",
  pedaggio_info: "Pedágio",
  atencao: "Atenção",
};

function AlertCard({ alert }: { alert: RouteAlert }) {
  const [expanded, setExpanded] = useState(false);
  const styles = SEVERITY_STYLES[alert.severity];
  const Icon = TYPE_ICONS[alert.type];

  return (
    <div className={cn("rounded-2xl border overflow-hidden", styles.border)}>
      <button
        onClick={() => setExpanded(v => !v)}
        className={cn("w-full flex items-start gap-3 p-4 text-left transition hover:brightness-95", styles.header)}>
        <div className={cn("w-6 h-6 rounded-lg flex items-center justify-center shrink-0 bg-white/60")}>
          <Icon className={cn("w-3.5 h-3.5", styles.icon)} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wide", styles.badge)}>
              {TYPE_LABELS[alert.type]}
            </span>
            {alert.city ? (
              <span className="text-[10px] font-semibold opacity-70">{alert.city} · {alert.uf}</span>
            ) : (
              <span className="text-[10px] font-semibold opacity-70">{alert.uf}</span>
            )}
          </div>
          <p className="text-xs font-bold leading-snug">{alert.title}</p>
          {!expanded && (
            <p className="text-[11px] opacity-70 mt-0.5 line-clamp-1">{alert.description}</p>
          )}
        </div>
        {alert.details?.length ? (
          expanded ? <ChevronUp className="w-4 h-4 shrink-0 mt-0.5 opacity-60" /> : <ChevronDown className="w-4 h-4 shrink-0 mt-0.5 opacity-60" />
        ) : null}
      </button>

      {expanded && (
        <div className="bg-white/80 px-4 pb-4 pt-2 border-t border-current/10">
          <p className="text-xs text-muted-foreground mb-3">{alert.description}</p>
          {alert.details && (
            <ul className="space-y-1.5">
              {alert.details.map((d, i) => (
                <li key={i} className="text-xs font-medium text-foreground/80 flex items-start gap-2">
                  <span className="shrink-0">{d}</span>
                </li>
              ))}
            </ul>
          )}
          {alert.source && (
            <p className="text-[10px] text-muted-foreground mt-3 pt-2 border-t border-border/40">
              Fonte: {alert.source}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

interface RouteAlertsPanelProps {
  alerts: RouteAlert[];
}

export default function RouteAlertsPanel({ alerts }: RouteAlertsPanelProps) {
  const dangers = alerts.filter(a => a.severity === "danger");
  const warnings = alerts.filter(a => a.severity === "warning");
  const infos = alerts.filter(a => a.severity === "info");

  const ordered = [...dangers, ...warnings, ...infos];

  if (ordered.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1">
          {dangers.length > 0 && <span className="w-2 h-2 rounded-full bg-red-500" />}
          {warnings.length > 0 && <span className="w-2 h-2 rounded-full bg-amber-500" />}
          {infos.length > 0 && <span className="w-2 h-2 rounded-full bg-blue-400" />}
        </div>
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
          {ordered.length} alerta{ordered.length > 1 ? "s" : ""} na rota
        </p>
        {dangers.length > 0 && (
          <span className="ml-auto text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> {dangers.length} crítico{dangers.length > 1 ? "s" : ""}
          </span>
        )}
      </div>
      <div className="space-y-2">
        {ordered.map(a => <AlertCard key={a.id} alert={a} />)}
      </div>
    </div>
  );
}
