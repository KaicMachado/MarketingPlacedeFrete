import { useAuth } from "@/contexts/auth-context";
import {
  User, Mail, Phone, Building2, FileText, MapPin, Car,
  ShieldCheck, Camera, Truck, Package, Hash, CalendarDays,
  BadgeCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

function Section({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="bg-card border border-border rounded-3xl shadow-sm overflow-hidden">
      <div className="flex items-center gap-3 px-6 py-4 border-b border-border bg-slate-50/50">
        <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
          <Icon className="w-4 h-4 text-primary" />
        </div>
        <h2 className="font-display font-bold text-base text-foreground">{title}</h2>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

function Field({ label, value, icon: Icon, fullWidth }: { label: string; value?: string | null; icon?: React.ElementType; fullWidth?: boolean }) {
  if (!value) return null;
  return (
    <div className={cn("flex flex-col gap-1", fullWidth ? "col-span-2" : "")}>
      <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">{label}</p>
      <div className="flex items-center gap-2">
        {Icon && <Icon className="w-3.5 h-3.5 text-primary shrink-0" />}
        <p className="text-sm font-semibold text-foreground">{value}</p>
      </div>
    </div>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">{children}</div>;
}

export default function Profile() {
  const { user } = useAuth();
  if (!user) return null;

  const roleLabel =
    user.role === "embarcador" ? "Embarcador"
      : user.role === "transportadora" ? "Transportadora"
        : "Motorista";

  const roleColor =
    user.role === "embarcador" ? "bg-blue-50 text-blue-600 border-blue-200"
      : user.role === "transportadora" ? "bg-purple-50 text-purple-600 border-purple-200"
        : "bg-emerald-50 text-emerald-600 border-emerald-200";

  const RoleIcon = user.role === "embarcador" ? Package : user.role === "transportadora" ? Truck : MapPin;

  const phone = user.ddd && user.phone ? `(${user.ddd}) ${user.phone}` : user.phone || null;
  const address = [user.address, user.city, user.state].filter(Boolean).join(", ") || null;
  const cnhExpiry = user.cnhExpiry ? new Date(user.cnhExpiry).toLocaleDateString("pt-BR") : null;

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-start gap-5">
        <div className="relative shrink-0">
          {user.profilePhotoUrl ? (
            <img
              src={user.profilePhotoUrl}
              alt={user.name}
              className="w-20 h-20 rounded-3xl object-cover border-4 border-primary/20 shadow-lg"
            />
          ) : (
            <div className="w-20 h-20 rounded-3xl bg-primary/10 border-4 border-primary/20 flex items-center justify-center shadow-lg">
              <span className="text-3xl font-bold text-primary">{user.name.charAt(0).toUpperCase()}</span>
            </div>
          )}
          <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-xl bg-primary shadow-md flex items-center justify-center">
            <RoleIcon className="w-3.5 h-3.5 text-white" />
          </div>
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">{user.name}</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{user.email}</p>
          <span className={cn("text-xs font-bold px-3 py-1 rounded-full border inline-block mt-2", roleColor)}>
            {roleLabel}
          </span>
        </div>
      </div>

      {/* Dados Pessoais */}
      <Section title="Dados Pessoais" icon={User}>
        <Grid>
          <Field label="Nome Completo" value={user.name} icon={User} />
          <Field label="E-mail" value={user.email} icon={Mail} />
          <Field label="Telefone" value={phone} icon={Phone} />
          {address && <Field label="Endereço" value={address} icon={MapPin} fullWidth />}
          <Field label="CEP" value={user.zipCode} />
        </Grid>
      </Section>

      {/* Dados da Empresa — Embarcador / Transportadora */}
      {(user.role === "embarcador" || user.role === "transportadora") && (
        <Section
          title={user.role === "embarcador" ? "Dados da Empresa Embarcadora" : "Dados da Transportadora"}
          icon={Building2}
        >
          {user.logoUrl && (
            <img
              src={user.logoUrl}
              alt="Logotipo"
              className="w-24 h-24 object-contain rounded-2xl border border-border bg-slate-50 mb-5 p-2"
            />
          )}
          <Grid>
            <Field label="Razão Social" value={user.company} icon={Building2} />
            <Field label="CNPJ" value={user.cnpj} icon={Hash} />
            {user.role === "embarcador" && <Field label="Segmento" value={user.segment} />}
            <Field label="Responsável" value={user.responsibleName} icon={User} />
          </Grid>
        </Section>
      )}

      {/* Documentos — Motorista */}
      {user.role === "motorista" && (
        <>
          <Section title="Documentos" icon={FileText}>
            <Grid>
              <Field label="Número da CNH" value={user.cnh} icon={BadgeCheck} />
              <Field label="Categoria da CNH" value={user.cnhCategory} icon={ShieldCheck} />
              <Field label="Validade da CNH" value={cnhExpiry} icon={CalendarDays} />
              <Field label="ANTT / RNTRC" value={user.antt} icon={FileText} />
            </Grid>
          </Section>

          <Section title="Dados do Veículo" icon={Car}>
            <div className="space-y-5">
              {user.vehiclePhotoUrl && (
                <img
                  src={user.vehiclePhotoUrl}
                  alt="Foto do veículo"
                  className="w-full h-44 object-cover rounded-2xl border border-border"
                />
              )}
              <Grid>
                <Field label="Tipo de Veículo" value={user.vehicleType} icon={Truck} />
                <Field label="Marca" value={user.vehicleBrand} icon={Car} />
                <Field label="Modelo" value={user.vehicleModel} />
                <Field label="Ano de Fabricação" value={user.vehicleYear} icon={CalendarDays} />
                <Field label="Placa" value={user.vehiclePlate} icon={Hash} />
              </Grid>
            </div>
          </Section>

          {user.profilePhotoUrl && (
            <Section title="Foto de Perfil" icon={Camera}>
              <img
                src={user.profilePhotoUrl}
                alt="Foto de perfil"
                className="w-32 h-32 object-cover rounded-2xl border border-border"
              />
            </Section>
          )}
        </>
      )}
    </div>
  );
}
