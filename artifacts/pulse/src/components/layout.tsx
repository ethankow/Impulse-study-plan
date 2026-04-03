import { ReactNode } from "react";
import { BottomNav } from "./bottom-nav";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";

export function Layout({ children, showBottomNav = true }: { children: ReactNode; showBottomNav?: boolean }) {
  const [location] = useLocation();

  return (
    <div className="min-h-[100dvh] w-full bg-background flex justify-center">
      <div className="w-full max-w-md bg-background relative flex flex-col shadow-2xl shadow-black/5 overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.main
            key={location}
            initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="flex-1 flex flex-col w-full h-full pb-[env(safe-area-inset-bottom)]"
            style={{ paddingBottom: showBottomNav ? "calc(4rem + env(safe-area-inset-bottom))" : "env(safe-area-inset-bottom)" }}
          >
            {children}
          </motion.main>
        </AnimatePresence>
        {showBottomNav && <BottomNav />}
      </div>
    </div>
  );
}
