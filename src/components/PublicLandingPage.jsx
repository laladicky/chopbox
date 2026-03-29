import React from 'react';
import { motion } from 'framer-motion';
import { Wallet, Utensils, Truck, CheckCircle2, ArrowRight, ShoppingBag, Lock, ShieldCheck } from 'lucide-react';

const StepCard = ({ number, icon: Icon, title, desc }) => (
  <div className="group cursor-default relative z-10 bg-white/60 backdrop-blur-md p-8 rounded-[3rem] border border-black/5 hover:bg-white transition-all duration-500 shadow-sm hover:shadow-2xl text-left">
    <div className="mb-8 flex items-end justify-between border-b border-black/10 pb-4 group-hover:border-chop-moss transition-all">
      <Icon size={32} className="text-chop-moss group-hover:scale-110 transition-transform" />
      <span className="font-display font-black text-5xl text-chop-moss/20 group-hover:text-chop-moss/40 transition-colors tracking-tighter italic">
        {number}
      </span>
    </div>
    <h3 className="text-2xl font-display font-bold mb-4 tracking-tight uppercase italic text-chop-dark">{title}</h3>
    <p className="text-gray-500 text-sm leading-relaxed font-medium">{desc}</p>
  </div>
);

const PublicLandingPage = ({ variant = "student", onPrimaryAction }) => {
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
            <a href="/" className="hover:text-chop-moss transition-colors">Home</a>
            <a href="/why-chopbox" className="hover:text-chop-moss transition-colors">Why ChopBox</a>
            <a href="/how-it-works" className="hover:text-chop-moss transition-colors">Process</a>
            <a href="/vendors" className="hover:text-chop-moss transition-colors">Vendors</a>
          </div>

          <button onClick={onPrimaryAction} className="px-6 py-3 bg-chop-moss text-white text-[10px] font-black uppercase tracking-[0.2em] rounded-full shadow-lg shadow-chop-moss/20 hover:scale-105 transition-all">
            Enter App
          </button>
        </div>
      </nav>

      <main className="relative z-10">
        {/* --- HERO SECTION --- */}
        <header className="h-[90vh] min-h-[600px] pt-32 pb-10 px-6 max-w-7xl mx-auto flex items-center">
          <div className="grid lg:grid-cols-2 gap-12 items-center text-left w-full">
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8 }}>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-black/5 mb-6 text-chop-moss">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-black uppercase tracking-widest font-display">Live at UCC Campus</span>
              </div>
              <h1 className="text-6xl lg:text-9xl font-display font-extrabold leading-[0.85] mb-6 tracking-tighter uppercase italic text-chop-dark">
                Sika no <br />
                ashi? <br />
                <span className="text-chop-moss">Not here.</span>
              </h1>
              <p className="text-lg text-gray-500 max-w-md mb-8 leading-relaxed font-medium">
                Never skip meals because you misused your food budget. Lock your credits and eat like a don at UCC.
              </p>
              <button onClick={onPrimaryAction} className="mb-4 group flex items-center gap-4 px-12 py-5 bg-chop-moss text-white font-black uppercase tracking-widest text-[11px] rounded-full shadow-2xl hover:gap-6 transition-all shadow-chop-moss/20">
                Get Started <ArrowRight size={16} />
              </button>
            </motion.div>

            <div className="relative justify-self-center lg:justify-self-end">
              <div className="aspect-square w-full max-w-sm md:max-w-md lg:max-w-[480px] bg-white rounded-[4rem] overflow-hidden border-[12px] border-white shadow-3xl rotate-2">
                <img src="https://images.unsplash.com/photo-1523240795612-9a054b0db644?q=80&w=1000" className="w-full h-full object-cover grayscale-[0.2]" alt="UCC Life" />
              </div>
              {/* --- MEAL CREDIT BADGE --- */}
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 4, repeat: Infinity }}
                className="absolute -top-4 -right-4 bg-white/90 backdrop-blur-md px-4 py-2 rounded-2xl shadow-xl border border-black/5 flex items-center gap-2 z-30"
              >
                <div className="w-6 h-6 bg-chop-moss rounded-full flex items-center justify-center text-[10px] text-white font-black">MC</div>
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-tighter">1.00 MC = 1.00 GHS</span>
              </motion.div>
            </div>
          </div>
        </header>

        {/* --- THE IRON GATE --- */}
        <section className="py-12 px-6 max-w-6xl mx-auto">
          <div className="bg-chop-dark text-white rounded-[4rem] p-10 lg:p-14 flex flex-col lg:flex-row gap-12 items-center justify-between overflow-hidden relative shadow-3xl shadow-chop-dark/10">
            <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
            <div className="absolute top-0 right-0 w-96 h-96 bg-chop-moss/20 blur-[100px] rounded-full -mr-40 -mt-40" />

            <div className="text-left relative z-10 flex-1">
              <div className="flex items-center gap-3 mb-4">
                <ShieldCheck className="text-chop-emerald" size={24} />
                <span className="text-[10px] font-black uppercase tracking-[0.4em] text-chop-emerald">Locked Ecosystem</span>
              </div>
              <h2 className="text-5xl lg:text-7xl font-display font-extrabold tracking-tighter mb-4 italic uppercase leading-none">The Iron Gate.</h2>
              <p className="text-white/50 mb-8 text-md leading-relaxed font-medium max-w-xl">
                Standard wallets allow you to misuse your food budget. <br /> <br /> ChopBox converts your money into **Meal Credits (MC)**. <br />Once it's in, it's for food only.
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
              className="relative z-10 w-full max-w-[320px] h-[220px] bg-white/5 rounded-[2.5rem] border border-white/10 flex items-center justify-center text-center p-8 transition-all hover:border-chop-emerald shadow-inner"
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
            <span className="text-[10px] font-black uppercase tracking-[0.4em] text-chop-moss block mb-3">UCC Wavelength</span>
            <h2 className="text-5xl lg:text-[6rem] font-display font-extrabold tracking-tighter leading-[0.9] uppercase italic text-chop-dark">How it works.</h2>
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
        <h2 className="text-4xl font-display font-extrabold mb-6 tracking-tight uppercase italic text-chop-dark">Ready to secure your meals?</h2>
        <button onClick={onPrimaryAction} className="px-12 py-6 bg-chop-moss text-white font-black uppercase tracking-widest text-[11px] rounded-full shadow-xl shadow-chop-moss/20">
          Start Eating Better
        </button>
        <p className="mt-12 text-[9px] font-black uppercase tracking-[0.5em] text-gray-300">ChopBox © 2026 • Cape Coast</p>
      </footer>
    </div>
  );
};

export default PublicLandingPage;