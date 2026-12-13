import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AppNavbar } from './AppNavbar';
import { AppSidebar } from './AppSidebar';

function AnimatedOutlet() {
  const location = useLocation();
  const reduce = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={reduce ? false : { opacity: 0, y: 14, rotateX: -4, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, rotateX: 0, filter: 'blur(0px)' }}
        exit={reduce ? undefined : { opacity: 0, y: -8, filter: 'blur(4px)' }}
        transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
        style={{ transformPerspective: 1200 }}
      >
        <Outlet />
      </motion.div>
    </AnimatePresence>
  );
}

export function AppShell() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="relative min-h-screen text-text">
      <div className="aurora" aria-hidden />
      <div className="grid-backdrop" aria-hidden />

      <div className="relative z-10 lg:grid lg:min-h-screen lg:grid-cols-[17.5rem_1fr]">
        <div className="sticky top-0 hidden h-screen lg:block">
          <AppSidebar />
        </div>
        <div className="flex min-h-screen min-w-0 flex-col">
          <AppNavbar onMenuClick={() => setMobileNavOpen(true)} />
          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
            <div className="mx-auto w-full max-w-[1400px]">
              <AnimatedOutlet />
            </div>
          </main>
        </div>
      </div>

      <AnimatePresence>
        {mobileNavOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.button
              type="button"
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              aria-label="Close navigation menu"
              onClick={() => setMobileNavOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.div
              className="absolute left-0 top-0 h-full w-[85vw] max-w-sm shadow-2xl shadow-black/50"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            >
              <AppSidebar mobile onNavigate={() => setMobileNavOpen(false)} />
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
