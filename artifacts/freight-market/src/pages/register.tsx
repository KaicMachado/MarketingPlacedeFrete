import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, AnimatePresence } from "framer-motion";
import {
  Truck, Loader2, Package, MapPin, ArrowRight, ArrowLeft, Camera, Car,
  FileText, ShieldCheck, Upload, X, User, Building2, Eye, EyeOff, Check
} from "lucide-react";
import { useRegister } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { UserRole } from "@workspace/api-client-react";
import { cn, getAuthOptions } from "@/lib/utils";
import { useRef, useState } from "react";

const CNH_CATEGORIES = ["A", "B", "AB", "C", "D", "E", "AC", "AD", "AE"];
const VEHICLE_TYPES = ["Moto","Van / Furgão","Caminhão 3/4","Caminhão Toco","Truck (3 eixos)","Carreta Simples","Carreta Bitrem","Utilitário"];
const STATES = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];
const SEGMENTS = ["Agronegócio","Alimentos e Bebidas","Automotivo","Construção Civil","E-commerce","Farmacêutico","Químico e Petroquímico","Siderurgia e Metalurgia","Têxtil e Confecções","Varejo","Outro"];

function maskCNPJ(v: string) {
  return v.replace(/\D/g, "").slice(0, 14)
    .replace(/(\d{2})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

function maskPhone(v: string) {
  return v.replace(/\D/g, "").slice(0, 9)
    .replace(/(\d{5})(\d)/, "$1-$2");
}

function maskCEP(v: string) {
  return v.replace(/\D/g, "").slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");
}

const registerSchema = z.object({
  name: z.string().min(3, "Nome muito curto"),
  email: z.string().email("E-mail inválido"),
  password: z.string().min(6, "Mínimo 6 caracteres"),
  confirmPassword: z.string(),
  role: z.nativeEnum(UserRole),
  ddd: z.string().max(3).optional(),
  phone: z.string().optional(),
  company: z.string().optional(),
  cnpj: z.string().optional(),
  logoUrl: z.string().optional(),
  segment: z.string().optional(),
  responsibleName: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  cnh: z.string().optional(),
  cnhCategory: z.string().optional(),
  cnhExpiry: z.string().optional(),
  antt: z.string().optional(),
  vehicleType: z.string().optional(),
  vehicleBrand: z.string().optional(),
  vehicleModel: z.string().optional(),
  vehicleYear: z.string().optional(),
  vehiclePlate: z.string().optional(),
  profilePhotoUrl: z.string().optional(),
  vehiclePhotoUrl: z.string().optional(),
}).refine(d => d.password === d.confirmPassword, {
  message: "As senhas não coincidem",
  path: ["confirmPassword"],
});

type RegisterForm = z.infer<typeof registerSchema>;

function PhotoUpload({ label, hint, icon: Icon, value, onChange }: {
  label: string; hint: string; icon: React.ElementType; value?: string; onChange: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload/image", { method: "POST", headers: getAuthOptions().headers, body: formData });
      if (!res.ok) throw new Error();
      const json = await res.json();
      onChange(json.url);
    } catch {
      toast({ title: "Erro no upload", description: "Tente novamente.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <label className="block text-sm font-semibold text-foreground mb-2">{label}</label>
      <div
        onClick={() => !uploading && inputRef.current?.click()}
        className={cn("relative w-full h-36 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all",
          value ? "border-primary/40 bg-primary/5" : "border-border hover:border-primary/40 hover:bg-slate-50")}
      >
        {uploading ? (
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        ) : value ? (
          <>
            <img src={value} alt={label} className="w-full h-full object-cover rounded-2xl absolute inset-0" />
            <div className="absolute inset-0 bg-black/40 rounded-2xl flex flex-col items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
              <Upload className="w-6 h-6 text-white mb-1" /><span className="text-white text-xs font-bold">Trocar foto</span>
            </div>
            <button type="button" onClick={e => { e.stopPropagation(); onChange(""); }} className="absolute top-2 right-2 w-7 h-7 bg-white rounded-full flex items-center justify-center shadow-md z-10 hover:bg-red-50">
              <X className="w-4 h-4 text-slate-600" />
            </button>
          </>
        ) : (
          <>
            <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center mb-3"><Icon className="w-6 h-6 text-slate-400" /></div>
            <span className="text-sm font-semibold text-slate-600">Clique para enviar</span>
            <span className="text-xs text-slate-400 mt-1">{hint}</span>
          </>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
    </div>
  );
}

function Field({ label, error, required, children }: { label: string; error?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-semibold text-foreground mb-2">
        {label}{required && <span className="text-destructive ml-1">*</span>}
      </label>
      {children}
      {error && <p className="text-destructive text-sm mt-1.5 font-medium">{error}</p>}
    </div>
  );
}

const inp = "w-full px-4 py-3.5 rounded-xl bg-slate-50 border border-input text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all text-sm";
const sel = inp + " cursor-pointer";

const roles = [
  { id: UserRole.embarcador, label: "Embarcador", icon: Package, desc: "Tenho cargas para enviar", color: "from-blue-500 to-blue-600" },
  { id: UserRole.transportadora, label: "Transportadora", icon: Truck, desc: "Tenho frota de veículos", color: "from-purple-500 to-purple-600" },
  { id: UserRole.motorista, label: "Motorista", icon: MapPin, desc: "Faço o transporte", color: "from-emerald-500 to-emerald-600" },
];

export default function Register() {
  const [, setLocation] = useLocation();
  const { login: authenticate } = useAuth();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);

  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "", email: "", password: "", confirmPassword: "", role: UserRole.embarcador,
      ddd: "", phone: "", company: "", cnpj: "", logoUrl: "", segment: "",
      responsibleName: "", address: "", city: "", state: "", zipCode: "",
      cnh: "", cnhCategory: "", cnhExpiry: "", antt: "",
      vehicleType: "", vehicleBrand: "", vehicleModel: "", vehicleYear: "", vehiclePlate: "",
      profilePhotoUrl: "", vehiclePhotoUrl: "",
    }
  });

  const { mutate: register, isPending } = useRegister({
    mutation: {
      onSuccess: (data) => {
        authenticate(data.token, data.user);
        toast({ title: "Conta criada!", description: "Bem-vindo ao FreteFácil." });
        setLocation("/dashboard");
      },
      onError: (error: any) => {
        toast({ title: "Erro ao criar conta", description: error.message || "Tente novamente.", variant: "destructive" });
      }
    }
  });

  const selectedRole = form.watch("role");
  const isMotorista = selectedRole === UserRole.motorista;
  const isEmpresa = selectedRole === UserRole.embarcador || selectedRole === UserRole.transportadora;

  const steps = isMotorista
    ? ["Perfil", "Acesso", "Documentos", "Veículo", "Endereço"]
    : ["Perfil", "Acesso", "Empresa", "Endereço"];

  const totalSteps = steps.length;

  const lookupCEP = async (cep: string) => {
    const clean = cep.replace(/\D/g, "");
    if (clean.length !== 8) return;
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const data = await res.json();
      if (!data.erro) {
        form.setValue("address", `${data.logradouro}${data.bairro ? ", " + data.bairro : ""}`);
        form.setValue("city", data.localidade);
        form.setValue("state", data.uf);
      }
    } catch { } finally {
      setCepLoading(false);
    }
  };

  const validateStep = async () => {
    if (step === 0) return true;
    if (step === 1) {
      const ok = await form.trigger(["name", "email", "password", "confirmPassword"]);
      return ok;
    }
    return true;
  };

  const next = async () => {
    const valid = await validateStep();
    if (!valid) return;
    if (step < totalSteps - 1) setStep(s => s + 1);
  };

  const prev = () => { if (step > 0) setStep(s => s - 1); };

  const onSubmit = (data: RegisterForm) => {
    register({ data });
  };

  const addressSection = (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Field label="CEP">
            <div className="relative">
              <input
                type="text"
                {...form.register("zipCode")}
                className={inp}
                placeholder="00000-000"
                maxLength={9}
                onChange={e => {
                  const masked = maskCEP(e.target.value);
                  form.setValue("zipCode", masked);
                  lookupCEP(masked);
                }}
              />
              {cepLoading && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-primary" />}
            </div>
          </Field>
        </div>
        <Field label="Estado">
          <select {...form.register("state")} className={sel}>
            <option value="">UF</option>
            {STATES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Endereço">
        <input type="text" {...form.register("address")} className={inp} placeholder="Rua, número, bairro" />
      </Field>
      <Field label="Cidade">
        <input type="text" {...form.register("city")} className={inp} placeholder="Sua cidade" />
      </Field>
    </div>
  );

  const getStepContent = () => {
    if (step === 0) {
      return (
        <div className="space-y-4">
          <p className="text-muted-foreground text-sm">Selecione como você vai usar a plataforma:</p>
          <div className="grid grid-cols-1 gap-3">
            {roles.map((role) => {
              const isSelected = selectedRole === role.id;
              const Icon = role.icon;
              return (
                <label key={role.id} className={cn(
                  "cursor-pointer flex items-center gap-4 p-4 rounded-2xl border-2 transition-all duration-200 relative overflow-hidden group",
                  isSelected ? "border-primary bg-primary/5 shadow-md shadow-primary/10" : "border-border bg-card hover:border-primary/30 hover:bg-slate-50"
                )}>
                  <input type="radio" value={role.id} {...form.register("role")} className="sr-only" />
                  <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-all",
                    isSelected ? `bg-gradient-to-br ${role.color} shadow-lg` : "bg-slate-100 group-hover:bg-slate-200")}>
                    <Icon className={cn("w-5 h-5", isSelected ? "text-white" : "text-slate-500")} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn("font-bold text-base", isSelected ? "text-primary" : "text-foreground")}>{role.label}</p>
                    <p className="text-sm text-muted-foreground">{role.desc}</p>
                  </div>
                  {isSelected && (
                    <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 text-white" />
                    </div>
                  )}
                </label>
              );
            })}
          </div>
        </div>
      );
    }

    if (step === 1) {
      return (
        <div className="space-y-4">
          <Field label="Nome Completo" required error={form.formState.errors.name?.message}>
            <input type="text" {...form.register("name")} className={inp} placeholder="Seu nome completo" />
          </Field>
          <Field label="E-mail" required error={form.formState.errors.email?.message}>
            <input type="email" {...form.register("email")} className={inp} placeholder="seu@email.com.br" autoComplete="email" />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="DDD">
              <input type="text" {...form.register("ddd")} className={inp} placeholder="11" maxLength={3}
                onChange={e => form.setValue("ddd", e.target.value.replace(/\D/g, "").slice(0, 3))} />
            </Field>
            <div className="col-span-2">
              <Field label="Telefone">
                <input type="tel" {...form.register("phone")} className={inp} placeholder="99999-9999"
                  onChange={e => form.setValue("phone", maskPhone(e.target.value))} />
              </Field>
            </div>
          </div>
          <Field label="Senha" required error={form.formState.errors.password?.message}>
            <div className="relative">
              <input type={showPassword ? "text" : "password"} {...form.register("password")} className={cn(inp, "pr-11")} placeholder="Mínimo 6 caracteres" autoComplete="new-password" />
              <button type="button" onClick={() => setShowPassword(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors">
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </Field>
          <Field label="Confirmar Senha" required error={form.formState.errors.confirmPassword?.message}>
            <div className="relative">
              <input type={showConfirm ? "text" : "password"} {...form.register("confirmPassword")} className={cn(inp, "pr-11")} placeholder="Repita a senha" autoComplete="new-password" />
              <button type="button" onClick={() => setShowConfirm(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors">
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </Field>
        </div>
      );
    }

    if (isMotorista) {
      if (step === 2) {
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PhotoUpload label="Foto de Perfil" hint="JPG ou PNG, até 5MB" icon={User} value={form.watch("profilePhotoUrl")} onChange={(url) => form.setValue("profilePhotoUrl", url)} />
              <PhotoUpload label="Foto do Veículo" hint="Frente ou lateral" icon={Car} value={form.watch("vehiclePhotoUrl")} onChange={(url) => form.setValue("vehiclePhotoUrl", url)} />
            </div>
            <Field label="Número da CNH" required>
              <input type="text" {...form.register("cnh")} className={inp} placeholder="00000000000" maxLength={11} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Categoria da CNH" required>
                <select {...form.register("cnhCategory")} className={sel}>
                  <option value="">Selecione</option>
                  {CNH_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Validade da CNH" required>
                <input type="date" {...form.register("cnhExpiry")} className={inp} />
              </Field>
            </div>
            <Field label="Registro ANTT (RNTRC)">
              <input type="text" {...form.register("antt")} className={inp} placeholder="Ex: 12345678" />
            </Field>
          </div>
        );
      }
      if (step === 3) {
        return (
          <div className="space-y-4">
            <Field label="Tipo de Veículo" required>
              <select {...form.register("vehicleType")} className={sel}>
                <option value="">Selecione o tipo</option>
                {VEHICLE_TYPES.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Marca"><input type="text" {...form.register("vehicleBrand")} className={inp} placeholder="Ex: Volvo, Scania" /></Field>
              <Field label="Modelo"><input type="text" {...form.register("vehicleModel")} className={inp} placeholder="Ex: FH 460" /></Field>
              <Field label="Ano"><input type="number" {...form.register("vehicleYear")} className={inp} placeholder="Ex: 2022" min={1990} max={new Date().getFullYear() + 1} /></Field>
              <Field label="Placa" required><input type="text" {...form.register("vehiclePlate")} className={inp} placeholder="ABC-1234" maxLength={8} style={{ textTransform: "uppercase" }} /></Field>
            </div>
          </div>
        );
      }
      if (step === 4) return addressSection;
    }

    if (isEmpresa) {
      if (step === 2) {
        return (
          <div className="space-y-4">
            <PhotoUpload
              label="Logotipo da Empresa"
              hint="PNG ou JPG, até 5MB"
              icon={Building2}
              value={form.watch("logoUrl")}
              onChange={(url) => form.setValue("logoUrl", url)}
            />
            <Field label="Razão Social / Nome da Empresa" required>
              <input type="text" {...form.register("company")} className={inp} placeholder="Nome oficial da empresa" />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="CNPJ" required>
                <input type="text" {...form.register("cnpj")} className={inp} placeholder="00.000.000/0001-00" maxLength={18}
                  onChange={e => form.setValue("cnpj", maskCNPJ(e.target.value))} />
              </Field>
              {selectedRole === UserRole.embarcador && (
                <Field label="Segmento">
                  <select {...form.register("segment")} className={sel}>
                    <option value="">Selecione</option>
                    {SEGMENTS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
              )}
            </div>
            <Field label={selectedRole === UserRole.embarcador ? "Responsável pela Cotação" : "Responsável pelas Negociações"} required>
              <input type="text" {...form.register("responsibleName")} className={inp}
                placeholder={selectedRole === UserRole.embarcador ? "Quem autoriza e acompanha as cotações" : "Quem negocia os fretes"} />
            </Field>
          </div>
        );
      }
      if (step === 3) return addressSection;
    }

    return null;
  };

  const isLastStep = step === totalSteps - 1;

  return (
    <div className="min-h-screen w-full flex bg-background">
      {/* Left panel */}
      <div className="hidden lg:flex w-[300px] shrink-0 relative overflow-hidden bg-sidebar items-center justify-center flex-col">
        <div className="absolute inset-0 bg-gradient-to-br from-sidebar via-sidebar to-primary/20" />
        <div className="relative z-10 w-full px-10 text-sidebar-foreground">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <Link href="/login">
              <div className="w-16 h-16 bg-primary/20 backdrop-blur-xl rounded-2xl flex items-center justify-center mb-8 shadow-2xl border border-primary/30 cursor-pointer hover:bg-primary/30 transition-colors">
                <Truck className="w-8 h-8 text-primary-foreground" />
              </div>
            </Link>
            <h1 className="font-display text-3xl font-bold leading-tight mb-4">Junte-se à revolução logística.</h1>
            <p className="text-base text-sidebar-foreground/70 font-medium mb-10">Acesso a milhares de cargas e os melhores transportadores do Brasil.</p>
            <div className="space-y-5">
              {["Mais de 10.000 cargas diárias", "Pagamento garantido", "Suporte 24/7"].map((t, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                    <div className="w-2 h-2 rounded-full bg-primary-foreground" />
                  </div>
                  <span className="font-medium text-sm">{t}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-start justify-center p-6 md:p-10 bg-background overflow-y-auto">
        <div className="w-full max-w-lg py-6">

          {/* Header mobile */}
          <div className="lg:hidden flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-xl shadow-primary/30">
              <Truck className="w-5 h-5 text-white" />
            </div>
            <span className="font-display text-xl font-bold text-foreground">FreteFácil</span>
          </div>

          {/* Title */}
          <div className="mb-6">
            <h2 className="font-display text-3xl font-bold text-foreground tracking-tight">Criar Conta</h2>
            <p className="text-muted-foreground mt-1">
              Etapa {step + 1} de {totalSteps} — <span className="font-semibold text-foreground">{steps[step]}</span>
            </p>
          </div>

          {/* Progress bar */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-3">
              {steps.map((s, i) => (
                <div key={i} className="flex items-center gap-2 flex-1">
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-all duration-300",
                    i < step ? "bg-primary text-white shadow-md shadow-primary/30"
                      : i === step ? "bg-primary text-white ring-4 ring-primary/20"
                        : "bg-slate-100 text-slate-400"
                  )}>
                    {i < step ? <Check className="w-3.5 h-3.5" /> : i + 1}
                  </div>
                  {i < steps.length - 1 && (
                    <div className="flex-1 h-1 rounded-full bg-slate-100 overflow-hidden">
                      <motion.div
                        className="h-full bg-primary rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: i < step ? "100%" : "0%" }}
                        transition={{ duration: 0.4 }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-between">
              {steps.map((s, i) => (
                <span key={i} className={cn("text-[10px] font-semibold transition-colors", i === step ? "text-primary" : "text-slate-400")}>
                  {s}
                </span>
              ))}
            </div>
          </div>

          {/* Step Content */}
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <div className="bg-card rounded-3xl border border-border shadow-sm p-6 min-h-[320px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={step}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.25 }}
                >
                  {getStepContent()}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Navigation buttons */}
            <div className="flex gap-3 mt-5">
              {step > 0 && (
                <Button type="button" variant="outline" onClick={prev} className="flex-1 h-12 rounded-xl font-semibold gap-2">
                  <ArrowLeft className="w-4 h-4" /> Voltar
                </Button>
              )}
              {isLastStep ? (
                <Button type="submit" disabled={isPending} className="flex-1 h-12 rounded-xl font-bold shadow-lg shadow-primary/25 gap-2">
                  {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  {isPending ? "Criando conta..." : "Finalizar cadastro"}
                </Button>
              ) : (
                <Button type="button" onClick={next} className="flex-1 h-12 rounded-xl font-bold shadow-lg shadow-primary/25 gap-2">
                  Próximo <ArrowRight className="w-4 h-4" />
                </Button>
              )}
            </div>

            <p className="text-center text-sm text-muted-foreground mt-5">
              Já tem conta?{" "}
              <Link href="/login">
                <span className="text-primary font-semibold hover:underline cursor-pointer">Entrar</span>
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
