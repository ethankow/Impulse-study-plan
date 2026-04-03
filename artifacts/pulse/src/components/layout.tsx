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
      <div className="min-h-screen w-full bg-background flex items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.main
            key={location}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="w-full flex flex-col"
          >
            {children}
          </motion.main>
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-background flex">
      <SidebarNav />
      <div className="flex-1 flex flex-col ml-56">
        <AnimatePresence mode="wait">
          <motion.main
            key={location}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="flex-1 flex flex-col min-h-screen"
          >
            {children}
          </motion.main>
        </AnimatePresence>
      </div>
    </div>
  );
}
