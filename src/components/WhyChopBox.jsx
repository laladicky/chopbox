import React from "react";
import { motion } from "framer-motion";
import { Lock, ShieldCheck, Clock, ArrowRight, Zap, Target, Landmark, ShieldAlert, CheckCircle2, PackageX, TrendingDown } from "lucide-react";

const ManifestoBlock = ({ icon: Icon, highlight, title, desc }) => (
  <div className="group relative overflow-hidden rounded-[3rem] border border-black/5 bg-[#F6F8F6] p-10 transition-all duration-500 hover:border-[#3A4D39] hover:shadow-xl">
    <div className="mb-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#3A4D39] shadow-sm transition-transform duration-500 group-hover:scale-110">
      <Icon size={24} strokeWidth={2} />
    </div>
    <span className="mb-3 block text-[10px] font-black uppercase tracking-[0.3em] text-[#3A4D39]/60">
      {highlight}
    </span>
    <h4 className="mb-4 font-display text-2xl font-black uppercase italic leading-none tracking-tighter text-[#1A2E22]">
      {title}
    </h4>
    <p className="text-sm font-medium leading-relaxed text-gray-500">
      {desc}
    </p>
  </div>
);

const WhyChopBox = ({ onNavigate }) => {
  return (
    <div className="w-full relative bg-white pb-24 font-sans text-[#1A2E22] selection:bg-[#3A4D39] selection:text-white overflow-hidden">
      {/* Subtle Ambient Motifs */}
      <div className="absolute top-20 right-0 text-[#3A4D39] opacity-[0.02] -rotate-12 pointer-events-none">
        <Landmark size={500} strokeWidth={1} />
      </div>
      <div className="absolute top-[800px] -left-32 text-[#3A4D39] opacity-[0.02] rotate-[24deg] pointer-events-none">
        <ShieldAlert size={400} strokeWidth={1} />
      </div>
      
      {/* 1. MANIFESTO HEADER */}
      <header className="mx-auto max-w-4xl px-6 pt-32 pb-20 text-center relative z-10">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1 }}>
          <div className="mb-8 inline-flex items-center gap-3 rounded-full border border-black/5 bg-[#F6F8F6] px-4 py-2 shadow-sm">
            <Landmark size={14} className="text-[#3A4D39]" />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#1A2E22]">
              The Core Problem
            </span>
          </div>

          <h1 className="mb-10 font-display text-5xl font-black uppercase italic leading-[0.85] tracking-tighter text-[#1A2E22] md:text-7xl">
            Sustenance <br />
            Is Not a <br />
            <span className="text-[#3A4D39]">Variable.</span>
          </h1>

          <p className="mx-auto max-w-2xl text-xl font-medium leading-relaxed text-gray-500">
            ChopBox was built to solve a single, systemic failure at the University of Cape Coast: the “Food Money Leak.” We convert volatile cash allowances into stable, mathematically locked feeding infrastructure.
          </p>
        </motion.div>
      </header>

      {/* 2. SYSTEMIC FAILURE */}
      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="mb-16 grid items-end gap-12 lg:grid-cols-2">
          <div>
            <h2 className="mb-6 font-display text-4xl font-black uppercase italic leading-none tracking-tighter">
              The Failure of <br /> “Open Wallets.”
            </h2>
            <p className="max-w-md font-medium text-gray-500 text-lg">
              Traditional mobile money doesn't care if you eat. It allows meal funds to drift into data, transport, and emergencies.
            </p>
          </div>
          <div className="flex justify-start lg:justify-end">
            <div className="flex items-center gap-3 rounded-2xl border border-red-500/10 bg-red-50 px-6 py-4 text-red-700">
              <TrendingDown size={18} />
              <span className="text-[10px] font-black uppercase tracking-widest">
                High Risk: Allowance Depletion
              </span>
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <ManifestoBlock
            icon={Zap}
            highlight="Student Risk"
            title="The Sika Break"
            desc="GHS 100 meant for a week of hot meals at Science Market often becomes 'emergency' spending by Tuesday."
          />
          <ManifestoBlock
            icon={Clock}
            highlight="Academic Drain"
            title="The Queue Tax"
            desc="You are at UCC to study, not wait. A 40-minute physical queue at CALC during peak hours is a tax on your GPA."
          />
          <ManifestoBlock
            icon={PackageX}
            highlight="Vendor Risk"
            title="Ghost Orders"
            desc="Vendors lose thousands to 'pay-on-delivery' orders that are never picked up. Open orders create massive business uncertainty."
          />
          <ManifestoBlock
            icon={Target}
            highlight="Logistic Chaos"
            title="Rider Friction"
            desc="Unverified riders and vague, unstructured drop-offs create delivery chaos across Casely Hayford and Valco."
          />
        </div>
      </section>

      {/* 3. MEAL CREDIT STANDARD */}
      <section className="px-6 py-20">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[4rem] bg-[#1A2E22] p-12 text-white shadow-2xl lg:p-20">
          <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: "radial-gradient(white 1.5px, transparent 1.5px)", backgroundSize: "32px 32px" }} />
          <div className="absolute top-0 right-0 h-[600px] w-[600px] translate-x-1/3 -translate-y-1/3 rounded-full bg-[#3A4D39]/20 blur-[100px]" />

          <div className="relative z-10 grid gap-16 lg:grid-cols-2 items-center">
            <div className="text-left">
              <h2 className="mb-8 font-display text-5xl font-black uppercase italic leading-[0.9] tracking-tighter lg:text-7xl">
                Meal Credits. <br />
                <span className="text-[#A4C3A3]">Locked Sika.</span>
              </h2>

              <p className="mb-10 max-w-lg text-lg font-medium leading-relaxed text-white/60">
                By strictly converting Ghana Cedis into Meal Credits (MC), we create a
                protected micro-economy. Once money is ChopBoxed, it stays reserved for food inside the network.
              </p>

              <div className="space-y-5">
                {[
                  "Math-backed 1.00 MC = 1.00 GHS Value",
                  "Zero ability to withdraw or divert funds",
                  "Exclusively vetted campus vendor network",
                ].map((text, i) => (
                  <div key={i} className="flex items-center gap-4 text-xs font-black uppercase tracking-[0.2em] text-[#A4C3A3]">
                    <CheckCircle2 size={18} />
                    {text}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-center rounded-[3rem] border border-white/10 bg-white/5 p-12 text-center backdrop-blur-xl">
              <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-full bg-[#A4C3A3]/20 shadow-inner">
                <Lock size={40} className="text-[#A4C3A3]" />
              </div>
              <p className="mb-3 font-display text-4xl font-black uppercase italic tracking-tighter">
                MC Institutional Lock
              </p>
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40">
                No bypasses. No exceptions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER CTA */}
      <footer className="pb-10 pt-24 text-center">
        <button
          onClick={() => {
            if (typeof onNavigate === 'function') {
              onNavigate("/start?role=student");
            } else {
              window.location.assign("/start?role=student");
            }
          }}
          className="mx-auto flex items-center gap-4 rounded-full bg-[#3A4D39] px-10 py-5 text-xs font-black uppercase tracking-[0.15em] text-white shadow-xl hover:bg-[#1A2E22] transition-colors"
        >
          Secure Your Semester <ArrowRight size={18} />
        </button>

        <p className="mt-16 text-[10px] font-black uppercase tracking-[0.4em] text-gray-400">
           ChopBox • University of Cape Coast
        </p>
      </footer>
    </div>
  );
};

export default WhyChopBox;
