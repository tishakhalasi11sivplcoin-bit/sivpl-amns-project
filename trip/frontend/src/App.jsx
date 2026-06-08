import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Router, Route, Switch } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import TripParser from "@/pages/TripParser";
import Reports from "@/pages/Reports";
import MisReport from "@/pages/MisReport";
const queryClient = new QueryClient();
const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
function App() {
  return <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Router base={base}>
          <Switch>
            <Route path="/reports" component={Reports} />
            <Route path="/mis-report" component={MisReport} />
            <Route component={TripParser} />
          </Switch>
        </Router>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>;
}
var stdin_default = App;
export {
  stdin_default as default
};
