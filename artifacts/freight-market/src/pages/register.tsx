import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, AnimatePresence } from "framer-motion";
import { Truck, Loader2, Package, MapPin, ArrowRight } from "lucide-react";
import { useRegister } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { UserRole } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

const registerSchema = z.object({
  name: z.string().min(3, "Nome muito curto"),
  email: z.string().email("E-mail inválido"),
  password: z.string().min(6, "A senha deve ter no mínimo 6 caracteres"),
  role: z.nativeEnum(UserRole),
  company: z.string().optional(),
  phone: z.string().optional(),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function Register() {
  const [, setLocation] = useLocation();
  const { login: authenticate } = useAuth();
  const { toast } = useToast();
  
  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", role: UserRole.embarcador, company: "", phone: "" }
  });

  const { mutate: register, isPending } = useRegister({
    mutation: {
      onSuccess: (data) => {
        authenticate(data.token, data.user);
        toast({ title: "Conta criada!", description: "Bem-vindo ao FreteFácil." });
        setLocation("/dashboard");
      },
      onError: (error: any) => {
        toast({ 
          title: "Erro ao criar conta", 
          description: error.message || "Tente novamente.", 
          variant: "destructive" 
        });
      }
    }
  });

  const onSubmit = (data: RegisterForm) => {
    register({ data });
  };

  const selectedRole = form.watch("role");

  const roles = [
    { id: UserRole.embarcador, label: "Embarcador", icon: Package, desc: "Tenho cargas para enviar" },
    { id: UserRole.transportadora, label: "Transportadora", icon: Truck, desc: "Tenho frota de veículos" },
    { id: UserRole.motorista, label: "Motorista", icon: MapPin, desc: "Faço o transporte" }
  ];

  return (
    <div className="min-h-screen w-full flex bg-background">
      {/* Left side - Visual */}
      <div className="hidden lg:flex w-1/3 relative overflow-hidden bg-sidebar items-center justify-center flex-col">
        <div className="absolute inset-0 bg-gradient-to-br from-sidebar via-sidebar to-primary/20" />
        
        <div className="relative z-10 w-full max-w-sm px-12 text-sidebar-foreground">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          >
            <Link href="/login">
              <div className="w-16 h-16 bg-primary/20 backdrop-blur-xl rounded-2xl flex items-center justify-center mb-8 shadow-2xl border border-primary/30 cursor-pointer hover:bg-primary/30 transition-colors">
                <Truck className="w-8 h-8 text-primary-foreground" />
              </div>
            </Link>
            <h1 className="font-display text-4xl font-bold leading-tight mb-4">
              Junte-se à revolução logística.
            </h1>
            <p className="text-lg text-sidebar-foreground/70 font-medium mb-12">
              Acesso a milhares de cargas e os melhores transportadores do mercado.
            </p>

            <div className="space-y-6">
              {[
                "Mais de 10.000 cargas diárias",
                "Pagamento garantido",
                "Suporte 24/7"
              ].map((text, i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                    <div className="w-2.5 h-2.5 rounded-full bg-primary-foreground" />
                  </div>
                  <span className="font-medium">{text}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Right side - Form */}
      <div className="w-full lg:w-2/3 flex items-center justify-center p-6 md:p-12 bg-background overflow-y-auto">
        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="w-full max-w-2xl"
        >
          <div className="text-center lg:text-left mb-8">
            <div className="lg:hidden w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-primary/30">
              <Truck className="w-8 h-8 text-white" />
            </div>
            <h2 className="font-display text-4xl font-bold text-foreground tracking-tight">Criar Conta</h2>
            <p className="text-muted-foreground mt-3 text-lg">Preencha seus dados para começar</p>
          </div>

          <div className="bg-card p-8 sm:p-10 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-border">
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              
              {/* Role Selection */}
              <div>
                <label className="block text-base font-semibold text-foreground mb-4">Qual é o seu perfil?</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {roles.map((role) => {
                    const isSelected = selectedRole === role.id;
                    const Icon = role.icon;
                    return (
                      <label 
                        key={role.id}
                        className={cn(
                          "cursor-pointer flex flex-col items-start p-4 rounded-2xl border-2 transition-all duration-200 relative overflow-hidden group",
                          isSelected 
                            ? "border-primary bg-primary/5 shadow-md shadow-primary/10" 
                            : "border-border bg-card hover:border-primary/30 hover:bg-slate-50"
                        )}
                      >
                        <input 
                          type="radio" 
                          value={role.id} 
                          {...form.register("role")}
                          className="sr-only"
                        />
                        <div className={cn(
                          "w-10 h-10 rounded-xl flex items-center justify-center mb-3 transition-colors",
                          isSelected ? "bg-primary text-white" : "bg-slate-100 text-slate-500 group-hover:text-primary group-hover:bg-primary/10"
                        )}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className={cn("font-bold text-sm", isSelected ? "text-primary" : "text-foreground")}>{role.label}</span>
                        <span className="text-xs text-muted-foreground mt-1">{role.desc}</span>
                        
                        {isSelected && (
                          <motion.div layoutId="role-border" className="absolute inset-0 border-2 border-primary rounded-2xl pointer-events-none" />
                        )}
                      </label>
                    )
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold text-foreground mb-2">Nome Completo</label>
                  <input
                    type="text"
                    {...form.register("name")}
                    className="w-full px-5 py-4 rounded-xl bg-slate-50 border border-input text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                  />
                  {form.formState.errors.name && <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.name.message}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold text-foreground mb-2">E-mail</label>
                  <input
                    type="email"
                    {...form.register("email")}
                    className="w-full px-5 py-4 rounded-xl bg-slate-50 border border-input text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                  />
                  {form.formState.errors.email && <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.email.message}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold text-foreground mb-2">Senha</label>
                  <input
                    type="password"
                    {...form.register("password")}
                    className="w-full px-5 py-4 rounded-xl bg-slate-50 border border-input text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                  />
                  {form.formState.errors.password && <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.password.message}</p>}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-foreground mb-2">Empresa (Opcional)</label>
                  <input
                    type="text"
                    {...form.register("company")}
                    className="w-full px-5 py-4 rounded-xl bg-slate-50 border border-input text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-foreground mb-2">Telefone</label>
                  <input
                    type="text"
                    {...form.register("phone")}
                    className="w-full px-5 py-4 rounded-xl bg-slate-50 border border-input text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                  />
                </div>
              </div>

              <Button type="submit" className="w-full h-14 text-lg rounded-xl shadow-lg shadow-primary/30 mt-6" disabled={isPending}>
                {isPending ? <Loader2 className="w-6 h-6 animate-spin" /> : <>Criar Minha Conta <ArrowRight className="w-5 h-5 ml-2" /></>}
              </Button>
            </form>
          </div>
          <div className="mt-8 text-center">
            <p className="text-muted-foreground font-medium">
              Já tem uma conta?{" "}
              <Link href="/login">
                <span className="font-semibold text-primary hover:text-primary/80 transition-colors cursor-pointer">Faça login</span>
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
