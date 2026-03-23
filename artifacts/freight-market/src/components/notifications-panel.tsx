import { useState, useEffect, useRef } from "react";
import { Bell, BellRing, Check, CheckCheck, Trash2, X, Loader2 } from "lucide-react";
import { cn, getAuthOptions } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface StoredNotification {
  id: string;
  message: string;
  read: boolean;
  type?: string;
  link?: string;
  createdAt: string;
}

const TYPE_COLORS: Record<string, string> = {
  proposal: "bg-blue-100 text-blue-600",
  assignment: "bg-purple-100 text-purple-600",
  interest: "bg-amber-100 text-amber-600",
  cargo: "bg-emerald-100 text-emerald-600",
  default: "bg-slate-100 text-slate-600",
};

export function NotificationsPanel({ unreadCount, onCountChange }: { unreadCount: number; onCountChange: () => void }) {
  const { token } = useAuth();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<StoredNotification[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const loadNotifs = async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await fetch("/api/notifications", { headers: getAuthOptions(token).headers });
      if (res.ok) setNotifications(await res.json());
    } catch {}
    finally { setIsLoading(false); }
  };

  const toggleOpen = () => {
    setOpen(o => !o);
    if (!open) loadNotifs();
  };

  const markAsRead = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: "PATCH",
        headers: getAuthOptions(token).headers,
      });
      if (res.ok) {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
        onCountChange();
      }
    } catch {}
  };

  const markAllRead = async () => {
    if (!token) return;
    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "PATCH",
        headers: getAuthOptions(token).headers,
      });
      if (res.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
        onCountChange();
      }
    } catch {}
  };

  const deleteNotif = async (id: string) => {
    if (!token) return;
    try {
      await fetch(`/api/notifications/${id}`, {
        method: "DELETE",
        headers: getAuthOptions(token).headers,
      });
      setNotifications(prev => prev.filter(n => n.id !== id));
      onCountChange();
    } catch {}
  };

  const unread = notifications.filter(n => !n.read).length;

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={toggleOpen}
        className={cn(
          "relative w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200",
          open
            ? "bg-primary text-primary-foreground shadow-lg shadow-primary/30"
            : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
        )}
      >
        {unread > 0 ? <BellRing className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-4.5 px-1 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center shadow-sm leading-none py-0.5">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -8 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl border border-slate-200 shadow-2xl z-50 overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-display font-bold text-base text-foreground">Notificações</h3>
              <div className="flex items-center gap-1">
                {unread > 0 && (
                  <button
                    onClick={markAllRead}
                    className="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors"
                    title="Marcar tudo como lido"
                  >
                    <CheckCheck className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => setOpen(false)}
                  className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="max-h-80 overflow-y-auto">
              {isLoading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                  <Bell className="w-10 h-10 text-slate-200 mb-3" />
                  <p className="text-sm font-semibold text-slate-400">Nenhuma notificação</p>
                  <p className="text-xs text-slate-300 mt-1">Você está em dia!</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-50">
                  {notifications.map(notif => (
                    <div
                      key={notif.id}
                      className={cn(
                        "flex items-start gap-3 px-4 py-3 hover:bg-slate-50 transition-colors group",
                        !notif.read && "bg-blue-50/50"
                      )}
                    >
                      <div className={cn(
                        "w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold",
                        TYPE_COLORS[notif.type ?? "default"] ?? TYPE_COLORS.default
                      )}>
                        {!notif.read ? "●" : "○"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn("text-sm leading-snug", notif.read ? "text-slate-500" : "text-foreground font-medium")}>
                          {notif.message}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {format(new Date(notif.createdAt), "dd MMM, HH:mm", { locale: ptBR })}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        {!notif.read && (
                          <button
                            onClick={() => markAsRead(notif.id)}
                            className="p-1 rounded text-primary hover:bg-primary/10 transition-colors"
                            title="Marcar como lido"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => deleteNotif(notif.id)}
                          className="p-1 rounded text-red-400 hover:bg-red-50 transition-colors"
                          title="Remover"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
