import { useState } from "react";
import { Link, useLocation } from "wouter";
import { CalendarDays, MessageSquare, BarChart2, Zap, Settings, BookOpen, Calendar, Sun, Moon, Trophy, ClipboardList, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "next-themes";
import { SettingsPanel } from "@/components/settings-panel";

const NAV_ITEMS = [
  { href: "/plan", icon: CalendarDays, label: "Study Plan" },
  { href: "/calendar", icon: Calendar, label: "Calendar" },
  { href: "/subjects", icon: BookOpen, label: "Subjects" },
  { href: "/quiz", icon: ClipboardList, label: "Quiz" },
  { href: "/coach", icon: MessageSquare, label: "AI Coach" },
  { href: "/rank", icon: Trophy, label: "Rank" },
  { href: "/progress", icon: BarChart2, label: "Progress" },
];

export function SidebarNav() {
  const [location] = useLocation();
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <>
      <aside
        className="fixed top-0 left-0 h-full w-52 flex flex-col z-40"
        style={{ background: "hsl(var(--sidebar))", borderRight: "1px solid hsl(var(--sidebar-border))" }}
      >
        {/* Branding */}
        <div className="px-5 pt-7 pb-4">
          <div className="flex items-center gap-2.5 mb-0.5">
            <div
              className="w-6 h-6 rounded-md flex items-center justify-center"
              style={{ background: "rgba(0,201,167,0.15)", boxShadow: "0 0 10px rgba(0,201,167,0.25)" }}
            >
              <Zap className="w-3.5 h-3.5" style={{ color: "hsl(var(--primary))" }} strokeWidth={2.5} />
            </div>
            <span
              className="font-serif text-xl font-black tracking-[0.18em] uppercase"
              style={{
                color: "hsl(var(--primary))",
                textShadow: "0 0 18px rgba(0,201,167,0.65), 0 0 44px rgba(0,201,167,0.28)",
              }}
            >Impulse</span>
          </div>
          <p className="text-[10px] pl-[34px] tracking-widest uppercase font-medium opacity-40" style={{ color: "hsl(var(--muted-foreground))" }}>
            Student Companion
          </p>
        </div>

        {/* Light/dark toggle */}
        <div className="px-3 pb-3">
          <button
            onClick={() => setTheme(isDark ? "light" : "dark")}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium cursor-pointer"
            style={{
              color: "hsl(var(--muted-foreground))",
              transition: "color 150ms ease, background 150ms ease",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.color = "hsl(var(--primary))";
              (e.currentTarget as HTMLButtonElement).style.background = "hsl(var(--sidebar-accent))";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.color = "hsl(var(--muted-foreground))";
              (e.currentTarget as HTMLButtonElement).style.background = "transparent";
            }}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark
              ? <Sun className="w-3.5 h-3.5 shrink-0" />
              : <Moon className="w-3.5 h-3.5 shrink-0" />
            }
            <span>{isDark ? "Light mode" : "Dark mode"}</span>
          </button>
        </div>

        <div className="px-3 mb-2">
          <div className="h-px" style={{ background: "hsl(var(--sidebar-border))" }} />
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-2 py-1 space-y-px overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm cursor-pointer relative overflow-hidden"
                  style={{
                    background: isActive ? "rgba(0,201,167,0.08)" : "transparent",
                    color: isActive ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
                    fontWeight: isActive ? 500 : 400,
                    borderLeft: isActive ? "2px solid hsl(var(--primary))" : "2px solid transparent",
                    boxShadow: isActive ? "inset 3px 0 12px rgba(0,201,167,0.12)" : "none",
                    transition: "all 150ms ease",
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      (e.currentTarget as HTMLDivElement).style.color = "hsl(var(--foreground))";
                      (e.currentTarget as HTMLDivElement).style.background = "hsl(var(--sidebar-accent))";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      (e.currentTarget as HTMLDivElement).style.color = "hsl(var(--muted-foreground))";
                      (e.currentTarget as HTMLDivElement).style.background = "transparent";
                    }
                  }}
                >
                  <item.icon
                    size={15}
                    strokeWidth={isActive ? 2.2 : 1.75}
                    style={{ color: isActive ? "hsl(var(--primary))" : "currentColor", flexShrink: 0 }}
                  />
                  {item.label}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Bottom: gear icon + footer */}
        <div className="px-3 pb-5 pt-3" style={{ borderTop: "1px solid hsl(var(--sidebar-border))" }}>
          <button
            onClick={() => setSettingsOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium cursor-pointer mb-2"
            style={{
              color: "hsl(var(--muted-foreground))",
              transition: "color 150ms ease, background 150ms ease",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.color = "hsl(var(--foreground))";
              (e.currentTarget as HTMLButtonElement).style.background = "hsl(var(--sidebar-accent))";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.color = "hsl(var(--muted-foreground))";
              (e.currentTarget as HTMLButtonElement).style.background = "transparent";
            }}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Check In</span>
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium cursor-pointer"
            style={{
              color: "hsl(var(--muted-foreground))",
              transition: "color 150ms ease, background 150ms ease",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.color = "hsl(var(--foreground))";
              (e.currentTarget as HTMLButtonElement).style.background = "hsl(var(--sidebar-accent))";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.color = "hsl(var(--muted-foreground))";
              (e.currentTarget as HTMLButtonElement).style.background = "transparent";
            }}
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
            <span>Settings</span>
          </button>
          <p className="text-[10px] text-center tracking-widest uppercase opacity-30 mt-3" style={{ color: "hsl(var(--muted-foreground))" }}>
            impulse · 2026
          </p>
        </div>
      </aside>

      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}
