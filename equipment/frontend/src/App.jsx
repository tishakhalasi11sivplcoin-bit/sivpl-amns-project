import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import EquipmentLog from "@/pages/EquipmentLog";
import OperatorDieselReport from "@/pages/OperatorDieselReport";
import DriverBreakdownReport from "@/pages/DriverBreakdownReport";
import EquipmentReports from "@/pages/EquipmentReports";
import NotFound from "@/pages/not-found";
const queryClient = new QueryClient();
function Router() {
  return <Switch>
      <Route path="/" component={EquipmentLog} />
      <Route path="/reports" component={EquipmentReports} />
      <Route path="/operator-report" component={OperatorDieselReport} />
      <Route path="/driver-breakdown" component={DriverBreakdownReport} />
      <Route component={NotFound} />
    </Switch>;
}
function App() {
  return <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>;
}
export default App;
