import React from 'react';
import { motion } from 'framer-motion';
import { GraduationCap, Store, Bike } from 'lucide-react';

const RoleCard = ({ icon: Icon, role, title, desc, onEnter, onExplore, btnColor, topBorder }) => (
  <motion.div
    whileHover={{ y: -8 }}
    className="group relative bg-white rounded-[2.5rem] p-10 border border-black/5 shadow-2xl overflow-hidden"
  >
    <div className={`absolute top-0 left-0 w-full h-2 ${topBorder}`} />

    <div className="relative z-10 text-left">
      <div className="w-14 h-14 bg-chop-sage rounded-2xl flex items-center justify-center mb-8 group-hover:scale-110 transition-transform">
        <Icon className="text-chop-moss" size={28} />
      </div>

      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 block mb-2">{role}</span>
      <h3 className="text-2xl font-display font-extrabold mb-4 text-chop-dark">{title}</h3>
      <p className="text-sm text-gray-400 leading-relaxed mb-10">{desc}</p>

      <div className="flex flex-col gap-3">
        <button
          onClick={onEnter}
          className={`w-full py-4 rounded-xl text-white font-bold text-[11px] uppercase tracking-widest transition-all ${btnColor} hover:brightness-110 active:scale-95 shadow-lg shadow-black/5`}
        >
          Enter App
        </button>
        <button
          onClick={onExplore}
          className="w-full py-4 rounded-xl text-chop-moss font-bold text-[10px] uppercase tracking-widest border border-chop-moss/10 hover:bg-chop-sage transition-all"
        >
          Explore Details
        </button>
      </div>
    </div>
  </motion.div>
);

export default function PremiumRoleGateway({ onEnterRole, onExploreRole }) {
  return (
    <div className="min-h-screen bg-chop-sage flex flex-col items-center justify-center px-6 py-20">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-chop-moss/5 via-transparent to-transparent pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-2xl mb-16 relative z-10"
      >
        <div className="flex justify-center mb-8">
          <div className="w-10 h-10 bg-chop-moss rounded-xl flex items-center justify-center text-white font-black text-sm">C</div>
        </div>
        <h1 className="text-6xl font-display font-extrabold tracking-tighter mb-6 text-chop-dark">
          Welcome to <br />ChopBox
        </h1>
        <p className="text-gray-500 font-medium">Please select your portal to continue.</p>
      </motion.div>

      <div className="grid md:grid-cols-3 gap-8 max-w-6xl w-full relative z-10">
        <RoleCard
          role="Student"
          icon={GraduationCap}
          title="Campus Life"
          desc="Manage your meal credits, order food, and stay within your budget."
          btnColor="bg-chop-moss"
          topBorder="bg-chop-moss"
          onEnter={() => onEnterRole('student')}
          onExplore={() => onExploreRole('/student')}
        />
        <RoleCard
          role="Vendor"
          icon={Store}
          title="Partner Hub"
          desc="Manage your kitchen, track live orders, and grow your campus business."
          btnColor="bg-emerald-600"
          topBorder="bg-emerald-600"
          onEnter={() => onEnterRole('vendor')}
          onExplore={() => onExploreRole('/vendor')}
        />
        <RoleCard
          role="Rider"
          icon={Bike}
          title="Dispatch"
          desc="Accept delivery tasks, optimize your routes, and track your earnings."
          btnColor="bg-slate-800"
          topBorder="bg-slate-800"
          onEnter={() => onEnterRole('rider')}
          onExplore={() => onExploreRole('/rider')}
        />
      </div>

      <footer className="mt-20 text-gray-400 text-[10px] font-bold uppercase tracking-[0.3em] relative z-10">
        Never Skip Meals Because You Misused Your Food Budget
      </footer>
    </div>
  );
}