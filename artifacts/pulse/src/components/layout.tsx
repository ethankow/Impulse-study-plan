import { ReactNode } from "react";
import { SidebarNav } from "./sidebar-nav";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";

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

  if (!showNav || fullscreen) {
    return (
      <div className="min-h-screen w-full bg-background flex items-center justify-center relative overflow-hidden">
        <div className="aurora-blob" aria-hidden="true" />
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
