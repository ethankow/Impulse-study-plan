import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "next-themes";
import { TimerProvider } from "@/contexts/timer-context";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import Onboarding from "@/pages/onboarding";
import Plan from "@/pages/plan";
import Coach from "@/pages/coach";
import Progress from "@/pages/progress";
import Habits from "@/pages/habits";
import Settings from "@/pages/settings";
import Calendar from "@/pages/calendar";
import Subjects from "@/pages/subjects";
import Rank from "@/pages/rank";
import Quiz from "@/pages/quiz";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/onboarding" component={Onboarding} />
      <Route path="/plan" component={Plan} />
      <Route path="/coach" component={Coach} />
      <Route path="/progress" component={Progress} />
      <Route path="/habits" component={Habits} />
      <Route path="/settings" component={Settings} />
      <Route path="/calendar" component={Calendar} />
      <Route path="/subjects" component={Subjects} />
      <Route path="/quiz" component={Quiz} />
      <Route path="/rank" component={Rank} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <TimerProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
            </WouterRouter>
            <Toaster />
          </TimerProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
