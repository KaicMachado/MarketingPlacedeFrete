import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/auth-context";
import { AppLayout } from "@/components/layout/app-layout";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { Loader2 } from "lucide-react";

// Pages
import Login from "@/pages/login";
import Register from "@/pages/register";
import Dashboard from "@/pages/dashboard";
import CargosList from "@/pages/cargos";
import MyCargos from "@/pages/my-cargos";
import CreateCargo from "@/pages/create-cargo";
import CargoDetail from "@/pages/cargo-detail";
import MyProposals from "@/pages/my-proposals";
import MyAssignments from "@/pages/my-assignments";
import FreightBoard from "@/pages/freight-board";
import MyAnnouncements from "@/pages/my-announcements";
import Profile from "@/pages/profile";
import MyFavorites from "@/pages/my-favorites";
import Transactions from "@/pages/transactions";
import TrustScore from "@/pages/trust-score";
import FavoriteCarriers from "@/pages/favorite-carriers";
import Acessos from "@/pages/acessos";
import Faturas from "@/pages/faturas";
import CalculadoraFrete from "@/pages/calculadora-frete";
import Proposta from "@/pages/proposta";
import FreteRetorno from "@/pages/frete-retorno";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute({ component: Component }: { component: React.ComponentType<any> }) {
  const { user, isLoading } = useAuth();

  if (isLoading) return <div className="h-screen w-full flex items-center justify-center bg-slate-50"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (!user) return <Redirect to="/login" />;

  return (
    <AppLayout>
      <ErrorBoundary>
        <Component />
      </ErrorBoundary>
    </AppLayout>
  );
}

function Router() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <div className="h-screen w-full flex items-center justify-center bg-slate-50"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <Switch>
      <Route path="/">
        {user ? <Redirect to="/dashboard" /> : <Redirect to="/login" />}
      </Route>
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />

      {/* Protected Routes */}
      <Route path="/dashboard"><ProtectedRoute component={Dashboard} /></Route>
      <Route path="/cargos"><ProtectedRoute component={CargosList} /></Route>
      <Route path="/my-cargos"><ProtectedRoute component={MyCargos} /></Route>
      <Route path="/cargos/new"><ProtectedRoute component={CreateCargo} /></Route>
      <Route path="/cargos/:id"><ProtectedRoute component={CargoDetail} /></Route>
      <Route path="/my-proposals"><ProtectedRoute component={MyProposals} /></Route>
      <Route path="/my-assignments"><ProtectedRoute component={MyAssignments} /></Route>
      <Route path="/freight-board"><ProtectedRoute component={FreightBoard} /></Route>
      <Route path="/my-announcements"><ProtectedRoute component={MyAnnouncements} /></Route>
      <Route path="/profile"><ProtectedRoute component={Profile} /></Route>
      <Route path="/my-favorites"><ProtectedRoute component={MyFavorites} /></Route>
      <Route path="/transactions"><ProtectedRoute component={Transactions} /></Route>
      <Route path="/trust-score"><ProtectedRoute component={TrustScore} /></Route>
      <Route path="/favorite-carriers"><ProtectedRoute component={FavoriteCarriers} /></Route>
      <Route path="/acessos"><ProtectedRoute component={Acessos} /></Route>
      <Route path="/faturas"><ProtectedRoute component={Faturas} /></Route>
      <Route path="/calculadora-frete"><ProtectedRoute component={CalculadoraFrete} /></Route>
      <Route path="/proposta"><ProtectedRoute component={Proposta} /></Route>
      <Route path="/frete-retorno"><ProtectedRoute component={FreteRetorno} /></Route>

      <Route><ProtectedRoute component={NotFound} /></Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <Router />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
