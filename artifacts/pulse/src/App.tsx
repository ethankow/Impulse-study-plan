import { useEffect, useRef } from "react";
import { ClerkProvider, SignIn, SignUp, Show, useClerk } from "@clerk/react";
import { shadcn } from "@clerk/themes";
import { Switch, Route, useLocation, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "next-themes";
import { TimerProvider } from "@/contexts/timer-context";
import NotFound from "@/pages/not-found";
import LandingPage from "@/pages/landing";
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

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

// Use the env var directly — publishableKeyFromHost resolves custom domains and
// maps the Replit dev hostname to clerk.[dev-hostname], which has no DNS in dev.
const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string;

// NOTE: in dev this env var will be empty; in prod it is set automatically.
const clerkProxyUrl: string | undefined =
  import.meta.env.VITE_CLERK_PROXY_URL || undefined;

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY");
}

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
    socialButtonsPlacement: "top" as const,
    socialButtonsVariant: "blockButton" as const,
  },
  variables: {
    colorPrimary: "#00c9a7",
    colorForeground: "hsl(210 40% 98%)",
    colorMutedForeground: "hsl(215 20.2% 65.1%)",
    colorDanger: "#ef4444",
    colorBackground: "hsl(222.2 84% 4.9%)",
    colorInput: "hsl(217.2 32.6% 14%)",
    colorInputForeground: "hsl(210 40% 98%)",
    colorNeutral: "hsl(217.2 32.6% 17.5%)",
    fontFamily: "Inter, sans-serif",
    borderRadius: "0.5rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "rounded-2xl w-[440px] max-w-full overflow-hidden shadow-2xl bg-slate-900",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-white font-semibold",
    headerSubtitle: "text-slate-400",
    socialButtonsBlockButtonText: "text-slate-200 font-medium",
    formFieldLabel: "text-slate-300",
    footerActionLink: "text-teal-400 hover:text-teal-300",
    footerActionText: "text-slate-400",
    dividerText: "text-slate-500",
    identityPreviewEditButton: "text-teal-400",
    formFieldSuccessText: "text-teal-400",
    alertText: "text-slate-200",
    logoBox: "flex justify-center mb-2",
    logoImage: "h-10 w-10",
    socialButtonsBlockButton: "border-slate-700 hover:border-slate-500 hover:bg-slate-800",
    formButtonPrimary: "bg-teal-500 hover:bg-teal-400 text-gray-900 font-semibold",
    formFieldInput: "bg-slate-800 border-slate-700 text-white",
    footerAction: "border-t border-slate-800",
    dividerLine: "bg-slate-700",
    alert: "border-slate-700",
    otpCodeFieldInput: "bg-slate-800 border-slate-700 text-white",
    formFieldRow: "gap-3",
    main: "gap-5",
  },
};

function SignInPage() {
  return (
    <div
      className="flex min-h-[100dvh] items-center justify-center px-4"
      style={{ background: "hsl(222.2 84% 4.9%)" }}
    >
      <SignIn
        routing="path"
        path={`${basePath}/sign-in`}
        signUpUrl={`${basePath}/sign-up`}
        fallbackRedirectUrl={`${basePath}/`}
      />
    </div>
  );
}

function SignUpPage() {
  return (
    <div
      className="flex min-h-[100dvh] items-center justify-center px-4"
      style={{ background: "hsl(222.2 84% 4.9%)" }}
    >
      <SignUp
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in`}
        fallbackRedirectUrl={`${basePath}/`}
      />
    </div>
  );
}

/**
 * Tracks user activity. If they leave the tab and come back after >60 minutes,
 * we redirect them to the check-in flow so the AI can re-plan based on how
 * they're feeling now (and the time of day they have left).
 */
const INACTIVITY_THRESHOLD_MS = 60 * 60 * 1000; // 60 minutes
const ACTIVITY_KEY = "pulse:lastActiveAt";

function InactivityWatcher() {
  const [location, setLocation] = useLocation();
  const { user } = useClerk();

  useEffect(() => {
    const stamp = () => {
      try { localStorage.setItem(ACTIVITY_KEY, String(Date.now())); } catch {}
    };

    const checkAndStamp = () => {
      if (!user) { stamp(); return; }

      // Don't redirect from auth/landing/check-in/onboarding pages.
      const skipPaths = ["/", "/sign-in", "/sign-up", "/home", "/onboarding"];
      const onSkipPage = skipPaths.some(
        (p) => location === p || location.startsWith(p + "/") || location.startsWith(p + "?"),
      );

      let last = 0;
      try {
        const raw = localStorage.getItem(ACTIVITY_KEY);
        last = raw ? parseInt(raw, 10) : 0;
      } catch {}

      const now = Date.now();
      const idle = last > 0 && now - last > INACTIVITY_THRESHOLD_MS;

      if (idle && !onSkipPage) {
        setLocation("/home?force=1");
      }
      // Always refresh the timestamp on activity.
      try { localStorage.setItem(ACTIVITY_KEY, String(now)); } catch {}
    };

    // Stamp immediately so we always have a baseline for next visit.
    stamp();

    const onVisible = () => { if (!document.hidden) checkAndStamp(); };
    const onFocus = () => checkAndStamp();
    const onActivity = () => stamp();

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pointerdown", onActivity);
    window.addEventListener("keydown", onActivity);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
    };
  }, [location, setLocation, user]);

  return null;
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

function AppRouter() {
  return (
    <Switch>
      <Route path="/">
        <>
          <Show when="signed-in"><Redirect to="/home" /></Show>
          <Show when="signed-out"><LandingPage /></Show>
        </>
      </Route>
      <Route path="/sign-in/*?" component={SignInPage} />
      <Route path="/sign-up/*?" component={SignUpPage} />
      <Route path="/home">
        <>
          <Show when="signed-in"><Home /></Show>
          <Show when="signed-out"><Redirect to="/" /></Show>
        </>
      </Route>
      <Route path="/onboarding">
        <>
          <Show when="signed-in"><Onboarding /></Show>
          <Show when="signed-out"><Redirect to="/" /></Show>
        </>
      </Route>
      <Route path="/plan">
        <>
          <Show when="signed-in"><Plan /></Show>
          <Show when="signed-out"><Redirect to="/" /></Show>
        </>
      </Route>
      <Route path="/coach">
        <>
          <Show when="signed-in"><Coach /></Show>
          <Show when="signed-out"><Redirect to="/" /></Show>
        </>
      </Route>
      <Route path="/progress">
        <>
          <Show when="signed-in"><Progress /></Show>
          <Show when="signed-out"><Redirect to="/" /></Show>
        </>
      </Route>
      <Route path="/habits">
        <>
          <Show when="signed-in"><Habits /></Show>
          <Show when="signed-out"><Redirect to="/" /></Show>
        </>
      </Route>
      <Route path="/settings">
        <>
          <Show when="signed-in"><Settings /></Show>
          <Show when="signed-out"><Redirect to="/" /></Show>
        </>
      </Route>
      <Route path="/calendar">
        <>
          <Show when="signed-in"><Calendar /></Show>
          <Show when="signed-out"><Redirect to="/" /></Show>
        </>
      </Route>
      <Route path="/subjects">
        <>
          <Show when="signed-in"><Subjects /></Show>
          <Show when="signed-out"><Redirect to="/" /></Show>
        </>
      </Route>
      <Route path="/quiz">
        <>
          <Show when="signed-in"><Quiz /></Show>
          <Show when="signed-out"><Redirect to="/" /></Show>
        </>
      </Route>
      <Route path="/rank">
        <>
          <Show when="signed-in"><Rank /></Show>
          <Show when="signed-out"><Redirect to="/" /></Show>
        </>
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: {
          start: {
            title: "Welcome back to Impulse",
            subtitle: "Sign in to access your study dashboard",
          },
        },
        signUp: {
          start: {
            title: "Create your account",
            subtitle: "Start building smarter study habits today",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <InactivityWatcher />
        <TooltipProvider>
          <TimerProvider>
            <AppRouter />
            <Toaster />
          </TimerProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <WouterRouter base={basePath}>
        <ClerkProviderWithRoutes />
      </WouterRouter>
    </ThemeProvider>
  );
}

export default App;
