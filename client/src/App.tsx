import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BottomNav } from "@/components/BottomNav";
import Home from "@/pages/home";
import ReferralPage from "@/pages/referral";
import LeaderboardPage from "@/pages/leaderboard";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <>
      <div className="pb-16">
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/referral" component={ReferralPage} />
          <Route path="/leaderboard" component={LeaderboardPage} />
          <Route component={NotFound} />
        </Switch>
      </div>
      <BottomNav />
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
