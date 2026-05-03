import { ReactNode } from "react";
import { SidebarNav } from "./sidebar-nav";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import { useMoodGlow } from "@/contexts/mood-glow-context";

export function Layout({
  children,
  showNav = true,
  fullscreen = false,
}: {
  children: ReactNode;
  showNav?: boolean;
  /** @deprecated use showNav instead */
  showBottomNav?: boolean;
  fullscreen?: boolean;
}) {
  const [location] = useLocation();
  const { glowColor } = useMoodGlow();

  const moodGlow = (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
      style={{
        background: glowColor
          ? `radial-gradient(ellipse 70% 35% at 50% 100%, ${glowColor}24 0%, ${glowColor}0c 42%, transparent 68%)`
          : `radial-gradient(ellipse 70% 35% at 50% 100%, rgba(0,201,167,0.04) 0%, transparent 68%)`,
        transition: "background 1s ease",
      }}
    />
  );

  if (!showNav || fullscreen) {
    return (
      <div className="min-h-screen w-full bg-background flex items-center justify-center relative overflow-hidden">
        <div className="aurora-blob" aria-hidden="true" />
        {moodGlow}
        <AnimatePresence mode="wait">
          <motion.main
            key={location}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full flex flex-col"
          >
            {children}
          </motion.main>
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-background flex relative overflow-hidden">
      <div className="aurora-blob" aria-hidden="true" />
      {moodGlow}
      <div aria-hidden="true" className="pointer-events-none">
        <div className="fixed" style={{ top: -80, right: 180, width: 220, height: 220, borderRadius: "50%", border: "1px solid rgba(0,201,167,0.03)" }} />
        <div className="fixed" style={{ top: 40, right: 220, width: 140, height: 140, borderRadius: "50%", border: "1px solid rgba(0,201,167,0.025)" }} />
        <div className="fixed" style={{ bottom: 60, right: 80, width: 90, height: 90, borderRadius: "50%", border: "1px solid rgba(0,201,167,0.025)" }} />
      </div>
      <SidebarNav />
      <div className="flex-1 flex flex-col ml-56 relative z-10">
        <AnimatePresence mode="wait">
          <motion.main
            key={location}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1 flex flex-col min-h-screen"
          >
            {children}
          </motion.main>
        </AnimatePresence>
      </div>
    </div>
  );
}
