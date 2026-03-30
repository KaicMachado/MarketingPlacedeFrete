import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import {
  Printer, Send, ArrowLeft, Truck, MapPin, Package, Scale,
  Building2, User, Phone, Mail, FileText, CheckCircle2,
  Calendar, Clock, DollarSign, ShieldCheck, BadgeCheck,
  Fuel, Receipt, AlertTriangle, ChevronDown, ChevronUp,
  Edit3, Save, X, Copy, Check, TrendingUp,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";

export interface ProposalData {
  origin: string;
  destination: string;
  distanceKm: number;
  vehicleType: string;
  cargoType: string;
  weightKg: number;
  totalGross: number;
  suggestedPrice: number;
  anttMinimum: number;
  anttCostPerKm?: number;
  anttFaixa?: string;
  tollValue: number;
  dieselCost?: number;
  totalAdditional?: number;
  totalTaxes?: number;
  icmsRate?: number;
  icmsValue?: number;
  profitMarginPercent?: number;
  label?: string;
  createdAt?: string;
  result?: Record<string, unknown>;
  carrierName?: string;
  carrierEmail?: string;
  carrierPhone?: string;
  carrierCnpj?: string;
  carrierLogoUrl?: string;
  carrierAddress?: string;
}

const STORAGE_KEY = "freteras_proposta";

const fmtCurrency = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);
const fmtNumber = (v: number, d = 2) =>
  new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v || 0);

function Input({ value, onChange, placeholder, className = "" }: {
  value: string; onChange: (v: string) => void; placeholder?: string; className?: string;
}) {
  return (
    <input
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      className={cn(
        "w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition placeholder:text-gray-400",
        className
      )}
    />
  );
}

function Textarea({ value, onChange, placeholder, rows = 3 }: {
  value: string; onChange: (v: string) => void; placeholder?: string; rows?: number;
}) {
  return (
    <textarea
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition resize-none placeholder:text-gray-400"
    />
  );
}

function Section({ title, icon: Icon, children, accent = "blue" }: {
  title: string; icon: React.ElementType; children: React.ReactNode; accent?: string;
}) {
  const colors: Record<string, string> = {
    blue: "bg-blue-50 border-blue-200 text-blue-700",
    green: "bg-emerald-50 border-emerald-200 text-emerald-700",
    amber: "bg-amber-50 border-amber-200 text-amber-700",
    purple: "bg-purple-50 border-purple-200 text-purple-700",
    gray: "bg-gray-50 border-gray-200 text-gray-700",
  };
  return (
    <div className="rounded-2xl border border-gray-100 overflow-hidden shadow-sm print:shadow-none print:border-gray-200">
      <div className={cn("flex items-center gap-2 px-4 py-2.5 border-b text-xs font-bold uppercase tracking-widest", colors[accent] ?? colors.blue)}>
        <Icon className="w-3.5 h-3.5 shrink-0" />
        {title}
      </div>
      <div className="p-4 bg-white">{children}</div>
    </div>
  );
}

function Row({ label, value, bold, green, amber, red, big }: {
  label: string; value: string; bold?: boolean; green?: boolean; amber?: boolean; red?: boolean; big?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
      <span className="text-xs text-gray-500">{label}</span>
      <span className={cn(
        "text-xs tabular-nums",
        bold && "font-bold",
        big && "text-base font-bold",
        green && "text-emerald-700",
        amber && "text-amber-600",
        red && "text-red-600",
      )}>{value}</span>
    </div>
  );
}

const PAYMENT_METHODS = [
  { id: "pix", label: "PIX", icon: "⚡", desc: "Transferência instantânea" },
  { id: "boleto", label: "Boleto", icon: "📄", desc: "Vencimento em 3 dias úteis" },
  { id: "transferencia", label: "Transferência", icon: "🏦", desc: "TED/DOC bancário" },
  { id: "prazo", label: "A Prazo", icon: "📅", desc: "Negociar condições" },
];

export default function Proposta() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [data, setData] = useState<ProposalData | null>(null);
  const [notFound, setNotFound] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const [clientName, setClientName] = useState("");
  const [clientCnpj, setClientCnpj] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientAddress, setClientAddress] = useState("");

  const [notes, setNotes] = useState("");
  const [validity, setValidity] = useState("7");
  const [selectedPayments, setSelectedPayments] = useState<string[]>(["pix", "transferencia"]);
  const [customPaymentTerms, setCustomPaymentTerms] = useState("50% no carregamento + 50% na entrega");

  const [editingCarrier, setEditingCarrier] = useState(false);
  const [carrierName, setCarrierName] = useState("");
  const [carrierPhone, setCarrierPhone] = useState("");
  const [carrierEmail, setCarrierEmail] = useState("");
  const [carrierCnpj, setCarrierCnpj] = useState("");
  const [carrierAddress, setCarrierAddress] = useState("");
  const [carrierLogoUrl, setCarrierLogoUrl] = useState("");

  const [copied, setCopied] = useState(false);
  const [showPricingDetail, setShowPricingDetail] = useState(false);

  const proposalNumber = useRef(
    "PROP-" + Date.now().toString(36).toUpperCase().slice(-6) + "-" + Math.random().toString(36).slice(2, 5).toUpperCase()
  ).current;

  const today = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  const validUntil = new Date(Date.now() + Number(validity) * 86_400_000)
    .toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) { setNotFound(true); return; }
    try {
      const parsed: ProposalData = JSON.parse(raw);
      setData(parsed);
      setCarrierName(parsed.carrierName ?? user?.name ?? "");
      setCarrierPhone(parsed.carrierPhone ?? user?.phone ?? "");
      setCarrierEmail(parsed.carrierEmail ?? user?.email ?? "");
      setCarrierCnpj(parsed.carrierCnpj ?? user?.cnpj ?? "");
      setCarrierAddress(parsed.carrierAddress ?? user?.address ?? "");
      setCarrierLogoUrl(parsed.carrierLogoUrl ?? user?.logoUrl ?? "");
    } catch {
      setNotFound(true);
    }
  }, [user]);

  function togglePayment(id: string) {
    setSelectedPayments(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  }

  function handlePrint() {
    window.print();
  }

  function handleCopyLink() {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center max-w-sm shadow-sm">
          <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h2 className="font-bold text-lg text-gray-800 mb-2">Proposta não encontrada</h2>
          <p className="text-sm text-gray-500 mb-6">Abra a calculadora de frete e clique em "Criar Proposta" para gerar uma nova.</p>
          <button onClick={() => navigate("/calculadora-frete")}
            className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-5 py-2.5 text-sm font-semibold transition">
            Ir para Calculadora
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const anttOk = data.suggestedPrice >= data.anttMinimum;

  return (
    <div className="min-h-screen bg-gray-100 print:bg-white">

      {/* ── Barra de ações (não imprime) ── */}
      <div className="print:hidden sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={() => navigate("/calculadora-frete")}
            className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition font-medium">
            <ArrowLeft className="w-4 h-4" /> Voltar
          </button>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-gray-400 font-medium">Proposta de Frete</p>
            <p className="text-sm font-bold text-gray-800 truncate">{data.origin} → {data.destination}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleCopyLink}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition">
              {copied ? <><Check className="w-4 h-4 text-emerald-600" /> Copiado!</> : <><Copy className="w-4 h-4" /> Copiar link</>}
            </button>
            <button onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition shadow-sm">
              <Printer className="w-4 h-4" />
              Imprimir / PDF
            </button>
          </div>
        </div>
      </div>

      {/* ── Documento ── */}
      <div ref={printRef} className="max-w-5xl mx-auto px-4 py-8 print:p-0 print:max-w-none">
        <div className="bg-white rounded-3xl shadow-lg border border-gray-100 overflow-hidden print:shadow-none print:rounded-none print:border-0">

          {/* ══ CABEÇALHO / HEADER ══ */}
          <div className="bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-700 p-8 text-white print:p-6">
            <div className="flex items-start justify-between gap-6">

              {/* Logo + info transportadora */}
              <div className="flex items-start gap-4 flex-1 min-w-0">
                {carrierLogoUrl ? (
                  <img src={carrierLogoUrl} alt={carrierName}
                    className="w-16 h-16 rounded-2xl object-cover bg-white/20 border-2 border-white/30 shrink-0" />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-white/20 border-2 border-white/30 flex items-center justify-center shrink-0">
                    <Truck className="w-8 h-8 text-white/80" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-blue-200 uppercase tracking-widest mb-0.5">Proposta Comercial de Frete</p>
                  <h1 className="text-2xl font-bold text-white leading-tight truncate">{carrierName || "Transportadora"}</h1>
                  {carrierCnpj && <p className="text-sm text-blue-200 mt-0.5">CNPJ: {carrierCnpj}</p>}
                  <div className="flex flex-wrap gap-3 mt-2 text-xs text-blue-100">
                    {carrierPhone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{carrierPhone}</span>}
                    {carrierEmail && <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{carrierEmail}</span>}
                    {carrierAddress && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{carrierAddress}</span>}
                  </div>
                  {/* Editar dados da transportadora */}
                  <button onClick={() => setEditingCarrier(v => !v)}
                    className="print:hidden mt-2 flex items-center gap-1 text-[10px] font-semibold text-blue-200 hover:text-white transition">
                    <Edit3 className="w-3 h-3" />
                    {editingCarrier ? "Fechar edição" : "Editar dados"}
                  </button>
                </div>
              </div>

              {/* Número e data */}
              <div className="text-right shrink-0">
                <div className="bg-white/10 border border-white/20 rounded-2xl px-4 py-3 backdrop-blur-sm">
                  <p className="text-[10px] text-blue-200 font-semibold uppercase tracking-widest">Nº da Proposta</p>
                  <p className="text-lg font-bold text-white font-mono mt-0.5">{proposalNumber}</p>
                  <p className="text-xs text-blue-200 mt-1.5 flex items-center justify-end gap-1">
                    <Calendar className="w-3 h-3" /> Emitida em {today}
                  </p>
                  <p className="text-xs text-blue-200 mt-0.5 flex items-center justify-end gap-1">
                    <Clock className="w-3 h-3" /> Válida por {validity} dias
                  </p>
                  <p className="text-[10px] text-blue-300 mt-1">Até {validUntil}</p>
                </div>
              </div>
            </div>

            {/* Formulário editar transportadora */}
            {editingCarrier && (
              <div className="print:hidden mt-5 pt-5 border-t border-white/20 grid grid-cols-2 gap-3">
                <div><p className="text-xs text-blue-200 mb-1">Nome / Razão Social</p>
                  <Input value={carrierName} onChange={setCarrierName} placeholder="Nome da transportadora" className="bg-white/20 border-white/30 text-white placeholder:text-white/50" /></div>
                <div><p className="text-xs text-blue-200 mb-1">CNPJ</p>
                  <Input value={carrierCnpj} onChange={setCarrierCnpj} placeholder="00.000.000/0001-00" className="bg-white/20 border-white/30 text-white placeholder:text-white/50" /></div>
                <div><p className="text-xs text-blue-200 mb-1">Telefone</p>
                  <Input value={carrierPhone} onChange={setCarrierPhone} placeholder="(11) 99999-9999" className="bg-white/20 border-white/30 text-white placeholder:text-white/50" /></div>
                <div><p className="text-xs text-blue-200 mb-1">E-mail</p>
                  <Input value={carrierEmail} onChange={setCarrierEmail} placeholder="contato@transportadora.com.br" className="bg-white/20 border-white/30 text-white placeholder:text-white/50" /></div>
                <div className="col-span-2"><p className="text-xs text-blue-200 mb-1">Endereço</p>
                  <Input value={carrierAddress} onChange={setCarrierAddress} placeholder="Rua, nº - Cidade/UF" className="bg-white/20 border-white/30 text-white placeholder:text-white/50" /></div>
                <div className="col-span-2"><p className="text-xs text-blue-200 mb-1">URL do Logo</p>
                  <Input value={carrierLogoUrl} onChange={setCarrierLogoUrl} placeholder="https://..." className="bg-white/20 border-white/30 text-white placeholder:text-white/50" /></div>
                <div className="col-span-2"><p className="text-xs text-blue-200 mb-1">Validade da proposta (dias)</p>
                  <Input value={validity} onChange={setValidity} placeholder="7" className="bg-white/20 border-white/30 text-white placeholder:text-white/50 w-32" /></div>
              </div>
            )}
          </div>

          {/* ══ CORPO DO DOCUMENTO ══ */}
          <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-5 print:grid-cols-2 print:p-5">

            {/* ── Dados do Cliente ── */}
            <Section title="Dados do Cliente / Embarcador" icon={User} accent="purple">
              <div className="grid grid-cols-1 gap-3 print:hidden">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Nome / Razão Social *</p>
                  <Input value={clientName} onChange={setClientName} placeholder="Nome do cliente ou empresa" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">CNPJ / CPF</p>
                    <Input value={clientCnpj} onChange={setClientCnpj} placeholder="00.000.000/0001-00" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Telefone</p>
                    <Input value={clientPhone} onChange={setClientPhone} placeholder="(11) 99999-9999" />
                  </div>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">E-mail</p>
                  <Input value={clientEmail} onChange={setClientEmail} placeholder="cliente@empresa.com.br" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Endereço de Coleta</p>
                  <Input value={clientAddress} onChange={setClientAddress} placeholder="Rua, nº - Cidade/UF" />
                </div>
              </div>
              {/* Versão para impressão */}
              <div className="hidden print:block space-y-2">
                <Row label="Cliente" value={clientName || "—"} bold />
                <Row label="CNPJ / CPF" value={clientCnpj || "—"} />
                <Row label="Telefone" value={clientPhone || "—"} />
                <Row label="E-mail" value={clientEmail || "—"} />
                <Row label="Endereço de Coleta" value={clientAddress || "—"} />
              </div>
            </Section>

            {/* ── Dados da Rota ── */}
            <Section title="Dados da Rota" icon={MapPin} accent="blue">
              <Row label="Origem" value={data.origin} bold />
              <Row label="Destino" value={data.destination} bold />
              <Row label="Distância" value={`${fmtNumber(data.distanceKm, 0)} km`} />
              <Row label="Tipo de Veículo" value={data.vehicleType} />
              <Row label="Tipo de Carga" value={data.cargoType} />
              <Row label="Peso da Carga" value={`${fmtNumber(data.weightKg, 0)} kg`} />
              {data.tollValue > 0 && <Row label="Pedágios estimados" value={fmtCurrency(data.tollValue)} amber />}
              {data.label && <Row label="Referência" value={data.label} />}
            </Section>

            {/* ── Valores ── */}
            <Section title="Valores do Frete" icon={DollarSign} accent="green">
              <div className="mb-4 bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200 rounded-2xl p-4">
                <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mb-1">Valor Total da Proposta</p>
                <p className="text-3xl font-bold text-emerald-700">{fmtCurrency(data.suggestedPrice)}</p>
                <div className="flex items-center gap-2 mt-2">
                  {anttOk
                    ? <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                        <BadgeCheck className="w-3 h-3" /> Acima do mínimo ANTT
                      </span>
                    : <span className="flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                        <AlertTriangle className="w-3 h-3" /> Abaixo do mínimo ANTT
                      </span>
                  }
                  {data.profitMarginPercent !== undefined && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                      <TrendingUp className="w-3 h-3" /> {data.profitMarginPercent}% margem
                    </span>
                  )}
                </div>
              </div>

              <Row label="Piso Mínimo ANTT (SUROC 4/2026)" value={fmtCurrency(data.anttMinimum)} />
              {data.anttCostPerKm && <Row label="CCD (R$/km)" value={`R$ ${fmtNumber(data.anttCostPerKm)}/km`} />}
              <Row label="Total com Custos" value={fmtCurrency(data.totalGross)} bold />
              <Row label="Preço Sugerido ao Embarcador" value={fmtCurrency(data.suggestedPrice)} bold green big />

              {/* Detalhamento opcional */}
              {(data.dieselCost || data.totalAdditional || data.totalTaxes) && (
                <div className="mt-3 print:hidden">
                  <button onClick={() => setShowPricingDetail(v => !v)}
                    className="flex items-center gap-1.5 text-xs text-blue-600 font-semibold">
                    {showPricingDetail ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    {showPricingDetail ? "Ocultar" : "Ver"} detalhamento de custos
                  </button>
                  {showPricingDetail && (
                    <div className="mt-3 pt-3 border-t border-gray-100">
                      {data.dieselCost && data.dieselCost > 0 && <Row label="Custo Diesel" value={fmtCurrency(data.dieselCost)} amber />}
                      {data.tollValue > 0 && <Row label="Pedágios" value={fmtCurrency(data.tollValue)} amber />}
                      {data.totalAdditional && data.totalAdditional > 0 && <Row label="Custos Adicionais" value={fmtCurrency(data.totalAdditional)} amber />}
                      {data.icmsRate && <Row label={`ICMS ${data.icmsRate}% (por dentro)`} value={fmtCurrency(data.icmsValue ?? 0)} />}
                      {data.totalTaxes && data.totalTaxes > 0 && <Row label="Total Impostos" value={fmtCurrency(data.totalTaxes)} />}
                    </div>
                  )}
                </div>
              )}
              {/* Detalhamento para impressão */}
              {(data.dieselCost || data.totalAdditional || data.totalTaxes) && (
                <div className="hidden print:block mt-3 pt-3 border-t border-gray-100">
                  {data.dieselCost && data.dieselCost > 0 && <Row label="Custo Diesel" value={fmtCurrency(data.dieselCost)} amber />}
                  {data.tollValue > 0 && <Row label="Pedágios" value={fmtCurrency(data.tollValue)} amber />}
                  {data.totalAdditional && data.totalAdditional > 0 && <Row label="Custos Adicionais" value={fmtCurrency(data.totalAdditional)} amber />}
                  {data.icmsRate && <Row label={`ICMS ${data.icmsRate}%`} value={fmtCurrency(data.icmsValue ?? 0)} />}
                </div>
              )}
            </Section>

            {/* ── Conformidade ANTT ── */}
            <Section title="Conformidade Legal" icon={ShieldCheck} accent="gray">
              <div className={cn(
                "rounded-xl border p-3 mb-3",
                anttOk ? "bg-emerald-50 border-emerald-200" : "bg-red-50 border-red-200"
              )}>
                <div className="flex items-center gap-2">
                  {anttOk
                    ? <BadgeCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                    : <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />}
                  <div>
                    <p className={cn("text-xs font-bold", anttOk ? "text-emerald-700" : "text-red-700")}>
                      {anttOk ? "Valor conforme a tabela ANTT" : "Valor abaixo do mínimo ANTT"}
                    </p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Resolução ANTT nº 6.076/2026 · Portaria SUROC nº 4/2026
                    </p>
                  </div>
                </div>
              </div>
              <Row label="Piso ANTT para esta rota" value={fmtCurrency(data.anttMinimum)} />
              <Row label="Valor proposto" value={fmtCurrency(data.suggestedPrice)} bold green={anttOk} red={!anttOk} />
              {data.anttFaixa && <Row label="Faixa ANTT" value={data.anttFaixa} />}
              <div className="mt-3 pt-3 border-t border-gray-100">
                <p className="text-[10px] text-gray-400 leading-relaxed">
                  Este orçamento foi calculado com base na Tabela ANTT 2026 (Res. 6.076/2026 e SUROC 4/2026), em conformidade com a Lei 13.703/2018 (Política Nacional de Pisos Mínimos do Frete Rodoviário de Cargas).
                </p>
              </div>
            </Section>

            {/* ── Formas de Pagamento ── */}
            <Section title="Formas de Pagamento" icon={Receipt} accent="blue">
              <div className="grid grid-cols-2 gap-2 print:hidden">
                {PAYMENT_METHODS.map(pm => (
                  <button key={pm.id} onClick={() => togglePayment(pm.id)}
                    className={cn(
                      "flex items-start gap-2 p-3 rounded-xl border-2 text-left transition",
                      selectedPayments.includes(pm.id)
                        ? "border-blue-500 bg-blue-50"
                        : "border-gray-200 hover:border-gray-300"
                    )}>
                    <span className="text-lg">{pm.icon}</span>
                    <div>
                      <p className={cn("text-xs font-bold", selectedPayments.includes(pm.id) ? "text-blue-700" : "text-gray-700")}>{pm.label}</p>
                      <p className="text-[10px] text-gray-500 mt-0.5">{pm.desc}</p>
                    </div>
                    {selectedPayments.includes(pm.id) && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 ml-auto shrink-0 mt-0.5" />
                    )}
                  </button>
                ))}
              </div>

              {/* Versão impressão */}
              <div className="hidden print:flex flex-wrap gap-2 mb-3">
                {PAYMENT_METHODS.filter(pm => selectedPayments.includes(pm.id)).map(pm => (
                  <span key={pm.id} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-700">
                    <span>{pm.icon}</span> {pm.label}
                  </span>
                ))}
              </div>

              <div className="mt-3 print:mt-0">
                <p className="text-xs text-gray-500 mb-1.5 print:hidden">Condições de pagamento</p>
                <div className="print:hidden">
                  <Input value={customPaymentTerms} onChange={setCustomPaymentTerms}
                    placeholder="Ex: 50% no carregamento + 50% na entrega" />
                </div>
                <div className="hidden print:block">
                  <p className="text-xs font-semibold text-gray-700">{customPaymentTerms}</p>
                </div>
              </div>
            </Section>

            {/* ── Observações ── */}
            <Section title="Observações e Condições" icon={FileText} accent="gray">
              <div className="print:hidden">
                <Textarea value={notes} onChange={setNotes} rows={5}
                  placeholder="Informações adicionais, restrições, exigências de seguro, acompanhantes, prazo de carregamento/entrega, etc." />
              </div>
              {notes ? (
                <p className="hidden print:block text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">{notes}</p>
              ) : (
                <div className="hidden print:block">
                  <p className="text-xs text-gray-400 italic">Nenhuma observação registrada.</p>
                </div>
              )}
              {!notes && (
                <p className="text-xs text-gray-400 mt-2 print:hidden">Adicione condições gerais, requisitos de seguro, etc.</p>
              )}
            </Section>
          </div>

          {/* ══ RODAPÉ / ASSINATURAS ══ */}
          <div className="px-6 pb-8 print:px-5 print:pb-6">
            <div className="border-t border-gray-100 pt-6">
              <div className="grid grid-cols-2 gap-8">
                {/* Assinatura transportadora */}
                <div>
                  <div className="h-16 border-b-2 border-gray-300 border-dashed mb-2" />
                  <p className="text-xs font-bold text-gray-700">{carrierName || "Transportadora"}</p>
                  {carrierCnpj && <p className="text-[10px] text-gray-400">CNPJ: {carrierCnpj}</p>}
                  <p className="text-[10px] text-gray-400 mt-0.5">Assinatura e carimbo</p>
                </div>
                {/* Assinatura cliente */}
                <div>
                  <div className="h-16 border-b-2 border-gray-300 border-dashed mb-2" />
                  <p className="text-xs font-bold text-gray-700">{clientName || "Cliente / Embarcador"}</p>
                  {clientCnpj && <p className="text-[10px] text-gray-400">CNPJ: {clientCnpj}</p>}
                  <p className="text-[10px] text-gray-400 mt-0.5">Assinatura e carimbo</p>
                </div>
              </div>

              <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-[10px] text-gray-400 text-center sm:text-left">
                  Documento gerado pela plataforma <strong className="text-gray-600">FreteRas</strong> em {today} · {proposalNumber}
                </p>
                <div className="flex items-center gap-2 print:hidden">
                  <button onClick={handlePrint}
                    className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm transition shadow">
                    <Printer className="w-4 h-4" /> Imprimir / Salvar PDF
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Estilos de impressão ── */}
      <style>{`
        @media print {
          @page { margin: 15mm; size: A4; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          .print\\:block { display: block !important; }
          .print\\:flex { display: flex !important; }
          .print\\:grid-cols-2 { grid-template-columns: repeat(2, 1fr) !important; }
          .print\\:p-0 { padding: 0 !important; }
          .print\\:p-5 { padding: 1.25rem !important; }
          .print\\:p-6 { padding: 1.5rem !important; }
          .print\\:px-5 { padding-left: 1.25rem !important; padding-right: 1.25rem !important; }
          .print\\:pb-6 { padding-bottom: 1.5rem !important; }
          .print\\:shadow-none { box-shadow: none !important; }
          .print\\:rounded-none { border-radius: 0 !important; }
          .print\\:border-0 { border: 0 !important; }
          .print\\:border-gray-200 { border-color: #e5e7eb !important; }
          .print\\:max-w-none { max-width: none !important; }
          .print\\:mt-0 { margin-top: 0 !important; }
        }
      `}</style>
    </div>
  );
}
