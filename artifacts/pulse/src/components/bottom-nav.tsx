import { Link, useLocation } from "wouter";
import { Home, CheckSquare, MessageSquare, BarChart2, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const [location] = useLocation();

  const navItems = [
    { href: "/plan", icon: CalendarDays, label: "Plan" },
    { href: "/coach", icon: MessageSquare, label: "Coach" },
    { href: "/progress", icon: BarChart2, label: "Progress" },
    { href: "/habits", icon: CheckSquare, label: "Habits" },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-t border-border pb-safe">
      <div className="flex justify-around items-center h-16 max-w-md mx-auto px-4">
        {navItems.map((item) => {
          const isActive = location === item.href;
          return (
            <Link key={item.href} href={item.href} className="flex-1">
              <div
                className={cn(
                  "flex flex-col items-center justify-center w-full h-full gap-1 transition-colors duration-200",
                  isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <item.icon
                  className={cn(
                    "w-6 h-6 transition-all duration-200",
                    isActive && "scale-110 drop-shadow-md"
                  )}
                />
                <span className="text-[10px] font-medium">{item.label}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
