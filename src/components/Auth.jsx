import React from 'react';
import AuthScreen from './AuthScreen';
import { ShieldCheck } from 'lucide-react';

export default function Auth(props) {
  return (
    <div className="flex min-h-screen bg-[#F6F8F6] selection:bg-[#3A4D39] selection:text-white">
      {/* Left panel: Auth Form centered */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 md:p-12 overflow-y-auto w-full lg:max-w-[500px] relative z-10 mx-auto">
         <AuthScreen {...props} />
      </div>
      
      {/* Right panel: Premium Iron Gate imagery */}
      <div className="hidden lg:flex flex-[1.2] bg-[#1A2E22] flex-col justify-center text-white px-20 border-l border-white/10 relative overflow-hidden shadow-[inset_10px_0_30px_rgba(0,0,0,0.5)]">
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'radial-gradient(white 1.5px, transparent 1.5px)', backgroundSize: '32px 32px' }} />
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-[#3A4D39]/30 blur-[150px] rounded-full translate-x-1/2 -translate-y-1/3" />
        
        <div className="relative z-10">
          <ShieldCheck size={56} className="text-[#A4C3A3] mb-10" />
          <h2 className="text-5xl lg:text-7xl font-display font-black uppercase italic tracking-tighter leading-[0.9] text-white mb-10">
            The <span className="text-[#A4C3A3]">Iron Gate.</span>
          </h2>
          <p className="text-xl text-white/70 font-medium leading-relaxed max-w-lg border-l-4 border-[#A4C3A3] pl-8">
            Protect your food budget. Convert your semester allowance into strictly locked Meal Credits and eliminate the "Sika Leak."
          </p>
        </div>
      </div>
    </div>
  );
}
