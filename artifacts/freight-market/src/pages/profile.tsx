import { useState, useRef } from "react";
import { useAuth } from "@/contexts/auth-context";
import { getAuthOptions } from "@/lib/utils";
import {
  User, Mail, Phone, Building2, FileText, MapPin, Car,
  ShieldCheck, Camera, Truck, Package, Hash, CalendarDays,
  BadgeCheck, Lock, Save, Loader2, Eye, EyeOff, CheckCircle2, AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "dados", label: "Dados Pessoais" },
  { id: "empresa", label: "Empresa" },
  { id: "documentos", label: "Documentos" },
  { id: "seguranca", label: "Segurança" },
] as const;

const VEHICLE_TYPES = ["VUC","Toco","Truck (3 eixos)","Bitruck","Carreta","Carreta LS","Bi-trem","Vanderleia","Romeu e Julieta","Van / Utilitário","Moto"];
const CNH_CATEGORIES = ["A","B","AB","C","D","E"];
const ESTADOS = ["AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO"];

function Label({ children }: { children: React.ReactNode }) {
  return <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1">{children}</label>;
}
function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn("w-full h-10 px-3 rounded-xl border border-border bg-background text-sm font-medium text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition", className)}
    />
  );
}
function Select({ children, className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn("w-full h-10 px-3 rounded-xl border border-border bg-background text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition", className)}
    >
      {children}
    </select>
  );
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

export default function Profile() {
  const { user, token, updateUser } = useAuth();
  const [tab, setTab] = useState<"dados" | "empresa" | "documentos" | "seguranca">("dados");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; msg: string } | null>(null);
  const [showCur, setShowCur] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConf, setShowConf] = useState(false);

  const [form, setForm] = useState({
    name: user?.name ?? "",
    ddd: user?.ddd ?? "",
    phone: user?.phone ?? "",
    address: user?.address ?? "",
    city: user?.city ?? "",
    state: user?.state ?? "",
    zipCode: user?.zipCode ?? "",
    company: user?.company ?? "",
    cnpj: user?.cnpj ?? "",
    segment: user?.segment ?? "",
    responsibleName: user?.responsibleName ?? "",
    cnh: user?.cnh ?? "",
    cnhCategory: user?.cnhCategory ?? "",
    cnhExpiry: user?.cnhExpiry ?? "",
    antt: user?.antt ?? "",
    vehicleType: user?.vehicleType ?? "",
    vehicleBrand: user?.vehicleBrand ?? "",
    vehicleModel: user?.vehicleModel ?? "",
    vehicleYear: user?.vehicleYear ?? "",
    vehiclePlate: user?.vehiclePlate ?? "",
  });

  const [pwd, setPwd] = useState({ current: "", new_: "", confirm: "" });

  if (!user) return null;

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }));

  function showToast(type: "success" | "error", msg: string) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  }

  async function saveProfile() {
    setSaving(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...(getAuthOptions(token).headers) },
        body: JSON.stringify(form),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.message || "Erro"); }
      const updated = await res.json();
      updateUser(updated);
      showToast("success", "Perfil atualizado com sucesso!");
    } catch (e: any) {
      showToast("error", e.message || "Erro ao salvar");
    } finally { setSaving(false); }
  }

  async function changePassword() {
    if (!pwd.current || !pwd.new_) return showToast("error", "Preencha todos os campos de senha");
    if (pwd.new_ !== pwd.confirm) return showToast("error", "Nova senha e confirmação não coincidem");
    if (pwd.new_.length < 6) return showToast("error", "Nova senha deve ter no mínimo 6 caracteres");
    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(getAuthOptions(token).headers) },
        body: JSON.stringify({ currentPassword: pwd.current, newPassword: pwd.new_ }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.message || "Erro"); }
      setPwd({ current: "", new_: "", confirm: "" });
      showToast("success", "Senha alterada com sucesso!");
    } catch (e: any) {
      showToast("error", e.message || "Erro ao alterar senha");
    } finally { setSaving(false); }
  }

  const roleLabel = user.role === "embarcador" ? "Embarcador" : user.role === "transportadora" ? "Transportadora" : "Motorista";
  const roleColor = user.role === "embarcador" ? "bg-blue-50 text-blue-600 border-blue-200"
    : user.role === "transportadora" ? "bg-purple-50 text-purple-600 border-purple-200"
    : "bg-emerald-50 text-emerald-600 border-emerald-200";

  const visibleTabs = TABS.filter(t => {
    if (t.id === "empresa") return user.role === "embarcador" || user.role === "transportadora";
    if (t.id === "documentos") return user.role === "motorista";
    return true;
  });

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-start gap-5">
        <div className="relative shrink-0">
          {user.profilePhotoUrl ? (
            <img src={user.profilePhotoUrl} alt={user.name} className="w-20 h-20 rounded-3xl object-cover border-4 border-primary/20 shadow-lg" />
          ) : (
            <div className="w-20 h-20 rounded-3xl bg-primary/10 border-4 border-primary/20 flex items-center justify-center shadow-lg">
              <span className="text-3xl font-bold text-primary">{user.name.charAt(0).toUpperCase()}</span>
            </div>
          )}
          <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-xl bg-primary shadow-md flex items-center justify-center">
            {user.role === "motorista" ? <Car className="w-3.5 h-3.5 text-white" /> : user.role === "transportadora" ? <Truck className="w-3.5 h-3.5 text-white" /> : <Package className="w-3.5 h-3.5 text-white" />}
          </div>
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">{user.name}</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{user.email}</p>
          <span className={cn("text-xs font-bold px-3 py-1 rounded-full border inline-block mt-2", roleColor)}>{roleLabel}</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-muted/50 rounded-2xl border border-border">
        {visibleTabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id as any)}
            className={cn("flex-1 py-2 px-3 rounded-xl text-sm font-semibold transition",
              tab === t.id ? "bg-white shadow text-primary border border-border" : "text-muted-foreground hover:text-foreground")}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Toast */}
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Dados Pessoais */}
      {tab === "dados" && (
        <div className="bg-card border border-border rounded-3xl shadow-sm p-6 space-y-5">
          <h2 className="font-display font-bold text-base text-foreground flex items-center gap-2"><User className="w-4 h-4 text-primary" /> Dados Pessoais</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label>Nome Completo *</Label>
              <Input value={form.name} onChange={set("name")} placeholder="Seu nome completo" />
            </div>
            <div>
              <Label>E-mail</Label>
              <Input value={user.email} disabled className="opacity-60 cursor-not-allowed" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label>DDD</Label>
                <Input value={form.ddd} onChange={set("ddd")} placeholder="11" maxLength={3} />
              </div>
              <div className="col-span-2">
                <Label>Telefone / WhatsApp</Label>
                <Input value={form.phone} onChange={set("phone")} placeholder="99999-9999" />
              </div>
            </div>
            <div className="sm:col-span-2">
              <Label>Endereço</Label>
              <Input value={form.address} onChange={set("address")} placeholder="Rua, número, bairro" />
            </div>
            <div>
              <Label>Cidade</Label>
              <Input value={form.city} onChange={set("city")} placeholder="Cidade" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Estado</Label>
                <Select value={form.state} onChange={set("state")}>
                  <option value="">UF</option>
                  {ESTADOS.map(e => <option key={e}>{e}</option>)}
                </Select>
              </div>
              <div>
                <Label>CEP</Label>
                <Input value={form.zipCode} onChange={set("zipCode")} placeholder="00000-000" />
              </div>
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <button onClick={saveProfile} disabled={saving}
              className="flex items-center gap-2 bg-primary text-white px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-primary/90 transition disabled:opacity-60">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Salvar Alterações
            </button>
          </div>
        </div>
      )}

      {/* Empresa */}
      {tab === "empresa" && (user.role === "embarcador" || user.role === "transportadora") && (
        <div className="bg-card border border-border rounded-3xl shadow-sm p-6 space-y-5">
          <h2 className="font-display font-bold text-base text-foreground flex items-center gap-2"><Building2 className="w-4 h-4 text-primary" />
            {user.role === "embarcador" ? "Dados da Empresa Embarcadora" : "Dados da Transportadora"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label>Razão Social</Label>
              <Input value={form.company} onChange={set("company")} placeholder="Nome da empresa conforme CNPJ" />
            </div>
            <div>
              <Label>CNPJ</Label>
              <Input value={form.cnpj} onChange={set("cnpj")} placeholder="00.000.000/0001-00" />
            </div>
            <div>
              <Label>Nome do Responsável</Label>
              <Input value={form.responsibleName} onChange={set("responsibleName")} placeholder="Nome do contato principal" />
            </div>
            {user.role === "embarcador" && (
              <div className="sm:col-span-2">
                <Label>Segmento / Ramo de Atuação</Label>
                <Input value={form.segment} onChange={set("segment")} placeholder="Ex: Agronegócio, Varejo, Indústria..." />
              </div>
            )}
          </div>
          <div className="flex justify-end pt-2">
            <button onClick={saveProfile} disabled={saving}
              className="flex items-center gap-2 bg-primary text-white px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-primary/90 transition disabled:opacity-60">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Salvar Alterações
            </button>
          </div>
        </div>
      )}

      {/* Documentos (motorista) */}
      {tab === "documentos" && user.role === "motorista" && (
        <div className="space-y-5">
          <div className="bg-card border border-border rounded-3xl shadow-sm p-6 space-y-5">
            <h2 className="font-display font-bold text-base text-foreground flex items-center gap-2"><FileText className="w-4 h-4 text-primary" /> Documentos</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Número da CNH</Label>
                <Input value={form.cnh} onChange={set("cnh")} placeholder="00000000000" />
              </div>
              <div>
                <Label>Categoria da CNH</Label>
                <Select value={form.cnhCategory} onChange={set("cnhCategory")}>
                  <option value="">Selecione</option>
                  {CNH_CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </Select>
              </div>
              <div>
                <Label>Validade da CNH</Label>
                <Input type="date" value={form.cnhExpiry} onChange={set("cnhExpiry")} />
              </div>
              <div>
                <Label>ANTT / RNTRC</Label>
                <Input value={form.antt} onChange={set("antt")} placeholder="Número do RNTRC" />
              </div>
            </div>
          </div>
          <div className="bg-card border border-border rounded-3xl shadow-sm p-6 space-y-5">
            <h2 className="font-display font-bold text-base text-foreground flex items-center gap-2"><Truck className="w-4 h-4 text-primary" /> Dados do Veículo</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Tipo de Veículo</Label>
                <Select value={form.vehicleType} onChange={set("vehicleType")}>
                  <option value="">Selecione</option>
                  {VEHICLE_TYPES.map(v => <option key={v}>{v}</option>)}
                </Select>
              </div>
              <div>
                <Label>Marca</Label>
                <Input value={form.vehicleBrand} onChange={set("vehicleBrand")} placeholder="Ex: Mercedes, Volvo..." />
              </div>
              <div>
                <Label>Modelo</Label>
                <Input value={form.vehicleModel} onChange={set("vehicleModel")} placeholder="Ex: Atego 2430" />
              </div>
              <div>
                <Label>Ano de Fabricação</Label>
                <Input value={form.vehicleYear} onChange={set("vehicleYear")} placeholder="2022" maxLength={4} />
              </div>
              <div>
                <Label>Placa</Label>
                <Input value={form.vehiclePlate} onChange={set("vehiclePlate")} placeholder="ABC-1234" />
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <button onClick={saveProfile} disabled={saving}
              className="flex items-center gap-2 bg-primary text-white px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-primary/90 transition disabled:opacity-60">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Salvar Alterações
            </button>
          </div>
        </div>
      )}

      {/* Segurança */}
      {tab === "seguranca" && (
        <div className="bg-card border border-border rounded-3xl shadow-sm p-6 space-y-5">
          <h2 className="font-display font-bold text-base text-foreground flex items-center gap-2"><Lock className="w-4 h-4 text-primary" /> Redefinição de Senha</h2>
          <p className="text-sm text-muted-foreground">Para alterar sua senha, informe sua senha atual e escolha uma nova com pelo menos 6 caracteres.</p>
          <div className="space-y-4 max-w-sm">
            <div>
              <Label>Senha Atual</Label>
              <div className="relative">
                <Input type={showCur ? "text" : "password"} value={pwd.current}
                  onChange={e => setPwd(p => ({ ...p, current: e.target.value }))} placeholder="Sua senha atual" />
                <button type="button" onClick={() => setShowCur(v => !v)} className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground">
                  {showCur ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <Label>Nova Senha</Label>
              <div className="relative">
                <Input type={showNew ? "text" : "password"} value={pwd.new_}
                  onChange={e => setPwd(p => ({ ...p, new_: e.target.value }))} placeholder="Mínimo 6 caracteres" />
                <button type="button" onClick={() => setShowNew(v => !v)} className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground">
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <Label>Confirmar Nova Senha</Label>
              <div className="relative">
                <Input type={showConf ? "text" : "password"} value={pwd.confirm}
                  onChange={e => setPwd(p => ({ ...p, confirm: e.target.value }))} placeholder="Repita a nova senha" />
                <button type="button" onClick={() => setShowConf(v => !v)} className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground">
                  {showConf ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            {pwd.new_ && pwd.confirm && pwd.new_ !== pwd.confirm && (
              <p className="text-xs text-red-500 font-medium">As senhas não coincidem</p>
            )}
          </div>
          <div className="flex justify-start pt-2">
            <button onClick={changePassword} disabled={saving}
              className="flex items-center gap-2 bg-primary text-white px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-primary/90 transition disabled:opacity-60">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              Alterar Senha
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
