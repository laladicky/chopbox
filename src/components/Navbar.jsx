import React from 'react';
import { motion } from 'framer-motion';

export default function Navbar({ onNavigate }) {
  const navItems = [
    { label: "Home", path: "/" },
    { label: "Why ChopBox", path: "/why-chopbox" },
    { label: "Process", path: "/how-it-works" },
    { label: "Vendors", path: "/vendors/apply" },
  ];

  return (
    <nav className="fixed top-0 w-full z-50 bg-chop-sage/80 backdrop-blur-md border-b border-black/5">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        {/* Logo Area */}
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => onNavigate('/')}>
          <div className="w-8 h-8 bg-chop-moss rounded-lg flex items-center justify-center text-white font-black text-xs">C</div>
          <span className="font-display font-bold text-xl tracking-tighter">ChopBox</span>
        </div>

        {/* Centered Links */}
        <div className="hidden md:flex items-center gap-8 text-sm font-semibold">
          {navItems.map((item) => (
            <button
              key={item.path}
              onClick={() => onNavigate(item.path)}
              className="hover:text-chop-emerald transition-colors"
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-4">
          <button className="text-sm font-bold">Login</button>
          <button className="px-5 py-2.5 bg-chop-moss text-white text-sm font-bold rounded-full hover:bg-opacity-90 transition-all">
            Start
          </button>
        </div>
      </div>
    </nav>
  );
}
