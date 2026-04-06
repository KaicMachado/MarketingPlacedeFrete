import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft, ArrowRight, Loader2, Save, PackageSearch,
  MapPin, DollarSign, AlignLeft, Image, Upload, Truck,
  Zap, Calendar, ShieldCheck, ScanLine,
} from "lucide-react";
import { getAuthOptions } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { cn } from "@/lib/utils";

// ─── Tipos de Veículo ────────────────────────────────────────────────────────
const VEHICLE_TYPES = [
  { value: "vuc",         label: "VUC" },
  { value: "3/4",         label: "3/4 (Caminhão leve)" },
  { value: "toco",        label: "Toco (2 eixos)" },
  { value: "truck",       label: "Truck (3 eixos)" },
  { value: "van",         label: "Van / Furgão" },
  { value: "semi",        label: "Carreta Simples" },
  { value: "bitruck",     label: "Bi-Truck (4 eixos)" },
  { value: "bitrem",      label: "Bi-Trem (7 eixos)" },
  { value: "rodotrem",    label: "Rodo-Trem (9 eixos)" },
  { value: "treminhao",   label: "Treminhão" },
  { value: "utilitario",  label: "Utilitário" },
  { value: "any",         label: "Qualquer veículo" },
];

// ─── Tipos de Carroceria ─────────────────────────────────────────────────────
const BODY_TYPES = [
  { value: "bau_fechado",      label: "Baú Fechado" },
  { value: "bau_frigorifico",  label: "Baú Frigorífico / Refrigerado" },
  { value: "bau_seco",         label: "Baú Seco" },
  { value: "sider",            label: "Sider (Lona Corrida)" },
  { value: "graneleiro",       label: "Graneleiro" },
  { value: "cacamba",          label: "Caçamba Basculante" },
  { value: "plataforma",       label: "Plataforma / Prancha" },
  { value: "grade_baixa",      label: "Grade Baixa" },
  { value: "cegonha",          label: "Cegonha / Veicular" },
  { value: "tanque",           label: "Tanque / Cisterna" },
  { value: "porta_container",  label: "Porta-Container" },
  { value: "pipa",             label: "Pipa / Carga Líquida" },
  { value: "betoneira",        label: "Betoneira" },
  { value: "florestal",        label: "Florestal / Madeireira" },
  { value: "munck",            label: "Munck / Guindaste" },
  { value: "coletor",          label: "Coletor de Lixo" },
  { value: "furgao",           label: "Furgão / Baú Van" },
  { value: "aberto",           label: "Carroceria Aberta" },
];

// ─── Cidades brasileiras para autocomplete ───────────────────────────────────
const BR_CITIES = [
  "São Paulo - SP","Rio de Janeiro - RJ","Belo Horizonte - MG","Salvador - BA",
  "Fortaleza - CE","Curitiba - PR","Manaus - AM","Recife - PE","Porto Alegre - RS",
  "Belém - PA","Goiânia - GO","Guarulhos - SP","Campinas - SP","São Luís - MA",
  "Maceió - AL","Natal - RN","Teresina - PI","Campo Grande - MS","João Pessoa - PB",
  "Osasco - SP","Santo André - SP","São Bernardo do Campo - SP","Jaboatão dos Guararapes - PE",
  "Ribeirão Preto - SP","Uberlândia - MG","Sorocaba - SP","Contagem - MG","Aracaju - SE",
  "Feira de Santana - BA","Cuiabá - MT","Joinville - SC","Aparecida de Goiânia - GO",
  "Londrina - PR","Juiz de Fora - MG","Ananindeua - PA","Niterói - RJ","Belford Roxo - RJ",
  "Porto Velho - RO","Serra - ES","Caxias do Sul - RS","Macapá - AP","Mogi das Cruzes - SP",
  "Florianópolis - SC","Santos - SP","Duque de Caxias - RJ","Mauá - SP","São José dos Campos - SP",
  "Vila Velha - ES","Betim - MG","Carapicuíba - SP","Nova Iguaçu - RJ","Boa Vista - RR",
  "Rio Branco - AC","São João de Meriti - RJ","Natal - RN","Franca - SP","São José do Rio Preto - SP",
  "Olinda - PE","Marília - SP","Limeira - SP","Diadema - SP","Piracicaba - SP",
  "Maringá - PR","Montes Claros - MG","Campina Grande - PB","Bauru - SP","Pelotas - RS",
  "Blumenau - SC","Vitória - ES","Palmas - TO","Caruaru - PE","Anápolis - GO",
  "Caucaia - CE","Cascavel - PR","São Carlos - SP","Ribeirão das Neves - MG","Canoas - RS",
  "Betim - MG","Macaé - RJ","Jundiaí - SP","Imperatriz - MA","Ponta Grossa - PR",
  "Barueri - SP","Itaquaquecetuba - SP","Foz do Iguaçu - PR","São Vicente - SP","Volta Redonda - RJ",
  "Uberaba - MG","Guarujá - SP","Mossoró - RN","Itabira - MG","Rondonópolis - MT",
  "Itajaí - SC","Crato - CE","Santa Maria - RS","Marabá - PA","Juazeiro do Norte - CE",
  "Sobral - CE","Pinhais - PR","Mogi Guaçu - SP","Araçatuba - SP","Presidente Prudente - SP",
  "São Gonçalo - RJ","Taubaté - SP","Sumaré - SP","Feira de Santana - BA","Petrolina - PE",
  "Juazeiro - BA","Camaçari - BA","Colombo - PR","Novo Hamburgo - RS","São Leopoldo - RS",
  "Americana - SP","Itaúna - MG","Sete Lagoas - MG","Divinópolis - MG","Ipatinga - MG",
  "Governador Valadares - MG","Ubá - MG","Abaetetuba - PA","Santarém - PA","Altamira - PA",
  "Cáceres - MT","Sinop - MT","Tangará da Serra - MT","Sorriso - MT","Várzea Grande - MT",
  "Itumbiara - GO","Rio Verde - GO","Jataí - GO","Catalão - GO","Luziânia - GO",
  "Valparaíso de Goiás - GO","Novo Gama - GO","Senador Canedo - GO","Trindade - GO",
  "Dourados - MS","Três Lagoas - MS","Corumbá - MS","Naviraí - MS","Ponta Porã - MS",
  "Macapá - AP","Santana - AP","Laranjal do Jari - AP","Oiapoque - AP",
  "Cruzeiro do Sul - AC","Sena Madureira - AC","Tarauacá - AC","Feijó - AC",
  "Parintins - AM","Itacoatiara - AM","Maués - AM","Tefé - AM","Coari - AM",
];

// ─── Zod schema ──────────────────────────────────────────────────────────────
const cargoSchema = z.object({
  title: z.string().min(5, "O título deve ser descritivo"),
  origin: z.string().min(3, "Origem obrigatória"),
  destination: z.string().min(3, "Destino obrigatório"),
  weight: z.coerce.number().min(1, "Peso obrigatório (kg)"),
  vehicleType: z.string().optional(),
  bodyType: z.string().optional(),
  isUrgent: z.boolean().optional(),
  isTrackable: z.boolean().optional(),
  freightNegotiable: z.boolean().optional(),
  value: z.coerce.number().optional(),
  cargoValue: z.coerce.number().min(0).optional(),
  suggestedFreightValue: z.coerce.number().min(0).optional(),
  pickupDate: z.string().optional(),
  deliveryDate: z.string().optional(),
  description: z.string().optional(),
});

type CargoForm = z.infer<typeof cargoSchema>;

// ─── Autocomplete input ───────────────────────────────────────────────────────
function CityInput({
  label, placeholder, value, onChange, error,
}: {
  label: string; placeholder: string; value: string;
  onChange: (v: string) => void; error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const filtered = query.length >= 2
    ? BR_CITIES.filter(c => c.toLowerCase().includes(query.toLowerCase())).slice(0, 8)
    : [];

  const handleSelect = (city: string) => {
    setQuery(city);
    onChange(city);
    setOpen(false);
  };

  return (
    <div className="relative">
      <label className="block text-sm font-bold text-foreground mb-2">{label}</label>
      <input
        value={query}
        onChange={e => { setQuery(e.target.value); onChange(e.target.value); setOpen(true); }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onFocus={() => query.length >= 2 && setOpen(true)}
        className="w-full px-5 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white text-base font-medium placeholder:font-normal"
        placeholder={placeholder}
        autoComplete="off"
      />
      {open && filtered.length > 0 && (
        <ul className="absolute z-50 w-full mt-1 bg-white border border-border rounded-xl shadow-xl overflow-hidden max-h-56 overflow-y-auto">
          {filtered.map(city => (
            <li
              key={city}
              onMouseDown={() => handleSelect(city)}
              className="px-4 py-3 text-sm font-medium cursor-pointer hover:bg-primary/5 hover:text-primary flex items-center gap-2 border-b border-border/30 last:border-0"
            >
              <MapPin className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              {city}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="text-destructive text-sm mt-2 font-medium">{error}</p>}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function CreateCargo() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { token } = useAuth();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const form = useForm<CargoForm>({ resolver: zodResolver(cargoSchema) });
  const watchUrgent        = form.watch("isUrgent");
  const watchTrackable     = form.watch("isTrackable");
  const watchNegotiable    = form.watch("freightNegotiable");
  const watchVehicle       = form.watch("vehicleType");
  const watchBodyType      = form.watch("bodyType");
  const watchOrigin        = form.watch("origin") ?? "";
  const watchDestination   = form.watch("destination") ?? "";

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "Arquivo muito grande", description: "Máximo 5MB permitido.", variant: "destructive" });
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch("/api/upload/image", {
        method: "POST",
        headers: getAuthOptions(token).headers,
        body: formData,
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data.url ?? null;
    } catch { return null; }
  };

  const onSubmit = async (data: CargoForm) => {
    if (!watchNegotiable && (!data.value || data.value < 1)) {
      form.setError("value", { message: "Informe o valor ou marque Frete a Combinar" });
      return;
    }
    setIsPending(true);
    try {
      let imageUrl: string | null = null;
      if (imageFile) imageUrl = await uploadImage(imageFile);

      const res = await fetch("/api/cargos", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthOptions(token).headers },
        body: JSON.stringify({
          ...data,
          value: watchNegotiable ? 0 : Number(data.value ?? 0),
          imageUrl,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Erro ao publicar carga");
      }

      toast({ title: "Carga publicada!", description: "Sua oferta já está visível para os transportadores." });
      setLocation("/my-cargos");
    } catch (err: any) {
      toast({ title: "Erro ao publicar", description: err.message, variant: "destructive" });
    } finally {
      setIsPending(false);
    }
  };

  const sectionHeader = (color: string, Icon: any, title: string) => (
    <div className={cn("px-6 py-4 border-b border-border/40 flex items-center gap-3", color)}>
      <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center", color.replace("bg-slate-50/80", "bg-blue-100"))}>
        <Icon className="w-5 h-5" />
      </div>
      <h2 className="text-xl font-display font-bold text-foreground">{title}</h2>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/my-cargos">
          <Button variant="outline" size="icon" className="rounded-xl bg-white shadow-sm border-slate-200 hover:bg-slate-50 hover:text-primary">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-foreground">Publicar Nova Carga</h1>
          <p className="text-muted-foreground mt-1 text-lg">Forneça as informações precisas para atrair bons transportadores.</p>
        </div>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">

        {/* ── Seção 1: Informações da Carga ─────────────────────────────── */}
        <Card className="rounded-3xl border-border/60 shadow-sm overflow-hidden">
          <div className="bg-slate-50/80 px-6 py-4 border-b border-border/40 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <PackageSearch className="w-5 h-5 text-blue-600" />
            </div>
            <h2 className="text-xl font-display font-bold text-foreground">Informações da Carga</h2>
          </div>
          <CardContent className="p-6 sm:p-8 space-y-6">

            {/* Título */}
            <div>
              <label className="block text-sm font-bold text-foreground mb-2">Título do Frete</label>
              <input
                {...form.register("title")}
                className="w-full px-5 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white text-base font-medium placeholder:font-normal"
                placeholder="Ex: Carga Paletizada, Cimento em Sacos, Bobinas de Aço..."
              />
              {form.formState.errors.title && <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.title.message}</p>}
            </div>

            {/* Peso + Urgência */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-foreground mb-2">Peso Bruto Estimado (kg)</label>
                <input
                  type="number"
                  {...form.register("weight")}
                  className="w-full px-5 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white text-base font-medium placeholder:font-normal"
                  placeholder="Ex: 12000"
                />
                {form.formState.errors.weight && <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.weight.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-500" />
                  Urgência
                </label>
                <button
                  type="button"
                  onClick={() => form.setValue("isUrgent", !watchUrgent)}
                  className={cn(
                    "w-full px-5 py-4 rounded-xl border-2 font-bold text-sm transition-all flex items-center gap-3",
                    watchUrgent
                      ? "border-amber-400 bg-amber-50 text-amber-700"
                      : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300"
                  )}
                >
                  <Zap className={cn("w-5 h-5", watchUrgent ? "text-amber-500 fill-amber-500" : "text-slate-300")} />
                  {watchUrgent ? "Marcado como Urgente" : "Marcar como Urgente"}
                </button>
              </div>
            </div>

            {/* Tipo de Veículo */}
            <div>
              <label className="block text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                <Truck className="w-4 h-4 text-slate-400" />
                Tipo de Veículo Necessário
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {VEHICLE_TYPES.map((vt) => (
                  <button
                    key={vt.value}
                    type="button"
                    onClick={() => form.setValue("vehicleType", vt.value === watchVehicle ? undefined : vt.value)}
                    className={cn(
                      "px-3 py-2.5 rounded-xl border text-xs font-bold transition-all",
                      watchVehicle === vt.value
                        ? "border-primary bg-primary text-primary-foreground shadow-md"
                        : "border-slate-200 bg-white text-slate-600 hover:border-primary/40 hover:text-primary"
                    )}
                  >
                    {vt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tipo de Carroceria */}
            <div>
              <label className="block text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                <Truck className="w-4 h-4 text-orange-400" />
                Tipos de Carrocerias
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 gap-2">
                {BODY_TYPES.map((bt) => (
                  <button
                    key={bt.value}
                    type="button"
                    onClick={() => form.setValue("bodyType", bt.value === watchBodyType ? undefined : bt.value)}
                    className={cn(
                      "px-3 py-2.5 rounded-xl border text-xs font-bold transition-all text-left",
                      watchBodyType === bt.value
                        ? "border-orange-400 bg-orange-50 text-orange-700 shadow-md"
                        : "border-slate-200 bg-white text-slate-600 hover:border-orange-300 hover:text-orange-600"
                    )}
                  >
                    {bt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Carga Rastreável */}
            <div>
              <label className="block text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                <ScanLine className="w-4 h-4 text-blue-500" />
                Carga Rastreável
              </label>
              <div className="flex gap-3">
                {[
                  { v: true,  label: "Sim, exijo rastreamento" },
                  { v: false, label: "Não obrigatório" },
                ].map(opt => (
                  <button
                    key={String(opt.v)}
                    type="button"
                    onClick={() => form.setValue("isTrackable", opt.v)}
                    className={cn(
                      "flex-1 px-4 py-3 rounded-xl border-2 text-sm font-bold transition-all flex items-center justify-center gap-2",
                      watchTrackable === opt.v
                        ? (opt.v ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-400 bg-slate-100 text-slate-600")
                        : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                    )}
                  >
                    {opt.v && <ShieldCheck className="w-4 h-4" />}
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

          </CardContent>
        </Card>

        {/* ── Seção 2: Rota ──────────────────────────────────────────────── */}
        <Card className="rounded-3xl border-border/60 shadow-sm overflow-hidden">
          <div className="bg-slate-50/80 px-6 py-4 border-b border-border/40 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-emerald-600" />
            </div>
            <h2 className="text-xl font-display font-bold text-foreground">Rota</h2>
          </div>
          <CardContent className="p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative">
              <div className="hidden md:flex absolute top-[52px] left-1/2 -translate-x-1/2 w-8 h-8 bg-white border border-slate-200 rounded-full items-center justify-center text-slate-400 shadow-sm z-10">
                <ArrowRight className="w-4 h-4" />
              </div>
              <CityInput
                label="Origem (Local de Coleta)"
                placeholder="Digite a cidade..."
                value={watchOrigin}
                onChange={(v) => form.setValue("origin", v)}
                error={form.formState.errors.origin?.message}
              />
              <CityInput
                label="Destino (Local de Entrega)"
                placeholder="Digite a cidade..."
                value={watchDestination}
                onChange={(v) => form.setValue("destination", v)}
                error={form.formState.errors.destination?.message}
              />
            </div>

            {/* Datas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div>
                <label className="block text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-500" />
                  Data de Coleta
                </label>
                <input
                  type="date"
                  {...form.register("pickupDate")}
                  className="w-full px-5 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white text-base font-medium"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-500" />
                  Data de Entrega
                </label>
                <input
                  type="date"
                  {...form.register("deliveryDate")}
                  className="w-full px-5 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white text-base font-medium"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ── Seção 3: Financeiro ────────────────────────────────────────── */}
        <Card className="rounded-3xl border-border/60 shadow-sm overflow-hidden">
          <div className="bg-slate-50/80 px-6 py-4 border-b border-border/40 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-100 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-indigo-600" />
            </div>
            <h2 className="text-xl font-display font-bold text-foreground">Financeiro</h2>
          </div>
          <CardContent className="p-6 sm:p-8 space-y-6">

            {/* Toggle: valor fixo ou a combinar */}
            <div>
              <label className="block text-sm font-bold text-foreground mb-3">Tipo de Frete</label>
              <div className="flex gap-3 mb-5">
                <button
                  type="button"
                  onClick={() => form.setValue("freightNegotiable", false)}
                  className={cn(
                    "flex-1 px-4 py-3 rounded-xl border-2 text-sm font-bold transition-all",
                    !watchNegotiable
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                  )}
                >
                  💰 Valor do Frete
                </button>
                <button
                  type="button"
                  onClick={() => form.setValue("freightNegotiable", true)}
                  className={cn(
                    "flex-1 px-4 py-3 rounded-xl border-2 text-sm font-bold transition-all",
                    watchNegotiable
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                  )}
                >
                  🤝 Frete a Combinar
                </button>
              </div>

              {!watchNegotiable ? (
                <div>
                  <label className="block text-sm font-semibold text-slate-500 mb-2">Valor em R$</label>
                  <div className="relative max-w-md">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <span className="text-slate-500 font-bold">R$</span>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      {...form.register("value")}
                      className="w-full pl-12 pr-5 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white text-xl font-bold"
                      placeholder="0,00"
                    />
                  </div>
                  {form.formState.errors.value && <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.value.message}</p>}
                </div>
              ) : (
                <div className="flex items-center gap-3 px-5 py-4 rounded-xl bg-emerald-50 border border-emerald-200 max-w-md">
                  <span className="text-2xl">🤝</span>
                  <div>
                    <p className="font-bold text-emerald-700">Frete a Combinar</p>
                    <p className="text-xs text-emerald-600">Os transportadores vão enviar propostas com seus valores.</p>
                  </div>
                </div>
              )}
            </div>

            {/* Valor da Carga + Valor Sugerido do Frete */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-500" />
                  Valor da Carga (Opcional)
                </label>
                <p className="text-xs text-muted-foreground mb-2">Valor declarado das mercadorias transportadas</p>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="text-slate-500 font-bold text-sm">R$</span>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    {...form.register("cargoValue")}
                    className="w-full pl-12 pr-4 py-4 rounded-xl border border-input focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all bg-slate-50 focus:bg-white text-base font-semibold"
                    placeholder="0,00"
                  />
                </div>
                {form.formState.errors.cargoValue && (
                  <p className="text-destructive text-sm mt-1 font-medium">{form.formState.errors.cargoValue.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-blue-500" />
                  Valor Sugerido do Frete (Opcional)
                </label>
                <p className="text-xs text-muted-foreground mb-2">Referência baseada em cálculo ou tabela ANTT</p>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="text-slate-500 font-bold text-sm">R$</span>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    {...form.register("suggestedFreightValue")}
                    className="w-full pl-12 pr-4 py-4 rounded-xl border border-input focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-slate-50 focus:bg-white text-base font-semibold"
                    placeholder="0,00"
                  />
                </div>
                {form.formState.errors.suggestedFreightValue && (
                  <p className="text-destructive text-sm mt-1 font-medium">{form.formState.errors.suggestedFreightValue.message}</p>
                )}
              </div>
            </div>

            {/* Descrição */}
            <div>
              <label className="flex items-center gap-2 text-sm font-bold text-foreground mb-2">
                <AlignLeft className="w-4 h-4 text-slate-400" />
                Descrição / Observações (Opcional)
              </label>
              <textarea
                {...form.register("description")}
                rows={4}
                className="w-full px-5 py-4 rounded-xl border border-input focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-slate-50 focus:bg-white resize-none text-base"
                placeholder="Cuidados especiais, horários de coleta/entrega, tipo de embalagem, temperatura necessária..."
              />
            </div>
          </CardContent>
        </Card>

        {/* ── Seção 4: Foto ──────────────────────────────────────────────── */}
        <Card className="rounded-3xl border-border/60 shadow-sm overflow-hidden">
          <div className="bg-slate-50/80 px-6 py-4 border-b border-border/40 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center">
              <Image className="w-5 h-5 text-purple-600" />
            </div>
            <h2 className="text-xl font-display font-bold text-foreground">Foto da Carga (Opcional)</h2>
          </div>
          <CardContent className="p-6 sm:p-8">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
            {imagePreview ? (
              <div className="space-y-4">
                <img src={imagePreview} alt="Preview" className="w-full max-w-md rounded-2xl object-cover max-h-56 border border-border" />
                <Button type="button" variant="outline" onClick={() => { setImageFile(null); setImagePreview(null); }}>
                  Remover foto
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full border-2 border-dashed border-border rounded-2xl p-10 flex flex-col items-center gap-3 text-muted-foreground hover:border-primary/50 hover:text-primary transition-all cursor-pointer"
              >
                <Upload className="w-8 h-8" />
                <span className="font-medium">Clique para enviar uma foto da carga</span>
                <span className="text-sm">PNG, JPG até 5MB</span>
              </button>
            )}
          </CardContent>
        </Card>

        <div className="pt-4 pb-12 flex justify-end">
          <Button type="submit" size="lg" className="h-14 px-10 text-lg rounded-2xl shadow-xl shadow-primary/30" disabled={isPending}>
            {isPending ? <Loader2 className="w-6 h-6 mr-2 animate-spin" /> : <Save className="w-6 h-6 mr-2" />}
            Publicar Carga no Marketplace
          </Button>
        </div>
      </form>
    </div>
  );
}
