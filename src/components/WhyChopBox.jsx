import React from "react";
import { motion } from "framer-motion";
import {
  Lock,
  ShieldCheck,
  Clock,
  Heart,
  ArrowRight,
  Zap,
  Target,
  Landmark,
  ShieldAlert,
  CheckCircle2,
} from "lucide-react";

const ManifestoBlock = ({ icon: Icon, title, desc, highlight }) => (
  <div className="group relative overflow-hidden rounded-[4rem] border border-black/5 bg-white p-12 transition-all duration-700 hover:shadow-2xl">
    <div className="absolute -right-16 -top-16 h-32 w-32 rounded-full bg-chop-moss/5 blur-3xl transition-colors group-hover:bg-chop-moss/10" />
    <div className="mb-10 flex h-14 w-14 items-center justify-center rounded-2xl bg-chop-sage text-chop-moss transition-transform duration-500 group-hover:scale-110">
      <Icon size={28} strokeWidth={1.5} />
    </div>
    <span className="mb-4 block text-[10px] font-black uppercase tracking-[0.4em] text-chop-moss/40">
      {highlight}
    </span>
    <h4 className="mb-6 font-display text-3xl font-black uppercase italic leading-none tracking-tighter text-chop-dark">
      {title}
    </h4>
    <p className="max-w-xs text-sm font-medium leading-relaxed text-gray-500">
      {desc}
    </p>
  </div>
);

const WhyChopBox = ({ onNavigate }) => {
  return (
    <div className="min-h-screen bg-chop-sage pb-20 font-sans text-chop-dark selection:bg-chop-moss selection:text-white">
      {/* 1. MANIFESTO HEADER */}
      <header className="mx-auto max-w-7xl px-6 pb-24 pt-40">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1 }}
        >
          <div className="mb-10 inline-flex items-center gap-3 rounded-full border border-black/5 bg-white px-4 py-2 shadow-sm">
            <Landmark size={14} className="text-chop-moss" />
            <span className="text-[10px] font-black uppercase tracking-widest text-chop-dark">
              Campus Infrastructure v1.0
            </span>
          </div>

          <h1 className="mb-12 font-display text-7xl font-extrabold uppercase italic leading-[0.8] tracking-tighter text-chop-dark lg:text-[10rem]">
            Sustenance <br />
            Is Not a <br />
            <span className="text-chop-moss">Variable.</span>
          </h1>

          <p className="max-w-3xl border-l-4 border-chop-moss pl-8 text-2xl font-medium leading-snug text-gray-500">
            ChopBox was built to solve a single, systemic failure: the “Sika
            Leak.” We convert volatile student allowances into stable, locked
            feeding credits.
          </p>
        </motion.div>
      </header>

      {/* 2. SYSTEMIC FAILURE */}
      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="mb-20 grid items-end gap-24 lg:grid-cols-2">
          <div>
            <h2 className="mb-6 font-display text-5xl font-black uppercase italic leading-none tracking-tighter">
              The Failure of <br /> “Food Money.”
            </h2>
            <p className="max-w-md font-medium text-gray-500">
              Traditional wallets don’t care about your dinner. ChopBox does.
            </p>
          </div>

          <div className="flex gap-4">
            <div className="flex items-center gap-3 rounded-2xl border border-black/5 bg-white px-6 py-4 shadow-sm">
              <ShieldAlert className="text-red-500" size={18} />
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                Status: Vulnerable
              </span>
            </div>
          </div>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          <ManifestoBlock
            icon={Zap}
            highlight="The Spending Leak"
            title="Sika No Ashi?"
            desc="GHS 50 meant for a meal at Science Market should not become ‘emergency’ data. We lock the gate."
          />
          <ManifestoBlock
            icon={Clock}
            highlight="Academic Drain"
            title="The Queue Tax"
            desc="You are at UCC to study, not to wait. Queueing at CALC during peak hours is a tax on your degree."
          />
          <ManifestoBlock
            icon={Target}
            highlight="Logistic Chaos"
            title="Rider Friction"
            desc="Unverified riders and vague drop-offs create delivery chaos. We standardize the halls."
          />
        </div>
      </section>

      {/* 3. MEAL CREDIT STANDARD */}
      <section className="px-6 py-24">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[5rem] bg-chop-dark p-12 text-white shadow-2xl lg:p-24">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.05]"
            style={{
              backgroundImage: "radial-gradient(#fff 1px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          />
          <div className="absolute bottom-0 right-0 h-full w-full translate-x-1/2 translate-y-1/2 rounded-full bg-chop-moss/10 blur-[120px]" />

          <div className="relative z-10 grid gap-20 lg:grid-cols-2">
            <div className="flex flex-col justify-center text-left">
              <h2 className="mb-10 font-display text-6xl font-black uppercase italic leading-none tracking-tighter lg:text-8xl">
                Meal Credits. <br />
                <span className="text-chop-emerald">Locked Sika.</span>
              </h2>

              <p className="mb-12 max-w-lg text-lg font-medium leading-relaxed text-white/40">
                By converting Ghana Cedis into Meal Credits (MC), we create a
                protected economy within the UCC campus. Once money is
                ChopBoxed, it stays reserved for food inside the ecosystem.
              </p>

              <div className="space-y-6">
                {[
                  "1.00 MC = 1.00 GHS Fixed Value",
                  "Zero External Spend Capability",
                  "Vetted Science Market Network",
                ].map((text, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-4 text-[10px] font-black uppercase tracking-[0.3em] text-chop-emerald"
                  >
                    <CheckCircle2 size={16} />
                    {text}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-center rounded-[3rem] border border-white/10 bg-white/5 p-12 text-center backdrop-blur-xl">
              <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-3xl bg-chop-emerald/20 shadow-inner">
                <Lock size={40} className="text-chop-emerald" />
              </div>
              <p className="mb-2 font-display text-4xl font-black uppercase italic tracking-tighter">
                MC Locked
              </p>
              <p className="text-[10px] font-black uppercase tracking-[0.5em] text-white/30">
                Institution Grade Security
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. TRUST PILLARS */}
      <section className="mx-auto grid max-w-7xl gap-12 px-6 py-32 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-[4rem] border border-black/5 bg-white p-16 text-left transition-colors hover:border-chop-moss">
          <div>
            <Heart className="mb-8 text-chop-moss" size={32} />
            <h3 className="mb-6 font-display text-4xl font-black uppercase italic leading-none">
              For the <br /> Student.
            </h3>
            <p className="font-medium leading-relaxed text-gray-500">
              Survival is no longer a guessing game. Focus on your GPA; your MC
              has your meals covered.
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between bg-chop-dark p-16 text-left text-white shadow-2xl rounded-[4rem]">
          <div>
            <ShieldCheck className="mb-8 text-chop-emerald" size={32} />
            <h3 className="mb-6 font-display text-4xl font-black uppercase italic leading-none">
              For the <br /> Funder.
            </h3>
            <p className="font-medium leading-relaxed text-white/40">
              Absolute transparency. Know that the allowance you send to UCC is
              powering performance, not distractions.
            </p>
          </div>
        </div>
      </section>

      {/* FOOTER CTA */}
      <footer className="pb-10 pt-20 text-center">
        <motion.button
          whileHover={{ scale: 1.05 }}
          onClick={() => onNavigate?.("/start")}
          className="group mx-auto flex items-center gap-6 rounded-full bg-chop-moss px-16 py-8 text-[12px] font-black uppercase tracking-widest text-white shadow-2xl transition-all"
        >
          Secure Your Semester <ArrowRight size={20} />
        </motion.button>

        <p className="mt-12 text-[9px] font-black uppercase tracking-[0.6em] text-gray-300">
          ChopBox Infrastructure • Campus Ecosystem
        </p>
      </footer>
    </div>
  );
};

export default WhyChopBox;