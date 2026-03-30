import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Wallet, Utensils, Truck, CheckCircle2, ArrowRight, ShoppingBag, Lock, ShieldCheck } from 'lucide-react';

const StepCard = ({ number, icon: Icon, title, desc }) => (
  <div className="cbx-card cbx-card-soft cbx-stack-lg group cursor-default relative z-10 text-left transition-transform duration-300 hover:-translate-y-1">
    <div className="mb-8 flex items-end justify-between border-b border-black/10 pb-4 group-hover:border-chop-moss transition-all">
      <Icon size={32} className="text-chop-moss group-hover:scale-110 transition-transform" />
      <span className="font-display font-black text-5xl text-chop-moss/20 group-hover:text-chop-moss/40 transition-colors tracking-tighter italic">
        {number}
      </span>
    </div>
    <h3 className="cbx-h3 uppercase italic text-chop-dark">{title}</h3>
    <p className="cbx-body max-w-[28ch] text-chop-muted">{desc}</p>
  </div>
);

const NAV_ITEMS = [
  { label: "Home", path: "/" },
  { label: "Why ChopBox", path: "/why-chopbox" },
  { label: "Process", path: "/process" },
  { label: "Vendors", path: "/vendors" },
];

const PublicLandingPage = ({ variant = "student", onPrimaryAction, onNavigate }) => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handlePwaInstallOrEnter = async () => {
    if (deferredPrompt) {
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

    if (typeof window !== "undefined") {
      window.location.assign(path);
    }
  };

  return (
    <div className="min-h-screen bg-chop-sage text-chop-dark font-sans selection:bg-chop-moss selection:text-white relative">

      {/* --- NAVIGATION --- */}
      <nav className="fixed top-0 w-full z-50 bg-chop-sage/90 backdrop-blur-xl border-b border-black/5">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-chop-moss rounded-lg flex items-center justify-center text-white font-black text-xs shadow-md">C</div>
            <span className="font-display font-bold text-xl tracking-tighter uppercase">ChopBox</span>
          </div>

          <div className="hidden md:flex items-center gap-10 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 font-display">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => navigateTo(item.path)}
                className="hover:text-chop-moss transition-colors"
              >
                {item.label}
              </button>
            ))}
          </div>

          <button onClick={handlePwaInstallOrEnter} className="cbx-btn cbx-btn-primary cbx-btn-sm">
            Enter App
          </button>
        </div>
      </nav>

      <main className="relative z-10">
        {/* --- HERO SECTION --- */}
        <header className="pt-28 md:pt-32 pb-12 px-6 max-w-7xl mx-auto flex items-center min-h-[70vh] md:min-h-[80vh]">
          <div className="grid lg:grid-cols-2 gap-12 items-center text-left w-full">
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8 }}>
              <div className="cbx-chip mb-6 text-chop-moss">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="cbx-eyebrow">Live at UCC Campus</span>
              </div>
              <h1 className="cbx-h1 mb-6 uppercase italic text-chop-dark">
                Sika no <br />
                ashi? <br />
                <span className="text-chop-moss">Not here.</span>
              </h1>
              <p className="cbx-body max-w-md mb-8 text-chop-muted">
                Never skip meals because you misused your money.
              </p>
              <button onClick={onPrimaryAction} className="cbx-btn cbx-btn-primary cbx-btn-lg mb-4 group">
                Get Started <ArrowRight size={16} />
              </button>
            </motion.div>

            <div className="relative justify-self-center lg:justify-self-end">
              <div className="aspect-[4/5] sm:aspect-[5/6] lg:aspect-square rounded-[3rem] overflow-hidden border border-white/10 bg-white/40 p-2">
                <img src="https://images.unsplash.com/photo-1523240795612-9a054b0db644?q=80&w=1000" className="w-full h-full object-cover grayscale-[0.2]" alt="UCC Life" />
              </div>
              {/* --- MEAL CREDIT BADGE --- */}
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 4, repeat: Infinity }}
                className="cbx-chip absolute -top-4 -right-4 rounded-2xl shadow-xl z-30"
              >
                <div className="w-6 h-6 bg-chop-moss rounded-full flex items-center justify-center text-[10px] text-white font-black">MC</div>
                <span className="cbx-small font-bold italic uppercase tracking-tighter text-chop-muted">1.00 MC = 1.00 GHS</span>
              </motion.div>
            </div>
          </div>
        </header>

        {/* --- THE IRON GATE --- */}
        <section className="pt-16 md:pt-24 pb-12 px-6 max-w-6xl mx-auto">
          <div className="bg-chop-dark text-white rounded-[3rem] p-10 lg:p-14 flex flex-col lg:flex-row gap-12 items-center justify-between overflow-hidden relative shadow-3xl shadow-chop-dark/10">
            <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
            <div className="absolute top-0 right-0 w-96 h-96 bg-chop-moss/20 blur-[100px] rounded-full -mr-40 -mt-40" />

            <div className="text-left relative z-10 flex-1">
              <div className="flex items-center gap-3 mb-4">
                <ShieldCheck className="text-chop-emerald" size={24} />
                <span className="cbx-eyebrow text-chop-emerald">Locked Ecosystem</span>
              </div>
              <h2 className="cbx-h2 mb-4 italic uppercase leading-none text-white">The Iron Gate.</h2>
              <p className="cbx-body mb-8 max-w-xl text-white/70">
                Standard wallets allow you to misuse your food budget. <br /> <br /> ChopBox converts your money into Meal Credits (MC). <br />Once it's in, it's for food only.
              </p>
              <div className="grid grid-cols-2 gap-x-8 gap-y-4 max-w-lg">
                {['Locked Credits', 'Science Market Vetted', 'Zero Misuse', 'UCC Express Delivery'].map((feat, i) => (
                  <div key={i} className="flex items-center gap-3 text-[9px] font-black uppercase tracking-[0.2em]">
                    <CheckCircle2 size={14} className="text-chop-emerald" /> {feat}
                  </div>
                ))}
              </div>
            </div>

            {/* --- INTERACTIVE LOCKED WALLET --- */}
            <motion.div
              whileHover={{ scale: 1.02, boxShadow: "0 0 40px rgba(16, 185, 129, 0.15)" }}
              className="relative z-10 w-full max-w-[320px] h-[220px] bg-white/5 rounded-[3rem] border border-white/10 flex items-center justify-center text-center p-8 transition-all hover:border-chop-emerald shadow-inner"
            >
              <div className="absolute top-4 right-6 text-white/10 font-display font-black text-4xl italic uppercase">UCC</div>
              <div className="w-full">
                <div className="w-12 h-12 bg-chop-emerald/20 rounded-xl flex items-center justify-center mx-auto mb-4 text-chop-emerald">
                  <Lock size={24} />
                </div>
                <p className="font-display font-black text-2xl tracking-tighter leading-none mb-1 uppercase italic">Locked Wallet</p>
                <p className="text-[8px] font-black uppercase tracking-[0.4em] text-white/30">Meal Credits (MC) Only</p>
                <div className="mt-6 flex justify-center gap-1">
                  {[1, 2, 3, 4].map(i => <div key={i} className="w-6 h-1 bg-chop-emerald/40 rounded-full" />)}
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* --- HOW IT WORKS --- */}
        <section className="py-24 px-6 max-w-7xl mx-auto">
          <div className="mb-16 text-center lg:text-left">
            <span className="cbx-eyebrow block mb-3">UCC Wavelength</span>
            <h2 className="cbx-h2 uppercase italic text-chop-dark">How it works.</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-8 relative z-10">
            <StepCard
              number="01"
              icon={Wallet}
              title="Secure"
              desc="Load your MC before the semester heat starts. Once it's in, it's strictly for food."
            />
            <StepCard
              number="02"
              icon={Utensils}
              title="Order"
              desc="Skip the queues at Science Market or CALC. Order from vetted spots in seconds."
            />
            <StepCard
              number="03"
              icon={Truck}
              title="Chop"
              desc="Hot, fresh meals ready for pickup or delivered straight to Casely Hayford, Valco, or your Hall."
            />
          </div>
        </section>
      </main>

      {/* --- FOOTER --- */}
      <footer className="bg-white py-20 px-6 text-center border-t border-black/5 relative z-10">
        <h2 className="cbx-h2 mb-6 uppercase italic text-chop-dark">Ready to secure your meals?</h2>
        <button onClick={handlePwaInstallOrEnter} className="cbx-btn cbx-btn-primary cbx-btn-lg">
          Start Eating Better
        </button>
        <p className="cbx-small mt-12 font-black uppercase tracking-[0.5em] text-gray-300">ChopBox © 2026 • Cape Coast</p>
      </footer>
    </div>
  );
};

export default PublicLandingPage;
