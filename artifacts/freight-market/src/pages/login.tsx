import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "framer-motion";
import { Truck, ArrowRight, Loader2 } from "lucide-react";
import { useLogin } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

const loginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(1, "A senha é obrigatória"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function Login() {
  const [, setLocation] = useLocation();
  const { login: authenticate } = useAuth();
  const { toast } = useToast();
  
  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" }
  });

  const { mutate: login, isPending } = useLogin({
    mutation: {
      onSuccess: (data) => {
        authenticate(data.token, data.user);
        toast({ title: "Bem-vindo de volta!", description: "Login realizado com sucesso." });
        setLocation("/dashboard");
      },
      onError: (error: any) => {
        toast({ 
          title: "Erro ao entrar", 
          description: error.message || "Verifique suas credenciais.", 
          variant: "destructive" 
        });
      }
    }
  });

  const onSubmit = (data: LoginForm) => {
    login({ data });
  };

  return (
    <div className="min-h-screen w-full flex bg-slate-50">
      {/* Left side - Visual */}
      <div className="hidden lg:flex w-1/2 relative overflow-hidden bg-slate-900 items-center justify-center">
        <div className="absolute inset-0 opacity-40 mix-blend-overlay">
          <img 
            src={`${import.meta.env.BASE_URL}images/auth-bg.png`} 
            alt="Logistics Background" 
            className="w-full h-full object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/60 to-transparent" />
        
        <div className="relative z-10 max-w-lg px-12 text-white">
          <div className="w-16 h-16 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center mb-8 border border-white/20 shadow-2xl">
            <Truck className="w-8 h-8 text-white" />
          </div>
          <h1 className="font-display text-5xl font-bold leading-tight mb-6">
            O futuro do transporte de cargas começa aqui.
          </h1>
          <p className="text-lg text-slate-300">
            Conectamos embarcadores, transportadoras e motoristas na plataforma mais eficiente do Brasil.
          </p>
        </div>
      </div>

      {/* Right side - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md space-y-8"
        >
          <div className="text-center lg:text-left">
            <div className="lg:hidden w-12 h-12 bg-primary rounded-xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-primary/30">
              <Truck className="w-6 h-6 text-white" />
            </div>
            <h2 className="font-display text-3xl font-bold text-slate-900 tracking-tight">Entrar na conta</h2>
            <p className="text-slate-500 mt-2">Acesse seu painel de controle</p>
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 mt-8">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">E-mail</label>
                <input
                  type="email"
                  {...form.register("email")}
                  className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all shadow-sm"
                  placeholder="seu@email.com.br"
                />
                {form.formState.errors.email && (
                  <p className="text-red-500 text-sm mt-1.5">{form.formState.errors.email.message}</p>
                )}
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Senha</label>
                <input
                  type="password"
                  {...form.register("password")}
                  className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all shadow-sm"
                  placeholder="••••••••"
                />
                {form.formState.errors.password && (
                  <p className="text-red-500 text-sm mt-1.5">{form.formState.errors.password.message}</p>
                )}
              </div>
            </div>

            <Button type="submit" variant="gradient" className="w-full h-12 text-base" disabled={isPending}>
              {isPending ? (
                <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Entrando...</>
              ) : (
                <>Entrar <ArrowRight className="w-5 h-5 ml-2" /></>
              )}
            </Button>
          </form>

          <p className="text-center text-slate-600">
            Ainda não tem conta?{" "}
            <Link href="/register">
              <span className="font-semibold text-primary hover:underline cursor-pointer">Cadastre-se</span>
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
