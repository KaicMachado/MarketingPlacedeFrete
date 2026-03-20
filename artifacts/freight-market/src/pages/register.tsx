import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "framer-motion";
import { Truck, Loader2 } from "lucide-react";
import { useRegister } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { UserRole } from "@workspace/api-client-react";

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

  return (
    <div className="min-h-screen w-full flex bg-slate-50 py-12 px-4 sm:px-6">
      <div className="w-full max-w-xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden"
        >
          <div className="p-8 md:p-10">
            <div className="flex items-center gap-3 justify-center mb-8">
              <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/30">
                <Truck className="w-6 h-6 text-white" />
              </div>
              <h2 className="font-display text-3xl font-bold text-slate-900 tracking-tight">Criar Conta</h2>
            </div>

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              
              {/* Role Selection */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-3">Eu sou um(a):</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: UserRole.embarcador, label: "Embarcador" },
                    { id: UserRole.transportadora, label: "Transportadora" },
                    { id: UserRole.motorista, label: "Motorista" }
                  ].map((role) => (
                    <label 
                      key={role.id}
                      className={`
                        cursor-pointer flex items-center justify-center px-4 py-3 rounded-xl border-2 transition-all text-sm font-medium
                        ${form.watch("role") === role.id 
                          ? "border-primary bg-primary/5 text-primary" 
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}
                      `}
                    >
                      <input 
                        type="radio" 
                        value={role.id} 
                        {...form.register("role")}
                        className="sr-only"
                      />
                      {role.label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Nome Completo</label>
                  <input
                    type="text"
                    {...form.register("name")}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                  />
                  {form.formState.errors.name && <p className="text-red-500 text-sm mt-1.5">{form.formState.errors.name.message}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">E-mail</label>
                  <input
                    type="email"
                    {...form.register("email")}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                  />
                  {form.formState.errors.email && <p className="text-red-500 text-sm mt-1.5">{form.formState.errors.email.message}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Senha</label>
                  <input
                    type="password"
                    {...form.register("password")}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                  />
                  {form.formState.errors.password && <p className="text-red-500 text-sm mt-1.5">{form.formState.errors.password.message}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Empresa (Opcional)</label>
                  <input
                    type="text"
                    {...form.register("company")}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Telefone</label>
                  <input
                    type="text"
                    {...form.register("phone")}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                  />
                </div>
              </div>

              <Button type="submit" variant="gradient" className="w-full h-12 mt-4" disabled={isPending}>
                {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Criar Minha Conta"}
              </Button>
            </form>
          </div>
          <div className="bg-slate-50 p-6 text-center border-t border-slate-100">
            <p className="text-slate-600">
              Já tem uma conta?{" "}
              <Link href="/login">
                <span className="font-semibold text-primary hover:underline cursor-pointer">Faça login</span>
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
