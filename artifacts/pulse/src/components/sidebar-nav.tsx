import { Link, useLocation } from "wouter";
import { CalendarDays, MessageSquare, BarChart2, CheckSquare, Zap, Sun, Moon, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  { href: "/", icon: Zap, label: "Check In" },
  { href: "/plan", icon: CalendarDays, label: "Today's Plan" },
  { href: "/coach", icon: MessageSquare, label: "AI Coach" },
  { href: "/progress", icon: BarChart2, label: "Progress" },
  { href: "/habits", icon: CheckSquare, label: "Habits" },
  { href: "/settings", icon: Settings, label: "Settings" },
];

export function SidebarNav() {
  const [location] = useLocation();
  const { theme, setTheme } = useTheme();

  return (
    <aside className="fixed top-0 left-0 h-full w-56 border-r border-border bg-background/95 backdrop-blur-sm flex flex-col z-40">
      <div className="px-5 pt-7 pb-4">
        <div className="flex items-center gap-2 mb-1">
          <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
            <Zap className="w-4 h-4 text-white" strokeWidth={2.5} />
          </div>
          <span className="text-lg font-semibold tracking-tight text-foreground">Pulse</span>
        </div>
        <p className="text-xs text-muted-foreground pl-9">Student Companion</p>
      </div>

      <nav className="flex-1 px-3 py-2 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const isActive = location === item.href;
          return (
            <Link key={item.href} href={item.href}>
              <div
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
              >
                <item.icon className={cn("w-4.5 h-4.5 shrink-0", isActive ? "text-primary" : "")} size={17} />
                {item.label}
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-border">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground rounded-xl"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          {theme === "dark" ? "Light mode" : "Dark mode"}
        </Button>
      </div>
    </aside>
  );
}
