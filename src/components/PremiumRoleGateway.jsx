import React from 'react';
import { motion } from 'framer-motion';
import { GraduationCap, Store, Bike } from 'lucide-react';

const RoleCard = ({ icon: Icon, role, title, desc, onEnter, onExplore, topBorder }) => (
  <motion.div
    whileHover={{ y: -8 }}
    className="cbx-card cbx-card-default group relative overflow-hidden"
  >
    <div className={`absolute top-0 left-0 w-full h-2 ${topBorder}`} />

    <div className="cbx-stack-lg relative z-10 text-left">
      <div className="w-14 h-14 bg-chop-sage rounded-2xl flex items-center justify-center mb-8 group-hover:scale-110 transition-transform">
        <Icon className="text-chop-moss" size={28} />
      </div>

      <span className="cbx-eyebrow block">{role}</span>
      <h3 className="cbx-h3 text-chop-dark">{title}</h3>
      <p className="cbx-body">{desc}</p>

      <div className="flex flex-col gap-3">
        <button
          onClick={onEnter}
          className="cbx-btn cbx-btn-primary w-full"
        >
          Enter App
        </button>
        <button
          onClick={onExplore}
          className="cbx-btn cbx-btn-secondary w-full"
        >
          Explore Details
        </button>
      </div>
    </div>
  </motion.div>
);

export default function PremiumRoleGateway({ onEnterRole, onExploreRole, onOpenVendorApply }) {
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
        <h1 className="cbx-h2 mb-6 text-chop-dark">
          Welcome to <br />ChopBox
        </h1>
        <p className="cbx-body">Please select your portal to continue.</p>
      </motion.div>

      <div className="grid md:grid-cols-3 gap-8 max-w-6xl w-full relative z-10">
        <RoleCard
          role="Student"
          icon={GraduationCap}
          title="Campus Life"
          desc="Manage your meal credits, order food, and stay within your budget."
          topBorder="bg-chop-moss"
          onEnter={() => onEnterRole('student')}
          onExplore={() => onExploreRole('student')}
        />
        <RoleCard
          role="Vendor"
          icon={Store}
          title="Partner Hub"
          desc="Manage your kitchen, track live orders, and grow your campus business."
          topBorder="bg-emerald-600"
          onEnter={() => onEnterRole('vendor')}
          onExplore={() => onExploreRole('vendor')}
        />
        <RoleCard
          role="Rider"
          icon={Bike}
          title="Dispatch"
          desc="Accept delivery tasks, optimize your routes, and track your earnings."
          topBorder="bg-slate-800"
          onEnter={() => onEnterRole('rider')}
          onExplore={() => onExploreRole('rider')}
        />
      </div>

      {typeof onOpenVendorApply === "function" ? (
        <button
          type="button"
          onClick={onOpenVendorApply}
          className="cbx-btn cbx-btn-ghost mt-10 relative z-10"
        >
          New vendor? Apply for review
        </button>
      ) : null}

      <footer className="cbx-small mt-20 font-bold uppercase tracking-[0.3em] text-gray-400 relative z-10">
        Never Skip Meals Because You Misused Your Food Budget
      </footer>
    </div>
  );
}
