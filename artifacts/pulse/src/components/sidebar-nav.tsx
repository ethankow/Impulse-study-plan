import { Link, useLocation } from "wouter";
import { CalendarDays, MessageSquare, BarChart2, CheckSquare, Zap, Settings, BookOpen, Calendar, Sun, Moon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "next-themes";

const NAV_ITEMS = [
  { href: "/", icon: Zap, label: "Check In" },
  { href: "/plan", icon: CalendarDays, label: "Today's Plan" },
  { href: "/calendar", icon: Calendar, label: "Calendar" },
  { href: "/subjects", icon: BookOpen, label: "Subjects" },
  { href: "/coach", icon: MessageSquare, label: "AI Coach" },
  { href: "/progress", icon: BarChart2, label: "Progress" },
  { href: "/habits", icon: CheckSquare, label: "Habits" },
  { href: "/settings", icon: Settings, label: "Settings" },
];

export function SidebarNav() {
  const [location] = useLocation();
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <aside className="fixed top-0 left-0 h-full w-52 border-r border-sidebar-border bg-sidebar flex flex-col z-40">
      {/* Branding */}
      <div className="px-5 pt-7 pb-4">
        <div className="flex items-center gap-2.5 mb-0.5">
          <div className="w-6 h-6 rounded-md bg-primary/15 flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-primary" strokeWidth={2.5} />
          </div>
          <span className="font-serif text-base text-foreground tracking-tight">Pulse</span>
        </div>
        <p className="text-[10px] text-muted-foreground pl-[34px] tracking-widest uppercase font-medium opacity-60">Student Companion</p>
      </div>

      {/* Light/dark toggle — near the top per spec */}
      <div className="px-3 pb-3">
        <button
          onClick={() => setTheme(isDark ? "light" : "dark")}
          className={cn(
            "w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors",
            "text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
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
        <div className="h-px bg-sidebar-border" />
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2 py-1 space-y-px overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = location === item.href;
          return (
            <Link key={item.href} href={item.href}>
              <div
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors cursor-pointer",
                  isActive
                    ? "bg-primary/12 text-primary font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted font-normal"
                )}
              >
                <item.icon
                  className={cn("shrink-0", isActive ? "text-primary" : "text-muted-foreground")}
                  size={15}
                  strokeWidth={isActive ? 2 : 1.75}
                />
                {item.label}
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="px-3 pb-4 pt-3 border-t border-sidebar-border">
        <p className="text-[10px] text-muted-foreground/40 text-center tracking-widest uppercase">
          pulse · 2026
        </p>
      </div>
    </aside>
  );
}
