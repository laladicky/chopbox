import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, ShieldCheck, CheckCircle2, ArrowRight, Store, Bike, GraduationCap } from 'lucide-react';

const NAV_ITEMS = [
  { label: "Home", path: "/" },
  { label: "Why We Exist", path: "/why-chopbox" },
  { label: "Process", path: "/how-it-works" },
  { label: "Vendors", path: "/vendors/apply" },
];

const PublicLandingPage = ({ isAuthenticated = false, onPrimaryAction, onNavigate }) => {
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
      if (typeof onPrimaryAction === "function") {
        onPrimaryAction();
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
    <div className="min-h-screen bg-[#F6F8F6] text-[#1A2E22] font-sans selection:bg-[#3E5C47] selection:text-white">
      {/* --- PREMIUUM NAVBAR --- */}
      <nav className="fixed top-0 w-full z-50 bg-[#F6F8F6]/90 backdrop-blur-xl border-b border-black/5">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigateTo('/')}>
            <div className="w-8 h-8 bg-[#3A4D39] rounded-lg flex items-center justify-center text-white font-black text-xs shadow-md">CB</div>
            <span className="font-display font-bold text-xl tracking-tighter uppercase">ChopBox</span>
          </div>

          <div className="hidden md:flex items-center gap-10 text-[11px] font-black uppercase tracking-[0.15em] text-gray-400 font-display">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => navigateTo(item.path)}
                className="hover:text-[#3A4D39] transition-colors"
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            onClick={handlePrimaryClick}
            className="rounded-full bg-[#3A4D39] text-white px-6 py-2.5 text-xs font-black uppercase tracking-widest shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all"
          >
            {isAuthenticated ? "Enter App" : "Get Started"}
          </button>
        </div>
      </nav>

      <main className="relative z-10">
        {/* --- HERO SECTION --- */}
        <header className="pt-32 pb-20 px-6 max-w-7xl mx-auto flex items-center min-h-[85vh]">
          <div className="grid lg:grid-cols-2 gap-16 items-center text-left w-full">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
              <div className="inline-flex items-center gap-2 mb-8 bg-white border border-black/5 rounded-full px-4 py-2 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-black uppercase tracking-widest text-[#3A4D39]">
                  Live at UCC Campus
                </span>
              </div>
              <h1 className="font-display text-5xl md:text-7xl lg:text-[5.5rem] font-black uppercase italic leading-[0.85] tracking-tighter text-[#1A2E22] mb-8">
                Sika no <br />
                ashi? <br />
                <span className="text-[#3A4D39]">Not here.</span>
              </h1>
              <p className="max-w-md text-xl md:text-2xl font-medium leading-relaxed text-gray-500 mb-10 border-l-4 border-[#3A4D39] pl-6">
                ChopBox protects your food budget by converting cash into <strong className="text-[#1A2E22]">Locked Meal Credits</strong>. We guarantee that money meant for food is spent exclusively on food.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  onClick={handlePrimaryClick}
                  className="rounded-full bg-[#1A2E22] text-white px-8 py-4 text-sm font-black uppercase tracking-widest flex items-center gap-3 shadow-2xl hover:bg-black transition-colors"
                >
                  {isAuthenticated ? "Open Dashboard" : "Protect Your Semester"}
                  <ArrowRight size={18} />
                </button>
                <button
                  onClick={() => navigateTo('/how-it-works')}
                  className="rounded-full bg-white text-[#1A2E22] border border-black/5 px-8 py-4 text-sm font-black uppercase tracking-widest hover:bg-gray-50 transition-colors"
                >
                  How it Works
                </button>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.2 }} className="relative hidden lg:block">
              {/* Premium Visual Frame */}
              <div className="relative w-full aspect-[4/5] bg-[#1A2E22] rounded-[3rem] shadow-3xl shadow-[#1A2E22]/20 border-[8px] border-white overflow-hidden flex flex-col justify-center items-center text-center p-12">
                <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(white 2px, transparent 2px)', backgroundSize: '24px 24px' }} />
                <Lock size={64} className="text-[#A4C3A3] mb-8" />
                <h3 className="text-white font-display text-4xl font-black uppercase italic tracking-tighter leading-none mb-4">
                  The Iron Gate
                </h3>
                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/10 text-left w-full z-10">
                  <p className="text-[#A4C3A3] text-xs font-black uppercase tracking-widest mb-2 border-b border-white/10 pb-2">Institutional Conversion</p>
                  <div className="flex justify-between items-center text-white font-display text-2xl font-bold uppercase tracking-tight">
                    <span>1.00 GHS</span>
                    <ArrowRight size={20} className="text-white/40" />
                    <span className="text-[#A4C3A3]">1.00 MC</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </header>

        {/* --- VALUE / PROOF STRIP --- */}
        <div className="border-y border-black/5 bg-white py-8 px-6">
          <div className="max-w-7xl mx-auto flex flex-wrap justify-between gap-8 md:gap-4 font-display font-black text-[11px] uppercase tracking-[0.2em] text-[#3A4D39]">
            <div className="flex items-center gap-3"><CheckCircle2 size={18} /> 100% Locked Ecosystem</div>
            <div className="flex items-center gap-3"><CheckCircle2 size={18} /> Science Market Vendors</div>
            <div className="flex items-center gap-3"><CheckCircle2 size={18} /> Zero Ghost Orders</div>
            <div className="flex items-center gap-3"><CheckCircle2 size={18} /> Structured Delivery Hand-offs</div>
          </div>
        </div>

        {/* --- PROBLEM: ORDINARY SPENDING --- */}
        <section className="py-24 px-6 max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="font-display text-4xl md:text-5xl font-black uppercase italic tracking-tighter text-[#1A2E22] mb-6">
              Standard wallets allow you to misuse your food budget.
            </h2>
            <p className="text-lg text-gray-500 font-medium">
              We watched students burn through their semester allowance on non-essentials in week 3. When sustenance is a variable, academic focus pays the price.
            </p>
          </div>
        </section>

        {/* --- ROLE BASED ENTRY POINTS --- */}
        <section className="bg-white py-24 px-6 border-y border-black/5 rounded-[4rem] mx-4 sm:mx-8 mb-24">
          <div className="max-w-7xl mx-auto">
            <div className="mb-16">
              <h2 className="font-display text-4xl font-black uppercase italic tracking-tighter text-[#1A2E22]">
                Campus Infrastructure. <br/> <span className="text-gray-400">Not just delivery.</span>
              </h2>
            </div>
            
            <div className="grid md:grid-cols-3 gap-8">
              {/* Student Role */}
              <div className="bg-[#F6F8F6] rounded-[3rem] p-10 border border-black/5 group hover:border-[#3A4D39] transition-colors relative overflow-hidden">
                <GraduationCap size={32} className="text-[#3A4D39] mb-8 transition-transform group-hover:scale-110" />
                <h3 className="font-display text-2xl font-black uppercase italic tracking-tighter mb-4 text-[#1A2E22]">For Students</h3>
                <p className="text-gray-500 font-medium mb-8 text-sm leading-relaxed">
                  Turn your allowance into Meal Credits. Order hot food directly to Casely Hayford, Valco, or your hall without the physical queue tax.
                </p>
                <button onClick={() => navigateTo('/start')} className="text-[10px] font-black uppercase tracking-[0.2em] text-[#3A4D39] flex items-center gap-2">
                  Create Account <ArrowRight size={14} />
                </button>
              </div>

              {/* Vendor Role */}
              <div className="bg-[#1A2E22] text-white rounded-[3rem] p-10 shadow-2xl relative overflow-hidden group">
                <Store size={32} className="text-[#A4C3A3] mb-8 transition-transform group-hover:scale-110" />
                <h3 className="font-display text-2xl font-black uppercase italic tracking-tighter mb-4">For Vendors</h3>
                <p className="text-white/70 font-medium mb-8 text-sm leading-relaxed">
                  Zero unpaid phone orders. Every order through ChopBox is pre-funded with locked Meal Credits, meaning guaranteed payout and batch routing.
                </p>
                <button onClick={() => navigateTo('/vendors/apply')} className="text-[10px] font-black uppercase tracking-[0.2em] text-[#A4C3A3] flex items-center gap-2">
                  Vendor Portal <ArrowRight size={14} />
                </button>
              </div>

              {/* Rider Role */}
              <div className="bg-white rounded-[3rem] p-10 border border-black/5 group hover:border-black transition-colors relative overflow-hidden">
                <Bike size={32} className="text-black mb-8 transition-transform group-hover:scale-110" />
                <h3 className="font-display text-2xl font-black uppercase italic tracking-tighter mb-4 text-[#1A2E22]">For Riders</h3>
                <p className="text-gray-500 font-medium mb-8 text-sm leading-relaxed">
                  Structured pickup zones at Science Market, optimized hall drop-offs, and verifiable earnings. No more chaotic delivery hunting.
                </p>
                <button onClick={() => navigateTo('/start')} className="text-[10px] font-black uppercase tracking-[0.2em] text-black flex items-center gap-2">
                  Join Fleet <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </section>

      </main>

      {/* --- FOOTER CTA --- */}
      <footer className="bg-[#1A2E22] py-24 px-6 text-center text-white relative z-10 overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'radial-gradient(white 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
        <div className="relative z-10 max-w-3xl mx-auto">
          <ShieldCheck size={48} className="text-[#A4C3A3] mx-auto mb-8" />
          <h2 className="font-display text-5xl md:text-6xl font-black uppercase italic tracking-tighter mb-10">
            Ready to secure <br/> your meals?
          </h2>
          <button
            onClick={handlePrimaryClick}
            className="rounded-full bg-white text-[#1A2E22] px-10 py-5 text-sm font-black uppercase tracking-widest shadow-2xl hover:bg-[#F6F8F6] transition-colors"
          >
            {isAuthenticated ? "Enter Dashboard" : "Get Started Now"}
          </button>
          <p className="text-[10px] font-black uppercase tracking-[0.6em] text-white/30 mt-16 pt-16 border-t border-white/10">
            ChopBox Infrastructure © 2026 • University of Cape Coast
          </p>
        </div>
      </footer>
    </div>
  );
};

export default PublicLandingPage;
