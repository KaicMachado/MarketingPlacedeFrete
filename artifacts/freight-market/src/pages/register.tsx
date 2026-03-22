import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, AnimatePresence } from "framer-motion";
import {
  Truck, Loader2, Package, MapPin, ArrowRight, Camera, Car,
  FileText, ShieldCheck, Upload, X, User, Building2, Phone
} from "lucide-react";
import { useRegister } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { UserRole } from "@workspace/api-client-react";
import { cn, getAuthOptions } from "@/lib/utils";
import { useRef, useState } from "react";

const CNH_CATEGORIES = ["A", "B", "AB", "C", "D", "E", "AC", "AD", "AE"];
const VEHICLE_TYPES = ["Moto","Van / Furgão","Caminhão 3/4","Caminhão Toco","Caminhão Truck","Carreta Simples","Carreta Bitrem","Utilitário"];
const STATES = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];
const SEGMENTS = ["Agronegócio","Alimentos e Bebidas","Automotivo","Construção Civil","E-commerce","Farmacêutico","Químico e Petroquímico","Siderurgia e Metalurgia","Têxtil e Confecções","Varejo","Outro"];

const registerSchema = z.object({
  name: z.string().min(3, "Nome muito curto"),
  email: z.string().email("E-mail inválido"),
  password: z.string().min(6, "A senha deve ter no mínimo 6 caracteres"),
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

export default function Register() {
  const [, setLocation] = useLocation();
  const { login: authenticate } = useAuth();
  const { toast } = useToast();

  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "", email: "", password: "", role: UserRole.embarcador,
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

  const onSubmit = (data: RegisterForm) => register({ data });
  const selectedRole = form.watch("role");
  const isMotorista = selectedRole === UserRole.motorista;
  const isEmpresa = selectedRole === UserRole.embarcador || selectedRole === UserRole.transportadora;

  const roles = [
    { id: UserRole.embarcador, label: "Embarcador", icon: Package, desc: "Tenho cargas para enviar" },
    { id: UserRole.transportadora, label: "Transportadora", icon: Truck, desc: "Tenho frota de veículos" },
    { id: UserRole.motorista, label: "Motorista", icon: MapPin, desc: "Faço o transporte" }
  ];

  return (
    <div className="min-h-screen w-full flex bg-background">
      {/* Left panel */}
      <div className="hidden lg:flex w-[320px] shrink-0 relative overflow-hidden bg-sidebar items-center justify-center flex-col">
        <div className="absolute inset-0 bg-gradient-to-br from-sidebar via-sidebar to-primary/20" />
        <div className="relative z-10 w-full px-10 text-sidebar-foreground">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <Link href="/login">
              <div className="w-16 h-16 bg-primary/20 backdrop-blur-xl rounded-2xl flex items-center justify-center mb-8 shadow-2xl border border-primary/30 cursor-pointer hover:bg-primary/30 transition-colors">
                <Truck className="w-8 h-8 text-primary-foreground" />
              </div>
            </Link>
            <h1 className="font-display text-3xl font-bold leading-tight mb-4">Junte-se à revolução logística.</h1>
            <p className="text-base text-sidebar-foreground/70 font-medium mb-10">Acesso a milhares de cargas e os melhores transportadores do mercado.</p>
            <div className="space-y-5">
              {["Mais de 10.000 cargas diárias", "Pagamento garantido", "Suporte 24/7"].map((t, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center shrink-0"><div className="w-2 h-2 rounded-full bg-primary-foreground" /></div>
                  <span className="font-medium text-sm">{t}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-start justify-center p-6 md:p-10 bg-background overflow-y-auto">
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, delay: 0.1 }} className="w-full max-w-2xl py-6">
          <div className="text-center lg:text-left mb-8">
            <div className="lg:hidden w-14 h-14 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-xl shadow-primary/30"><Truck className="w-7 h-7 text-white" /></div>
            <h2 className="font-display text-3xl font-bold text-foreground tracking-tight">Criar Conta</h2>
            <p className="text-muted-foreground mt-2">Preencha seus dados para começar</p>
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">

            {/* Perfil */}
            <div className="bg-card p-6 rounded-3xl border border-border shadow-sm">
              <h3 className="font-display font-bold text-lg text-foreground mb-4">Qual é o seu perfil?</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {roles.map((role) => {
                  const isSelected = selectedRole === role.id;
                  const Icon = role.icon;
                  return (
                    <label key={role.id} className={cn("cursor-pointer flex flex-col items-start p-4 rounded-2xl border-2 transition-all duration-200 relative overflow-hidden group",
                      isSelected ? "border-primary bg-primary/5 shadow-md shadow-primary/10" : "border-border bg-card hover:border-primary/30 hover:bg-slate-50")}>
                      <input type="radio" value={role.id} {...form.register("role")} className="sr-only" />
                      <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center mb-2.5 transition-colors",
                        isSelected ? "bg-primary text-white" : "bg-slate-100 text-slate-500 group-hover:text-primary group-hover:bg-primary/10")}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className={cn("font-bold text-sm", isSelected ? "text-primary" : "text-foreground")}>{role.label}</span>
                      <span className="text-xs text-muted-foreground mt-0.5">{role.desc}</span>
                      {isSelected && <motion.div layoutId="role-border" className="absolute inset-0 border-2 border-primary rounded-2xl pointer-events-none" />}
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Dados Pessoais */}
            <div className="bg-card p-6 rounded-3xl border border-border shadow-sm">
              <h3 className="font-display font-bold text-lg text-foreground mb-4 flex items-center gap-2">
                <User className="w-5 h-5 text-primary" /> Dados Pessoais
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Field label="Nome Completo" required error={form.formState.errors.name?.message}>
                    <input type="text" {...form.register("name")} className={inp} placeholder="Seu nome completo" />
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <Field label="E-mail" required error={form.formState.errors.email?.message}>
                    <input type="email" {...form.register("email")} className={inp} placeholder="seu@email.com.br" />
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <Field label="Senha" required error={form.formState.errors.password?.message}>
                    <input type="password" {...form.register("password")} className={inp} placeholder="Mínimo 6 caracteres" />
                  </Field>
                </div>
                {/* Telefone com DDD separado */}
                <Field label="DDD">
                  <input type="text" {...form.register("ddd")} className={inp} placeholder="11" maxLength={3} />
                </Field>
                <Field label="Telefone">
                  <input type="tel" {...form.register("phone")} className={inp} placeholder="99999-9999" />
                </Field>
              </div>
            </div>

            {/* Seções Embarcador / Transportadora */}
            <AnimatePresence>
              {isEmpresa && (
                <motion.div key="empresa-fields" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={{ duration: 0.35 }} className="space-y-5">

                  {/* Dados da Empresa */}
                  <div className="bg-card p-6 rounded-3xl border border-border shadow-sm">
                    <h3 className="font-display font-bold text-lg text-foreground mb-1 flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-primary" />
                      {selectedRole === UserRole.embarcador ? "Dados da Empresa Embarcadora" : "Dados da Transportadora"}
                    </h3>
                    <p className="text-sm text-muted-foreground mb-5">
                      {selectedRole === UserRole.embarcador
                        ? "Informações da empresa que embarca as mercadorias."
                        : "Informações da empresa de transporte."}
                    </p>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <PhotoUpload
                          label="Logotipo da Empresa"
                          hint="PNG ou JPG, até 5MB"
                          icon={Building2}
                          value={form.watch("logoUrl")}
                          onChange={(url) => form.setValue("logoUrl", url)}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Field label="Razão Social / Nome da Empresa" required>
                          <input type="text" {...form.register("company")} className={inp} placeholder="Nome oficial da empresa" />
                        </Field>
                      </div>
                      <Field label="CNPJ" required>
                        <input type="text" {...form.register("cnpj")} className={inp} placeholder="00.000.000/0001-00" maxLength={18} />
                      </Field>
                      {selectedRole === UserRole.embarcador && (
                        <Field label="Segmento de Atuação">
                          <select {...form.register("segment")} className={sel}>
                            <option value="">Selecione o segmento</option>
                            {SEGMENTS.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </Field>
                      )}
                      <div className="sm:col-span-2">
                        <Field label={selectedRole === UserRole.embarcador ? "Nome do Responsável pela Cotação" : "Nome do Responsável pelas Negociações"} required>
                          <input type="text" {...form.register("responsibleName")} className={inp}
                            placeholder={selectedRole === UserRole.embarcador ? "Quem autoriza e acompanha as cotações" : "Quem negocia os fretes"} />
                        </Field>
                      </div>
                    </div>
                  </div>

                  {/* Endereço da Empresa */}
                  <div className="bg-card p-6 rounded-3xl border border-border shadow-sm">
                    <h3 className="font-display font-bold text-lg text-foreground mb-1 flex items-center gap-2">
                      <MapPin className="w-5 h-5 text-primary" /> Endereço da Empresa
                    </h3>
                    <p className="text-sm text-muted-foreground mb-5">Endereço principal de operações.</p>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="CEP">
                        <input type="text" {...form.register("zipCode")} className={inp} placeholder="00000-000" maxLength={9} />
                      </Field>
                      <div className="sm:col-span-2">
                        <Field label="Endereço">
                          <input type="text" {...form.register("address")} className={inp} placeholder="Rua, número, bairro" />
                        </Field>
                      </div>
                      <Field label="Cidade">
                        <input type="text" {...form.register("city")} className={inp} placeholder="Sua cidade" />
                      </Field>
                      <Field label="Estado">
                        <select {...form.register("state")} className={sel}>
                          <option value="">Selecione o estado</option>
                          {STATES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </Field>
                    </div>
                  </div>

                </motion.div>
              )}
            </AnimatePresence>

            {/* Seções Motorista */}
            <AnimatePresence>
              {isMotorista && (
                <motion.div key="motorista-fields" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={{ duration: 0.35 }} className="space-y-5">

                  {/* Fotos do Motorista */}
                  <div className="bg-card p-6 rounded-3xl border border-border shadow-sm">
                    <h3 className="font-display font-bold text-lg text-foreground mb-1 flex items-center gap-2"><Camera className="w-5 h-5 text-primary" /> Fotos</h3>
                    <p className="text-sm text-muted-foreground mb-5">Foto de perfil e foto do veículo para aumentar sua credibilidade.</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <PhotoUpload label="Foto de Perfil" hint="JPG ou PNG, até 5MB" icon={User} value={form.watch("profilePhotoUrl")} onChange={(url) => form.setValue("profilePhotoUrl", url)} />
                      <PhotoUpload label="Foto do Veículo" hint="Frente ou lateral" icon={Car} value={form.watch("vehiclePhotoUrl")} onChange={(url) => form.setValue("vehiclePhotoUrl", url)} />
                    </div>
                  </div>

                  {/* Documentos */}
                  <div className="bg-card p-6 rounded-3xl border border-border shadow-sm">
                    <h3 className="font-display font-bold text-lg text-foreground mb-1 flex items-center gap-2"><FileText className="w-5 h-5 text-primary" /> Documentos do Motorista</h3>
                    <p className="text-sm text-muted-foreground mb-5">Necessários para habilitação na plataforma.</p>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="Número da CNH" required>
                        <input type="text" {...form.register("cnh")} className={inp} placeholder="00000000000" maxLength={11} />
                      </Field>
                      <Field label="Categoria da CNH" required>
                        <select {...form.register("cnhCategory")} className={sel}>
                          <option value="">Selecione a categoria</option>
                          {CNH_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </Field>
                      <Field label="Validade da CNH" required>
                        <input type="date" {...form.register("cnhExpiry")} className={inp} />
                      </Field>
                      <Field label="Registro ANTT (RNTRC)">
                        <input type="text" {...form.register("antt")} className={inp} placeholder="Ex: 12345678" />
                      </Field>
                    </div>
                  </div>

                  {/* Endereço do Motorista */}
                  <div className="bg-card p-6 rounded-3xl border border-border shadow-sm">
                    <h3 className="font-display font-bold text-lg text-foreground mb-1 flex items-center gap-2"><MapPin className="w-5 h-5 text-primary" /> Endereço</h3>
                    <p className="text-sm text-muted-foreground mb-5">Seu endereço principal de operação.</p>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="CEP">
                        <input type="text" {...form.register("zipCode")} className={inp} placeholder="00000-000" maxLength={9} />
                      </Field>
                      <div className="sm:col-span-2">
                        <Field label="Endereço">
                          <input type="text" {...form.register("address")} className={inp} placeholder="Rua, número, bairro" />
                        </Field>
                      </div>
                      <Field label="Cidade">
                        <input type="text" {...form.register("city")} className={inp} placeholder="Sua cidade" />
                      </Field>
                      <Field label="Estado">
                        <select {...form.register("state")} className={sel}>
                          <option value="">Selecione o estado</option>
                          {STATES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </Field>
                    </div>
                  </div>

                  {/* Veículo */}
                  <div className="bg-card p-6 rounded-3xl border border-border shadow-sm">
                    <h3 className="font-display font-bold text-lg text-foreground mb-1 flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-primary" /> Dados do Veículo</h3>
                    <p className="text-sm text-muted-foreground mb-5">Informações do veículo utilizado para transporte.</p>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <Field label="Tipo de Veículo" required>
                          <select {...form.register("vehicleType")} className={sel}>
                            <option value="">Selecione o tipo</option>
                            {VEHICLE_TYPES.map(v => <option key={v} value={v}>{v}</option>)}
                          </select>
                        </Field>
                      </div>
                      <Field label="Marca"><input type="text" {...form.register("vehicleBrand")} className={inp} placeholder="Ex: Volvo, Scania" /></Field>
                      <Field label="Modelo"><input type="text" {...form.register("vehicleModel")} className={inp} placeholder="Ex: FH 460, R 450" /></Field>
                      <Field label="Ano de Fabricação"><input type="number" {...form.register("vehicleYear")} className={inp} placeholder="Ex: 2022" min={1990} max={new Date().getFullYear() + 1} /></Field>
                      <Field label="Placa" required>
                        <input type="text" {...form.register("vehiclePlate")} className={inp + " uppercase"} placeholder="ABC-1234 ou ABC1D23" maxLength={8}
                          onChange={e => form.setValue("vehiclePlate", e.target.value.toUpperCase())} />
                      </Field>
                    </div>
                  </div>

                </motion.div>
              )}
            </AnimatePresence>

            <Button type="submit" className="w-full h-14 text-lg rounded-xl shadow-lg shadow-primary/30" disabled={isPending}>
              {isPending ? <Loader2 className="w-6 h-6 animate-spin" /> : <><span>Criar Minha Conta</span><ArrowRight className="w-5 h-5 ml-2" /></>}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-muted-foreground font-medium">
              Já tem uma conta?{" "}
              <Link href="/login"><span className="font-semibold text-primary hover:text-primary/80 transition-colors cursor-pointer">Faça login</span></Link>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
