import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/auth-context";
import {
  LayoutDashboard,
  PackageSearch,
  PackagePlus,
  FileText,
  LogOut,
  Truck,
  Menu,
  X,
  ClipboardList,
  MessageSquare,
  UserCircle,
  Megaphone,
  LayoutGrid,
  Heart,
  Wallet,
  ShieldCheck,
  Users,
  KeyRound,
  Receipt,
  Calculator,
  ArrowLeftRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, getAuthOptions } from "@/lib/utils";
import { NotificationsPanel } from "@/components/notifications-panel";

interface NotifCounts {
  pendingProposals: number;
  pendingAssignments: number;
  pendingInterests: number;
  unread: number;
}

function useNotifCounts(token: string | null) {
  const [counts, setCounts] = useState<NotifCounts>({ pendingProposals: 0, pendingAssignments: 0, pendingInterests: 0, unread: 0 });

  const fetchCounts = useCallback(() => {
    if (!token) return;
    fetch("/api/notifications/counts", { headers: getAuthOptions(token).headers })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setCounts(data); })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    fetchCounts();
    const id = setInterval(fetchCounts, 30000);
    return () => clearInterval(id);
  }, [fetchCounts]);

  return { counts, refresh: fetchCounts };
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, token } = useAuth();
  const [location] = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const { counts: notif, refresh: refreshCounts } = useNotifCounts(token);

  if (!user) return null;

  const navItems = [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, roles: ["embarcador", "transportadora", "motorista"] },
    { label: "Buscar Cargas", href: "/cargos", icon: PackageSearch, roles: ["transportadora", "motorista"] },

    // Embarcador
    { label: "Minhas Cargas", href: "/my-cargos", icon: FileText, roles: ["embarcador"] },
    { label: "Nova Carga", href: "/cargos/new", icon: PackagePlus, roles: ["embarcador"] },
    {
      label: "Transportadores Favoritos", href: "/favorite-carriers", icon: Users,
      roles: ["embarcador"], description: "Parceiros e avaliações",
    },

    // Transportadora
    {
      label: "Minhas Propostas", href: "/my-proposals", icon: MessageSquare, roles: ["transportadora"],
      description: "Chat com embarcadores",
      badge: user.role === "transportadora" ? notif.pendingProposals : 0,
    },
    {
      label: "Motoristas Atribuídos", href: "/my-assignments", icon: ClipboardList, roles: ["transportadora"],
      description: "Chat com motoristas",
    },

    // Motorista
    {
      label: "Minhas Atribuições", href: "/my-assignments", icon: ClipboardList, roles: ["motorista"],
      description: "Chat com transportadoras",
      badge: user.role === "motorista" ? notif.pendingAssignments : 0,
    },
    { label: "Quadro de Fretes", href: "/freight-board", icon: LayoutGrid, roles: ["motorista"], description: "Fretes anunciados pelas transportadoras" },

    // Calculadora (transportadora e motorista)
    {
      label: "Calculadora de Frete", href: "/calculadora-frete", icon: Calculator, roles: ["transportadora"],
      description: "Precificação + conformidade ANTT",
    },

    // Transportadora: portal de anúncios
    {
      label: "Anunciar Frete", href: "/my-announcements", icon: Megaphone, roles: ["transportadora"],
      description: "Portal para motoristas",
      badge: user.role === "transportadora" ? notif.pendingInterests : 0,
    },

    // Todos
    { label: "Favoritos", href: "/my-favorites", icon: Heart, roles: ["transportadora", "motorista"] },
    { label: "Carteira", href: "/transactions", icon: Wallet, roles: ["embarcador", "transportadora", "motorista"] },
    { label: "Score de Confiança", href: "/trust-score", icon: ShieldCheck, roles: ["embarcador", "transportadora", "motorista"], description: "Sua reputação na plataforma" },

    // Frete Retorno (transportadora + embarcador)
    {
      label: "Frete Retorno", href: "/frete-retorno", icon: ArrowLeftRight,
      roles: ["embarcador", "transportadora", "motorista"],
      description: "Otimize sua frota — nunca volte vazio",
    },

    // Embarcador e Transportadora
    { label: "Acessos de Funcionários", href: "/acessos", icon: KeyRound, roles: ["embarcador", "transportadora"], description: "Logins e permissões de funcionários" },
    { label: "Faturas", href: "/faturas", icon: Receipt, roles: ["embarcador"], description: "Plano e histórico de pagamentos" },

    { label: "Meu Perfil", href: "/profile", icon: UserCircle, roles: ["embarcador", "transportadora", "motorista"] },
  ].filter(item => item.roles.includes(user.role));

  const NavLinks = ({ onClick }: { onClick?: () => void }) => (
    <>
      {navItems.map((item) => {
        const isActive = location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href));
        const Icon = item.icon;
        const badge = (item as any).badge as number | undefined;
        return (
          <Link key={`${item.href}-${item.label}`} href={item.href} onClick={onClick}>
            <div className={cn(
              "flex items-start gap-3 px-4 py-3.5 rounded-xl transition-all duration-200 cursor-pointer font-semibold text-sm relative",
              isActive
                ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
            )}>
              <div className="relative shrink-0 mt-0.5">
                <Icon className={cn(
                  "w-5 h-5",
                  isActive ? "text-primary-foreground" : "text-sidebar-foreground/50",
                  item.href === "/my-favorites" && !isActive ? "text-red-400" : ""
                )} />
                {badge != null && badge > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center shadow-sm">
                    {badge > 9 ? "9+" : badge}
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p>{item.label}</p>
                </div>
                {(item as any).description && (
                  <p className={cn("text-xs font-normal mt-0.5", isActive ? "text-primary-foreground/70" : "text-sidebar-foreground/40")}>
                    {(item as any).description}
                  </p>
                )}
              </div>
            </div>
          </Link>
        );
      })}
    </>
  );

  const roleLabel = user.role === "embarcador" ? "Embarcador" : user.role === "transportadora" ? "Transportadora" : "Motorista";
  const roleColor = user.role === "embarcador" ? "bg-blue-500/20 text-blue-400" : user.role === "transportadora" ? "bg-purple-500/20 text-purple-400" : "bg-emerald-500/20 text-emerald-400";

  const totalBadge = notif.pendingProposals + notif.pendingAssignments + notif.pendingInterests + notif.unread;

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-72 bg-sidebar border-r border-sidebar-border h-screen sticky top-0 z-40">
        <div className="p-8 flex items-center justify-between border-b border-sidebar-border/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-lg shadow-primary/30">
              <Truck className="w-7 h-7 text-primary-foreground" />
            </div>
            <span className="font-display font-bold text-2xl tracking-tight text-sidebar-foreground">FreteFácil</span>
          </div>
          <NotificationsPanel unreadCount={notif.unread} onCountChange={refreshCounts} />
        </div>

        <div className="flex-1 py-8 px-4 space-y-2 overflow-y-auto">
          <div className="px-4 pb-4">
            <p className="text-xs font-bold text-sidebar-foreground/40 uppercase tracking-wider">Menu Principal</p>
          </div>
          <NavLinks />
        </div>

        <div className="p-6 border-t border-sidebar-border/50">
          <div className="bg-sidebar-accent/50 rounded-2xl p-4 mb-4 border border-sidebar-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary-foreground font-bold border border-primary/30">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="font-semibold text-sm text-sidebar-foreground truncate">{user.name}</p>
                <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full mt-0.5 inline-block", roleColor)}>{roleLabel}</span>
              </div>
            </div>
          </div>
          <Button variant="ghost" className="w-full justify-start text-sidebar-foreground/70 hover:text-red-400 hover:bg-red-400/10 font-semibold" onClick={logout}>
            <LogOut className="w-5 h-5 mr-3" />
            Sair da conta
          </Button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden bg-sidebar px-6 py-4 flex items-center justify-between sticky top-0 z-40 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
            <Truck className="w-6 h-6 text-primary-foreground" />
          </div>
          <span className="font-display font-bold text-xl text-sidebar-foreground">FreteFácil</span>
        </div>
        <div className="flex items-center gap-2">
          <NotificationsPanel unreadCount={notif.unread} onCountChange={refreshCounts} />
          <button onClick={() => setIsMobileMenuOpen(true)} className="p-2 -mr-2 text-sidebar-foreground/80 hover:text-sidebar-foreground transition-colors relative">
            <Menu className="w-7 h-7" />
            {(totalBadge - notif.unread) > 0 && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-red-500 shadow-sm" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Menu Overlay — CSS transition, sem Framer Motion */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 md:hidden"
        style={{
          opacity: isMobileMenuOpen ? 1 : 0,
          pointerEvents: isMobileMenuOpen ? "auto" : "none",
          transition: "opacity 0.2s ease",
        }}
        onClick={() => setIsMobileMenuOpen(false)}
      />
      <div
        className="fixed top-0 right-0 bottom-0 w-[300px] bg-sidebar z-50 md:hidden flex flex-col shadow-2xl border-l border-sidebar-border"
        style={{
          transform: isMobileMenuOpen ? "translateX(0)" : "translateX(100%)",
          transition: "transform 0.28s cubic-bezier(0.25,0.46,0.45,0.94)",
        }}
      >
        <div className="p-6 flex justify-end border-b border-sidebar-border/50">
          <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 text-sidebar-foreground/60 hover:text-sidebar-foreground bg-sidebar-accent rounded-full">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="flex-1 py-8 px-4 space-y-2 overflow-y-auto">
          <NavLinks onClick={() => setIsMobileMenuOpen(false)} />
        </div>
        <div className="p-6 border-t border-sidebar-border/50">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center text-primary-foreground font-bold border border-primary/30">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="font-semibold text-sm text-sidebar-foreground">{user.name}</p>
              <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full mt-0.5 inline-block", roleColor)}>{roleLabel}</span>
            </div>
          </div>
          <Button variant="ghost" className="w-full justify-start text-red-400 hover:text-red-300 hover:bg-red-400/10 font-semibold" onClick={logout}>
            <LogOut className="w-5 h-5 mr-3" />
            Sair
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 overflow-x-hidden w-full">
        <div className="max-w-7xl mx-auto p-4 sm:p-6 md:p-10">
          {/* CSS animation — sem motion.div para não conflitar com Suspense boundaries */}
          <div className="animate-page-in">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
