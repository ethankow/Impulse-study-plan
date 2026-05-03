import { useLocation } from "wouter";
import { Zap, Brain, CalendarDays, BookOpen, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

export default function LandingPage() {
  const [, setLocation] = useLocation();

  const features = [
    { icon: Brain, title: "AI Study Plans", desc: "Personalized daily plans generated based on your mood, subjects, and deadlines." },
    { icon: CalendarDays, title: "Smart Scheduling", desc: "Calendar integration with homework events and urgent deadline detection." },
    { icon: BookOpen, title: "Subject Tracker", desc: "Track grades, struggling chapters, and get targeted revision sessions." },
    { icon: Zap, title: "Quiz Engine", desc: "Generate quizzes from your notes with AI-graded short answers." },
  ];

  return (
    <div
      className="min-h-[100dvh] flex flex-col relative overflow-hidden"
      style={{ background: "hsl(var(--background))", color: "hsl(var(--foreground))" }}
    >
      {/* ── Decorative background ─────────────────────────────────── */}
      <div className="pointer-events-none select-none" aria-hidden="true">
        {/* Dot grid */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: "radial-gradient(circle, rgba(0,201,167,0.10) 1px, transparent 1px)",
            backgroundSize: "30px 30px",
          }}
        />
        {/* Top-right concentric rings */}
        <div className="absolute" style={{ top: -160, right: -180, width: 640, height: 640, borderRadius: "50%", border: "1px solid rgba(0,201,167,0.14)" }} />
        <div className="absolute" style={{ top: -80, right: -100, width: 440, height: 440, borderRadius: "50%", border: "1px solid rgba(0,201,167,0.18)" }} />
        <div className="absolute" style={{ top: 10, right: -30, width: 270, height: 270, borderRadius: "50%", border: "1px solid rgba(0,201,167,0.22)" }} />
        {/* Bottom-left rings */}
        <div className="absolute" style={{ bottom: -140, left: -160, width: 500, height: 500, borderRadius: "50%", border: "1px solid rgba(0,201,167,0.12)" }} />
        <div className="absolute" style={{ bottom: -60, left: -80, width: 300, height: 300, borderRadius: "50%", border: "1px solid rgba(0,201,167,0.16)" }} />
        {/* Top center glow */}
        <div
          className="absolute"
          style={{
            top: -120, left: "50%", transform: "translateX(-50%)",
            width: 600, height: 300,
            background: "radial-gradient(ellipse at center, rgba(0,201,167,0.07) 0%, transparent 70%)",
            filter: "blur(40px)",
          }}
        />
      </div>

      {/* Nav */}
      <nav className="flex items-center justify-between px-8 py-5 border-b" style={{ borderColor: "hsl(var(--border))" }}>
        <div className="flex items-center gap-2.5">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{ background: "rgba(0,201,167,0.15)", boxShadow: "0 0 12px rgba(0,201,167,0.3)" }}
          >
            <Zap className="w-4 h-4" style={{ color: "#00c9a7" }} strokeWidth={2.5} />
          </div>
          <span
            className="font-serif text-xl font-black tracking-[0.2em] uppercase"
            style={{ color: "#00c9a7", textShadow: "0 0 18px rgba(0,201,167,0.6)" }}
          >
            Impulse
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setLocation("/sign-in")}
            className="text-sm px-4 py-2 rounded-lg font-medium transition-colors"
            style={{ color: "hsl(var(--muted-foreground))" }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "hsl(var(--foreground))")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "hsl(var(--muted-foreground))")}
          >
            Sign in
          </button>
          <button
            onClick={() => setLocation("/sign-up")}
            className="text-sm px-4 py-2 rounded-lg font-semibold"
            style={{ background: "#00c9a7", color: "#0a1a17" }}
          >
            Get started
          </button>
        </div>
      </nav>

      {/* Hero */}
      <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-20">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium mb-8 border"
            style={{ background: "rgba(0,201,167,0.08)", borderColor: "rgba(0,201,167,0.25)", color: "#00c9a7" }}
          >
            <Zap className="w-3 h-3" />
            AI-powered student companion
          </div>
          <h1
            className="font-serif text-5xl md:text-7xl font-black mb-6 leading-[0.95] tracking-tight"
            style={{ color: "hsl(var(--foreground))" }}
          >
            Study smarter.<br />
            <span style={{ color: "#00c9a7", textShadow: "0 0 40px rgba(0,201,167,0.4)" }}>
              Not harder.
            </span>
          </h1>
          <p
            className="text-lg md:text-xl max-w-xl mx-auto mb-10 leading-relaxed"
            style={{ color: "hsl(var(--muted-foreground))" }}
          >
            Impulse builds your daily study plan around your mood, deadlines, and weak spots — so every session counts.
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <button
              onClick={() => setLocation("/sign-up")}
              className="flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm transition-all"
              style={{ background: "#00c9a7", color: "#0a1a17", boxShadow: "0 0 24px rgba(0,201,167,0.35)" }}
              onMouseEnter={(e) => (e.currentTarget.style.boxShadow = "0 0 36px rgba(0,201,167,0.55)")}
              onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "0 0 24px rgba(0,201,167,0.35)")}
            >
              Start for free
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLocation("/sign-in")}
              className="flex items-center gap-2 px-6 py-3 rounded-xl font-medium text-sm border transition-colors"
              style={{
                borderColor: "hsl(var(--border))",
                color: "hsl(var(--foreground))",
                background: "transparent",
              }}
            >
              Sign in
            </button>
          </div>
        </motion.div>

        {/* Features grid */}
        <motion.div
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-20 max-w-4xl w-full"
        >
          {features.map((feature) => (
            <div
              key={feature.title}
              className="rounded-xl p-5 text-left border"
              style={{ background: "hsl(var(--card))", borderColor: "hsl(var(--border))" }}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center mb-3"
                style={{ background: "rgba(0,201,167,0.12)" }}
              >
                <feature.icon className="w-4 h-4" style={{ color: "#00c9a7" }} />
              </div>
              <p className="font-semibold text-sm mb-1" style={{ color: "hsl(var(--foreground))" }}>{feature.title}</p>
              <p className="text-xs leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>{feature.desc}</p>
            </div>
          ))}
        </motion.div>
      </div>

      <footer className="text-center py-6 text-xs" style={{ color: "hsl(var(--muted-foreground))", borderTop: "1px solid hsl(var(--border))" }}>
        Impulse · Student Companion · 2026
      </footer>
    </div>
  );
}
