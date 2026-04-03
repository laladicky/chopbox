import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const NAV_ITEMS = [
  { label: "Home", path: "/" },
  { label: "Why We Exist", path: "/why-chopbox" },
  { label: "Process", path: "/how-it-works" },
  { label: "Vendors", path: "/vendors/apply" },
];

export default function PublicShell({ children, isAuthenticated = false, onNavigate, pathname }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handlePrimaryClick = async () => {
    if (deferredPrompt && isAuthenticated) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
    } else {
      if (typeof onNavigate === "function") {
        onNavigate(isAuthenticated ? "/start" : "/start?role=student");
      } else {
        window.location.assign(isAuthenticated ? "/start" : "/start?role=student");
      }
    }
  };

  const navigateTo = (path) => {
    if (typeof onNavigate === "function") {
      onNavigate(path);
      return;
    }
    window.location.assign(path);
  };

  return (
    <div className="min-h-screen bg-[#F6F8F6] text-[#1A2E22] font-sans selection:bg-[#3E5C47] selection:text-white relative overflow-hidden">
      {/* --- PREMIUUM NAVBAR --- */}
      <nav className="fixed top-0 w-full z-50 bg-[#F6F8F6]/90 backdrop-blur-xl border-b border-black/5 transition-all duration-300">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigateTo('/')}>
            <div className="w-8 h-8 bg-[#3A4D39] rounded-lg flex items-center justify-center text-white font-black text-xs shadow-md">CB</div>
            <span className="font-display font-bold text-xl tracking-tighter uppercase">ChopBox</span>
          </div>

          <div className="hidden md:flex items-center gap-10 text-[11px] font-black uppercase tracking-[0.15em] text-gray-400 font-display">
            {NAV_ITEMS.map((item) => {
              const isActive = pathname === item.path || (pathname === '/vendors/status' && item.path === '/vendors/apply');
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigateTo(item.path)}
                  className={`transition-colors relative ${isActive ? 'text-[#3A4D39]' : 'hover:text-[#3A4D39]'}`}
                >
                  {item.label}
                  {isActive && (
                    <motion.div 
                      layoutId="public-nav-indicator"
                      className="absolute -bottom-2 left-0 right-0 h-0.5 bg-[#3A4D39]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            onClick={handlePrimaryClick}
            className="rounded-full bg-[#3A4D39] text-white px-6 py-2.5 text-xs font-black uppercase tracking-widest shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all hover:bg-[#1A2E22]"
          >
            {isAuthenticated ? "Enter App" : "Get Started"}
          </button>
        </div>
      </nav>

      <main className="relative z-10 pt-20 flex flex-col min-h-screen pb-16">
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="flex-1 flex flex-col"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
