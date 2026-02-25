import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import { Navigation } from "@/components/Navigation";
import { Loader2 } from "lucide-react";

import Home from "@/pages/Home";
import Landing from "@/pages/Landing";
import Pools from "@/pages/Pools";
import NotFound from "@/pages/not-found";
import Waitlist from "@/pages/Waitlist";
import AdminWaitlist from "@/pages/AdminWaitlist";
import Terms from "@/pages/Terms";
import AuthPage from "@/pages/Auth";
import Dashboard from "@/pages/Dashboard";
import AuthCallback from "@/pages/AuthCallback";

function Router() {
  const { user, isLoading } = useAuth();
  const [location] = useLocation();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const publicRoutes = ["/terms", "/waitlist", "/signup", "/login", "/auth/callback"];
  const isPublicRoute = publicRoutes.includes(location);

  if (!user && location === "/") {
    return <Landing />;
  }

  if (!user && isPublicRoute) {
    return (
      <Switch>
        <Route path="/terms" component={Terms} />
        <Route path="/waitlist" component={Waitlist} />
        <Route path="/signup" component={AuthPage} />
        <Route path="/login" component={AuthPage} />
        <Route path="/auth/callback" component={AuthCallback} />
        <Route component={NotFound} />
      </Switch>
    );
  }

  return (
    <>
      {user && <Navigation />}
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/pools" component={Pools} />
        <Route path="/waitlist" component={Waitlist} />
        <Route path="/admin" component={AdminWaitlist} />
        <Route path="/admin/waitlist" component={AdminWaitlist} />
        <Route path="/terms" component={Terms} />
        <Route path="/signup" component={AuthPage} />
        <Route path="/login" component={AuthPage} />
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/auth/callback" component={AuthCallback} />
        <Route component={NotFound} />
      </Switch>
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
