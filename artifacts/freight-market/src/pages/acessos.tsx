import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/auth-context";
import { getAuthOptions } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  Users, UserPlus, Shield, Eye, Settings2, Trash2, RotateCcw,
  Loader2, CheckCircle2, AlertCircle, Lock, EyeOff, ChevronDown,
  UserCheck, UserX,
} from "lucide-react";

const LEVELS_EMBARCADOR = [
  { value: "admin", label: "Administrador", desc: "Acesso total — pode criar e excluir qualquer coisa", color: "bg-red-50 text-red-700 border-red-200" },
  { value: "operacional", label: "Operacional", desc: "Pode criar cargas, visualizar e gerenciar fretes", color: "bg-blue-50 text-blue-700 border-blue-200" },
  { value: "visualizacao", label: "Visualização", desc: "Somente leitura — não pode criar ou editar", color: "bg-slate-50 text-slate-700 border-slate-200" },
];

const LEVELS_TRANSPORTADORA = [
  { value: "admin", label: "Administrador", desc: "Acesso total — gerencia anúncios, atribuições e configurações", color: "bg-red-50 text-red-700 border-red-200" },
  { value: "operacional", label: "Operacional", desc: "Pode criar anúncios de frete, atribuir motoristas e acompanhar cargas", color: "bg-blue-50 text-blue-700 border-blue-200" },
  { value: "visualizacao", label: "Visualização", desc: "Somente leitura — pode consultar mas não criar ou editar", color: "bg-slate-50 text-slate-700 border-slate-200" },
];

function levelInfo(val: string, role?: string) {
  const list = role === "transportadora" ? LEVELS_TRANSPORTADORA : LEVELS_EMBARCADOR;
  return list.find(l => l.value === val) ?? list[1];
}
function LevelBadge({ level, role }: { level: string; role?: string }) {
  const info = levelInfo(level, role);
  return <span className={cn("text-xs font-bold px-2.5 py-1 rounded-full border", info.color)}>{info.label}</span>;
}

function Toast({ type, msg }: { type: "success" | "error"; msg: string }) {
  return (
    <div className={cn("flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-semibold mb-4",
      type === "success" ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200")}>
      {type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
      {msg}
    </div>
  );
}

function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn("w-full h-10 px-3 rounded-xl border border-border bg-background text-sm font-medium text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition", className)} />;
}

export default function Acessos() {
  const { token, user } = useAuth() as any;
  const role: string = user?.role ?? "embarcador";
  const LEVELS = role === "transportadora" ? LEVELS_TRANSPORTADORA : LEVELS_EMBARCADOR;
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; msg: string } | null>(null);
  const [showPwd, setShowPwd] = useState(false);
  const [resetModal, setResetModal] = useState<string | null>(null);
  const [newPwd, setNewPwd] = useState("");
  const [form, setForm] = useState({ name: "", email: "", password: "", accessLevel: "operacional" });

  function showToast(type: "success" | "error", msg: string) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  }

  const { data: collaborators = [], isLoading } = useQuery<any[]>({
    queryKey: ["collaborators"],
    queryFn: async () => {
      const res = await fetch("/api/collaborators", getAuthOptions(token));
      if (!res.ok) throw new Error("Erro ao carregar");
      return res.json();
    },
  });

  const createMut = useMutation({
    mutationFn: async (body: any) => {
      const res = await fetch("/api/collaborators", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(getAuthOptions(token).headers) },
        body: JSON.stringify(body),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.message || "Erro"); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["collaborators"] });
      setShowForm(false);
      setForm({ name: "", email: "", password: "", accessLevel: "operacional" });
      showToast("success", "Colaborador criado com sucesso!");
    },
    onError: (e: any) => showToast("error", e.message || "Erro ao criar"),
  });

  const toggleMut = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/collaborators/${id}/toggle`, {
        method: "PATCH", headers: getAuthOptions(token).headers,
      });
      if (!res.ok) throw new Error("Erro");
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["collaborators"] }),
  });

  const levelMut = useMutation({
    mutationFn: async ({ id, level }: { id: string; level: string }) => {
      const res = await fetch(`/api/collaborators/${id}/access-level`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...(getAuthOptions(token).headers) },
        body: JSON.stringify({ accessLevel: level }),
      });
      if (!res.ok) throw new Error("Erro");
      return res.json();
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["collaborators"] }); showToast("success", "Nível de acesso atualizado!"); },
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/collaborators/${id}`, {
        method: "DELETE", headers: getAuthOptions(token).headers,
      });
      if (!res.ok) throw new Error("Erro");
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["collaborators"] }); showToast("success", "Colaborador removido."); },
  });

  const resetPwdMut = useMutation({
    mutationFn: async ({ id, pwd }: { id: string; pwd: string }) => {
      const res = await fetch(`/api/collaborators/${id}/reset-password`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...(getAuthOptions(token).headers) },
        body: JSON.stringify({ newPassword: pwd }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.message || "Erro"); }
    },
    onSuccess: () => { setResetModal(null); setNewPwd(""); showToast("success", "Senha redefinida com sucesso!"); },
    onError: (e: any) => showToast("error", e.message),
  });

  const isTransportadora = role === "transportadora";

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
            <Users className="w-6 h-6 text-primary" /> {isTransportadora ? "Acessos de Funcionários" : "Gerenciar Acessos"}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isTransportadora
              ? "Crie logins para seus funcionários (despachantes, atendentes, operadores) com permissões específicas de acesso."
              : "Crie logins secundários para colaboradores acessarem a plataforma com permissões específicas."}
          </p>
        </div>
        <button onClick={() => setShowForm(v => !v)}
          className="flex items-center gap-2 bg-primary text-white px-4 py-2.5 rounded-xl font-semibold text-sm hover:bg-primary/90 transition shrink-0">
          <UserPlus className="w-4 h-4" /> Novo Acesso
        </button>
      </div>

      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Banner transportadora */}
      {isTransportadora && (
        <div className="rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 p-5 text-white shadow-lg shadow-purple-200">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-base mb-1">Controle de Acesso para Funcionários</p>
              <p className="text-sm text-purple-100 leading-relaxed">
                Crie logins individuais para seus despachantes, atendentes e operadores. Cada funcionário acessa a plataforma com suas próprias credenciais e só pode fazer o que a permissão dele permite — você mantém o controle total da empresa.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Níveis explicados */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {LEVELS.map(l => (
          <div key={l.value} className="bg-card border border-border rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-1">
              {l.value === "admin" ? <Shield className="w-4 h-4 text-red-500" /> : l.value === "operacional" ? <Settings2 className="w-4 h-4 text-blue-500" /> : <Eye className="w-4 h-4 text-slate-400" />}
              <span className="font-bold text-sm text-foreground">{l.label}</span>
            </div>
            <p className="text-xs text-muted-foreground">{l.desc}</p>
          </div>
        ))}
      </div>

      {/* Formulário de novo colaborador */}
      {showForm && (
        <div className="bg-card border border-primary/30 rounded-3xl shadow-sm p-6 space-y-4">
          <h2 className="font-bold text-base text-foreground flex items-center gap-2"><UserPlus className="w-4 h-4 text-primary" /> {isTransportadora ? "Novo Funcionário" : "Novo Colaborador"}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1">Nome Completo *</label>
              <Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Nome do colaborador" />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1">E-mail *</label>
              <Input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="email@empresa.com" />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1">Senha *</label>
              <div className="relative">
                <Input type={showPwd ? "text" : "password"} value={form.password}
                  onChange={e => setForm(p => ({ ...p, password: e.target.value }))} placeholder="Mínimo 6 caracteres" />
                <button type="button" onClick={() => setShowPwd(v => !v)} className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground">
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1">Nível de Acesso</label>
              <select value={form.accessLevel} onChange={e => setForm(p => ({ ...p, accessLevel: e.target.value }))}
                className="w-full h-10 px-3 rounded-xl border border-border bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30">
                {LEVELS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => createMut.mutate(form)} disabled={createMut.isPending || !form.name || !form.email || !form.password}
              className="flex items-center gap-2 bg-primary text-white px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-primary/90 transition disabled:opacity-60">
              {createMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              Criar Acesso
            </button>
            <button onClick={() => setShowForm(false)} className="px-5 py-2.5 rounded-xl font-semibold text-sm border border-border text-muted-foreground hover:text-foreground transition">
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Lista */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Carregando...
          </div>
        ) : collaborators.length === 0 ? (
          <div className="bg-card border border-border rounded-3xl p-12 text-center">
            <Users className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="font-semibold text-foreground">
              {isTransportadora ? "Nenhum funcionário cadastrado" : "Nenhum colaborador cadastrado"}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              {isTransportadora
                ? "Clique em \"Novo Acesso\" para criar um login de funcionário."
                : "Clique em \"Novo Acesso\" para adicionar um colaborador."}
            </p>
          </div>
        ) : (
          collaborators.map((c: any) => (
            <div key={c.id} className={cn("bg-card border rounded-2xl p-4 flex items-center gap-4 transition",
              c.isActive ? "border-border" : "border-border/50 opacity-60")}>
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <span className="text-lg font-bold text-primary">{c.name.charAt(0).toUpperCase()}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-foreground">{c.name}</span>
                  <LevelBadge level={c.accessLevel} role={role} />
                  {!c.isActive && (
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 border border-slate-200">Inativo</span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{c.email}</p>
                <p className="text-xs text-muted-foreground">Criado em {new Date(c.createdAt).toLocaleDateString("pt-BR")}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {/* Nível de acesso */}
                <select value={c.accessLevel}
                  onChange={e => levelMut.mutate({ id: c.id, level: e.target.value })}
                  className="h-8 px-2 rounded-lg border border-border bg-background text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary/30">
                  {LEVELS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
                </select>
                {/* Reset senha */}
                <button onClick={() => { setResetModal(c.id); setNewPwd(""); }}
                  title="Redefinir senha" className="w-8 h-8 rounded-xl border border-border flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/40 transition">
                  <Lock className="w-3.5 h-3.5" />
                </button>
                {/* Ativar/Desativar */}
                <button onClick={() => toggleMut.mutate(c.id)}
                  title={c.isActive ? "Desativar" : "Ativar"}
                  className="w-8 h-8 rounded-xl border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-border transition">
                  {c.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                </button>
                {/* Excluir */}
                <button onClick={() => { if (confirm(`Remover ${c.name}?`)) deleteMut.mutate(c.id); }}
                  title="Excluir" className="w-8 h-8 rounded-xl border border-border flex items-center justify-center text-muted-foreground hover:text-red-500 hover:border-red-200 transition">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal reset senha */}
      {resetModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-3xl shadow-2xl p-6 w-full max-w-sm space-y-4">
            <h2 className="font-bold text-base text-foreground flex items-center gap-2"><Lock className="w-4 h-4 text-primary" /> Redefinir Senha</h2>
            <p className="text-sm text-muted-foreground">Digite uma nova senha para este colaborador.</p>
            <div className="relative">
              <Input type={showPwd ? "text" : "password"} value={newPwd}
                onChange={e => setNewPwd(e.target.value)} placeholder="Nova senha (mín. 6 caracteres)" />
              <button type="button" onClick={() => setShowPwd(v => !v)} className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground">
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <div className="flex gap-3">
              <button onClick={() => resetPwdMut.mutate({ id: resetModal, pwd: newPwd })}
                disabled={resetPwdMut.isPending || newPwd.length < 6}
                className="flex-1 flex items-center justify-center gap-2 bg-primary text-white py-2.5 rounded-xl font-semibold text-sm hover:bg-primary/90 transition disabled:opacity-60">
                {resetPwdMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                Redefinir
              </button>
              <button onClick={() => setResetModal(null)}
                className="flex-1 py-2.5 rounded-xl border border-border text-muted-foreground font-semibold text-sm hover:text-foreground transition">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
