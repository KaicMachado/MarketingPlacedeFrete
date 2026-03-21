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
    <div className="min-h-screen w-full flex bg-background">
      {/* Left side - Visual */}
      <div className="hidden lg:flex w-1/2 relative overflow-hidden bg-sidebar items-center justify-center flex-col">
        <div className="absolute inset-0 bg-gradient-to-br from-sidebar via-sidebar to-primary/20" />
        
        <div className="relative z-10 w-full max-w-lg px-12 text-sidebar-foreground">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          >
            <div className="w-20 h-20 bg-primary/20 backdrop-blur-xl rounded-2xl flex items-center justify-center mb-10 shadow-2xl border border-primary/30">
              <Truck className="w-10 h-10 text-primary-foreground" />
            </div>
            <h1 className="font-display text-5xl font-bold leading-tight mb-6">
              O futuro do transporte de cargas começa aqui.
            </h1>
            <p className="text-xl text-sidebar-foreground/70 font-medium">
              Conectamos embarcadores, transportadoras e motoristas na plataforma mais eficiente do Brasil.
            </p>
          </motion.div>
        </div>
      </div>

      {/* Right side - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-background">
        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="w-full max-w-md space-y-8"
        >
          <div className="text-center lg:text-left">
            <div className="lg:hidden w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-xl shadow-primary/30">
              <Truck className="w-8 h-8 text-white" />
            </div>
            <h2 className="font-display text-4xl font-bold text-foreground tracking-tight">Bem-vindo</h2>
            <p className="text-muted-foreground mt-3 text-lg">Acesse seu painel de controle</p>
          </div>

          <div className="bg-card p-8 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-border">
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-foreground mb-2">E-mail</label>
                  <input
                    type="email"
                    {...form.register("email")}
                    className="w-full px-5 py-4 rounded-xl bg-slate-50 border border-input text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all shadow-sm"
                    placeholder="seu@email.com.br"
                  />
                  {form.formState.errors.email && (
                    <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.email.message}</p>
                  )}
                </div>
                
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-semibold text-foreground">Senha</label>
                  </div>
                  <input
                    type="password"
                    {...form.register("password")}
                    className="w-full px-5 py-4 rounded-xl bg-slate-50 border border-input text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all shadow-sm"
                    placeholder="••••••••"
                  />
                  {form.formState.errors.password && (
                    <p className="text-destructive text-sm mt-2 font-medium">{form.formState.errors.password.message}</p>
                  )}
                </div>
              </div>

              <Button type="submit" className="w-full h-14 text-lg rounded-xl shadow-lg shadow-primary/30 mt-4" disabled={isPending}>
                {isPending ? (
                  <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Entrando...</>
                ) : (
                  <>Entrar na plataforma <ArrowRight className="w-5 h-5 ml-2" /></>
                )}
              </Button>
            </form>
          </div>

          <p className="text-center text-muted-foreground font-medium">
            Ainda não tem conta?{" "}
            <Link href="/register">
              <span className="font-semibold text-primary hover:text-primary/80 transition-colors cursor-pointer">Cadastre-se grátis</span>
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
