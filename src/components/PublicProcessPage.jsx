import React from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, Wallet, Lock, Smartphone, Banknote, MapPin, PackageCheck, ShieldAlert, BadgeCheck, Zap } from 'lucide-react';

const ProcessStep = ({ number, icon: Icon, title, desc, locked }) => (
  <div className={`relative rounded-[3rem] p-10 lg:p-12 mb-6 shadow-sm border ${locked ? 'bg-[#1A2E22] text-white border-white/10' : 'bg-white border-black/5 text-[#1A2E22]'}`}>
    <div className="absolute top-10 right-10 text-[6rem] font-display font-black italic tracking-tighter opacity-5 leading-none select-none pointer-events-none">
      0{number}
    </div>
    
    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-8 ${locked ? 'bg-white/10 text-[#A4C3A3]' : 'bg-[#F6F8F6] text-[#3A4D39]'}`}>
      <Icon size={32} />
    </div>
    
    <div className="flex flex-col md:flex-row md:items-end gap-6 relative z-10">
      <div className="flex-1">
        <h3 className="font-display text-3xl font-black uppercase italic tracking-tighter mb-4 leading-none">
          {title}
        </h3>
        <p className={`text-sm md:text-base font-medium max-w-xl ${locked ? 'text-white/60' : 'text-gray-500'}`}>
          {desc}
        </p>
      </div>
      {locked && (
        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-[#A4C3A3]">
          <Lock size={14} /> Ecosystem Lock Active
        </div>
      )}
    </div>
  </div>
);

const RoleBenefit = ({ title, activeLabel, desc }) => (
  <div className="bg-[#F6F8F6] rounded-[2rem] p-8 border border-black/5">
    <div className="flex justify-between items-center mb-4">
      <h4 className="font-display text-xl font-black uppercase italic tracking-tighter text-[#1A2E22]">{title}</h4>
      <span className="text-[9px] font-black uppercase tracking-[0.2em] bg-[#E2E8E4] text-[#3A4D39] px-3 py-1 rounded-full">{activeLabel}</span>
    </div>
    <p className="text-sm font-medium text-gray-500 leading-relaxed">{desc}</p>
  </div>
);

export default function PublicProcessPage({ onBackHome, onOpenAuth }) {
  return (
    <div className="w-full relative font-sans pb-24 selection:bg-[#3A4D39] selection:text-white overflow-hidden">
      {/* Ambient Motifs */}
      <div className="absolute top-60 -left-10 text-[#3A4D39] opacity-[0.03] rotate-12 pointer-events-none">
        <Banknote size={400} strokeWidth={1} />
      </div>
      <div className="absolute top-[1200px] -right-20 text-[#3A4D39] opacity-[0.03] -rotate-12 pointer-events-none">
        <MapPin size={400} strokeWidth={1} />
      </div>
      {/* 1. HEADER */}
      <header className="mx-auto max-w-4xl px-6 pt-32 pb-20 text-center">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
          <div className="mb-8 inline-flex items-center gap-3 rounded-full border border-black/5 bg-white px-4 py-2 shadow-sm cursor-pointer" onClick={onBackHome}>
            <span className="w-2 h-2 rounded-full bg-[#1A2E22]" />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#1A2E22]">
              System Architecture
            </span>
          </div>

          <h1 className="mb-10 font-display text-5xl font-black uppercase italic leading-[0.85] tracking-tighter text-[#1A2E22] md:text-7xl">
            The Protected <br />
            Feeding <span className="text-[#3A4D39]">Flow.</span>
          </h1>

          <p className="mx-auto max-w-2xl text-xl font-medium leading-relaxed text-gray-500">
             Trace the journey of a single cedi as it enters the ChopBox ecosystem and becomes a guaranteed hot meal at your campus door.
          </p>
        </motion.div>
      </header>

      {/* 2. THE TIMELINE */}
      <section className="mx-auto max-w-4xl px-6 relative">
        <ProcessStep
          number={1}
          icon={Wallet}
          title="User Funds Wallet"
          desc="Deposit GHS via Paystack or Mobile Money. Parents can fund student accounts directly from home."
        />
        
        <div className="flex justify-center -my-3 relative z-10"><ArrowDown className="text-[#3A4D39]/30" size={32} /></div>
        
        <ProcessStep
          locked={true}
          number={2}
          icon={Lock}
          title="The Iron Gate Bypass"
          desc="Funds are permanently converted into Meal Credits (MC) at a strictly audited 1:1 ratio. The money can no longer leave the app or be spent on airtime or physical goods."
        />
        
        <div className="flex justify-center -my-3 relative z-10"><ArrowDown className="text-[#3A4D39]/30" size={32} /></div>
        
        <ProcessStep
          number={3}
          icon={Smartphone}
          title="Student Places Order"
          desc="Browse vetted Science Market vendors. Order in seconds using your MC balance."
        />
        
        <div className="flex justify-center -my-3 relative z-10"><ArrowDown className="text-[#3A4D39]/30" size={32} /></div>
        
        <ProcessStep
          number={4}
          icon={Banknote}
          title="Vendor Receives Prepaid Demand"
          desc="The kitchen receives an order that is 100% pre-funded. They no longer worry about ghost customers or 'pay on delivery' cancellations."
        />

        <div className="flex justify-center -my-3 relative z-10"><ArrowDown className="text-[#3A4D39]/30" size={32} /></div>

        <ProcessStep
          number={5}
          icon={MapPin}
          title="Structured Rider Pickup"
          desc="ChopBox groups orders headed to the same halls. Verified riders pick up batched deliveries, moving faster with zero friction."
        />

        <div className="flex justify-center -my-3 relative z-10"><ArrowDown className="text-[#3A4D39]/30" size={32} /></div>

        <ProcessStep
          number={6}
          icon={PackageCheck}
          title="Student Eats"
          desc="Hot, reliable meals dropped off safely. Escrow releases the MCs to the Vendor and Rider for direct local bank payout."
        />
      </section>

      {/* 3. ORDINARY VS CHOPBOX (Why it's better) */}
      <section className="mx-auto max-w-7xl px-6 py-32">
        <div className="bg-white rounded-[4rem] border border-black/5 p-12 lg:p-20 text-center">
          <BadgeCheck size={48} className="mx-auto text-[#10B981] mb-8" />
          <h2 className="font-display text-4xl lg:text-5xl font-black uppercase italic leading-none tracking-tighter text-[#1A2E22] mb-8">
            Why campus fit matters.
          </h2>
          <p className="max-w-2xl mx-auto text-lg font-medium text-gray-500 mb-16">
            SaaS platforms treat all users the same. Campus feeding is a high-volume, hyper-local logistical challenge. ChopBox was built specifically to absorb the exact stress points of University living.
          </p>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 text-left">
            <RoleBenefit title="Student" activeLabel="Security" desc="Your food budget is locked in. Zero risk of starvation in week 5 because of bad spending habits or distractions." />
            <RoleBenefit title="Vendor" activeLabel="Volume" desc="Every order arriving on your dashboard is already paid. Prepare meals with total financial confidence." />
            <RoleBenefit title="Rider" activeLabel="Efficiency" desc="No hunting for individual cash payments across campus. Pre-paid batched drop-offs." />
            <RoleBenefit title="Admin" activeLabel="Control" desc="Full real-time visibility into the health of campus sustenance, vendor compliance, and rider activity." />
          </div>
        </div>
      </section>

      {/* 4. FOOTER */}
      <footer className="text-center pt-8">
        <button
          onClick={onOpenAuth}
          className="mx-auto flex items-center gap-4 rounded-full bg-[#3A4D39] px-10 py-5 text-xs font-black uppercase tracking-[0.15em] text-white shadow-xl hover:-translate-y-1 transition-transform"
        >
          Get Started <Zap size={18} />
        </button>
      </footer>
    </div>
  );
}
