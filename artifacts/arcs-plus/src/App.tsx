import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MainLayout } from "@/components/layout/main-layout";

import Dashboard from "@/pages/dashboard";
import Tasks from "@/pages/tasks/index";
import NewTask from "@/pages/tasks/new";
import Ngos from "@/pages/ngos/index";
import Assign from "@/pages/assign";
import Proof from "@/pages/proof";
import Alerts from "@/pages/alerts";
import Funds from "@/pages/funds";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/tasks" component={Tasks} />
      <Route path="/tasks/new" component={NewTask} />
      <Route path="/ngos" component={Ngos} />
      <Route path="/assign" component={Assign} />
      <Route path="/proof" component={Proof} />
      <Route path="/alerts" component={Alerts} />
      <Route path="/funds" component={Funds} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <MainLayout>
            <Router />
          </MainLayout>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
