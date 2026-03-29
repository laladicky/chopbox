import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Wallet, Search, Utensils, Clock, Star, MapPin, Bell, X, ArrowRight, Smartphone, Plus, Minus, ShoppingBag, CheckCircle2, Bike } from 'lucide-react';

// --- 1. TOP UP MODAL ---
const TopUpModal = ({ isOpen, onClose, onConfirm }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-chop-dark/60 backdrop-blur-sm" />
      <motion.div initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 100, opacity: 0 }} className="relative w-full max-w-md bg-white rounded-[2.5rem] p-8 shadow-2xl">
        <button onClick={onClose} className="absolute top-6 right-6 p-2 hover:bg-gray-100 rounded-full"><X size={20} className="text-gray-400" /></button>
        <div className="mb-8 text-left">
          <div className="w-12 h-12 bg-chop-sage rounded-2xl flex items-center justify-center mb-4"><Smartphone size={24} className="text-chop-moss" /></div>
          <h3 className="text-2xl font-display font-black italic uppercase tracking-tight text-chop-dark">Load Wallet</h3>
          <p className="text-xs text-gray-400 font-medium tracking-tight">1.00 GHS = 1.00 MC (Locked for Food)</p>
        </div>
        <div className="space-y-6">
          <input type="number" placeholder="0.00" className="w-full bg-chop-sage/30 border border-black/5 rounded-2xl py-5 px-6 text-2xl font-display font-black focus:outline-none" />
          <button onClick={onClose} className="w-full py-5 bg-chop-moss text-white font-black uppercase tracking-[0.2em] text-[11px] rounded-2xl shadow-xl shadow-chop-moss/20 flex items-center justify-center gap-3">Confirm Top Up <ArrowRight size={16} /></button>
        </div>
      </motion.div>
    </div>
  );
};

// --- 2. VENDOR CARD ---
const VendorCard = ({ name, location, rating, time, image, onClick }) => (
  <motion.div whileTap={{ scale: 0.98 }} onClick={onClick} className="bg-white rounded-[2rem] p-4 border border-black/5 mb-4 shadow-sm flex gap-4 cursor-pointer">
    <div className="w-20 h-20 bg-chop-sage rounded-2xl overflow-hidden flex-shrink-0">
      <img src={image} alt={name} className="w-full h-full object-cover grayscale-[0.2]" />
    </div>
    <div className="flex-1 flex flex-col justify-center text-left">
      <div className="flex justify-between items-start">
        <h4 className="font-display font-black text-sm uppercase tracking-tight italic text-chop-dark">{name}</h4>
        <div className="flex items-center gap-1 text-[10px] font-bold text-chop-moss"><Star size={10} fill="currentColor" /> {rating}</div>
      </div>
      <p className="text-[10px] text-gray-400 font-medium mb-2 flex items-center gap-1"><MapPin size={10} /> {location}</p>
      <div className="flex gap-2">
        <span className="px-2 py-1 bg-chop-sage rounded-md text-[8px] font-black uppercase text-chop-moss">{time} mins</span>
        <span className="px-2 py-1 bg-gray-100 rounded-md text-[8px] font-black uppercase text-gray-400">Locked MC</span>
      </div>
    </div>
  </motion.div>
);

// --- 3. ORDER TRACKING ---
const OrderTrackingView = ({ order, onClose }) => {
  const steps = [
    { label: "Confirmed", desc: "Science Market received order", done: true },
    { label: "Cooking", desc: "Chef is prepping your Jollof", done: true },
    { label: "On the way", desc: "Rider is heading to your Hall", done: false },
    { label: "Arrived", desc: "Collect at the main gate", done: false }
  ];
  return (
    <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="fixed inset-0 z-[110] bg-white overflow-y-auto">
      <div className="p-8 pt-20 max-w-md mx-auto h-full flex flex-col">
        <button onClick={onClose} className="absolute top-12 right-6 p-2 bg-chop-sage rounded-full text-chop-moss"><X size={20} /></button>
        <div className="mb-12 text-left">
          <div className="w-16 h-16 bg-chop-sage rounded-[2rem] flex items-center justify-center mb-6"><Bike size={32} className="text-chop-moss" /></div>
          <h2 className="text-4xl font-display font-black italic uppercase leading-none mb-2 text-chop-dark">Tracking Order</h2>
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-400">ID: #CHOP-8829</p>
        </div>
        <div className="flex-1 space-y-10 relative">
          <div className="absolute left-[15px] top-2 bottom-2 w-[2px] bg-gray-100 -z-10" />
          {steps.map((step, i) => (
            <div key={i} className="flex gap-6 items-start text-left">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 z-10 ${step.done ? 'bg-chop-moss text-white' : 'bg-white border-2 border-gray-100 text-gray-200'}`}>
                {step.done ? <CheckCircle2 size={16} /> : <div className="w-2 h-2 bg-current rounded-full" />}
              </div>
              <div>
                <h4 className={`font-display font-black uppercase text-sm italic ${step.done ? 'text-chop-dark' : 'text-gray-300'}`}>{step.label}</h4>
                <p className="text-[10px] text-gray-400 font-medium">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

// --- 4. MAIN DASHBOARD ---
const StudentDashboard = ({ mcBalance = "450.00", studentName = "Jefferson" }) => {
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [activeOrder, setActiveOrder] = useState(null);
  const [cart, setCart] = useState({});

  const MENU_ITEMS = [
    { id: 1, name: "Jollof with Chicken", price: 25, desc: "The UCC Science Market Classic" },
    { id: 2, name: "Extra Plantain", price: 5, desc: "Sweet and ripe" },
    { id: 3, name: "Assorted Jollof", price: 35, desc: "Beef, Chicken, and Gizzard mix" }
  ];

  const updateCart = (id, delta) => {
    setCart(prev => {
      const current = prev[id] || 0;
      const next = current + delta;
      const newCart = { ...prev };
      if (next <= 0) delete newCart[id];
      else newCart[id] = next;
      return newCart;
    });
  };

  const totalMC = Object.keys(cart).reduce((sum, id) => {
    const item = MENU_ITEMS.find(i => i.id === parseInt(id));
    return sum + (item.price * (cart[id] || 0));
  }, 0);

  return (
    <div className="min-h-screen bg-chop-sage pb-32 relative">
      <AnimatePresence>
        {isTopUpOpen && <TopUpModal isOpen={isTopUpOpen} onClose={() => setIsTopUpOpen(false)} />}
        {activeOrder && <OrderTrackingView order={activeOrder} onClose={() => setActiveOrder(null)} />}
      </AnimatePresence>

      <AnimatePresence>
        {selectedVendor && (
          <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} className="fixed inset-0 z-[90] bg-white overflow-y-auto">
            <div className="relative h-64 bg-chop-dark p-8 flex flex-col justify-end text-white overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-chop-moss/20 blur-[100px] rounded-full -mr-32 -mt-32" />
              <button onClick={() => setSelectedVendor(null)} className="absolute top-12 left-6 p-3 bg-white/10 backdrop-blur-md rounded-full"><X size={20} /></button>
              <h2 className="text-5xl font-display font-black italic uppercase leading-none mb-2 relative z-10">{selectedVendor.name}</h2>
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-chop-emerald relative z-10">{selectedVendor.location}</p>
            </div>
            <div className="p-6 space-y-6 pb-40 text-left">
              <h3 className="text-xl font-display font-black uppercase italic tracking-tight mb-4 text-chop-dark">The Menu</h3>
              {MENU_ITEMS.map(item => (
                <div key={item.id} className="flex justify-between items-center p-5 bg-chop-sage/20 rounded-[2rem] border border-black/5">
                  <div>
                    <p className="font-display font-black uppercase text-sm italic text-chop-dark">{item.name}</p>
                    <p className="text-[10px] text-gray-400 mb-2">{item.desc}</p>
                    <p className="text-xs font-black text-chop-moss">{item.price}.00 MC</p>
                  </div>
                  <div className="flex items-center gap-4 bg-white rounded-2xl p-2 border border-black/5 shadow-sm">
                    {cart[item.id] && (
                      <>
                        <button onClick={() => updateCart(item.id, -1)} className="p-1 text-gray-300"><Minus size={16} /></button>
                        <span className="text-xs font-black w-4 text-center text-chop-dark">{cart[item.id]}</span>
                      </>
                    )}
                    <button onClick={() => updateCart(item.id, 1)} className="p-1 text-chop-moss"><Plus size={16} /></button>
                  </div>
                </div>
              ))}
            </div>
            {totalMC > 0 && (
              <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="fixed bottom-0 w-full p-6 bg-white/80 backdrop-blur-xl border-t border-black/5 z-[100]">
                <button onClick={() => { setActiveOrder({}); setSelectedVendor(null); setCart({}); }} className="w-full py-6 bg-chop-moss text-white font-black uppercase tracking-[0.2em] text-[11px] rounded-[2rem] shadow-2xl flex justify-between px-10">
                  <span className="flex items-center gap-3"><ShoppingBag size={18} /> Pay with MC</span>
                  <span>{totalMC}.00 MC</span>
                </button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <header className="pt-12 px-6 pb-6 flex justify-between items-center">
        <div className="text-left">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Locked Wallet Active</p>
          <h2 className="text-2xl font-display font-black tracking-tight italic uppercase text-chop-dark">{studentName}</h2>
        </div>
        <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center border border-black/5 shadow-sm text-chop-dark"><Bell size={20} /></div>
      </header>

      <section className="px-6 mb-8">
        <div className="bg-chop-dark rounded-[3rem] p-8 text-white relative overflow-hidden shadow-2xl shadow-chop-dark/20 text-left">
          <div className="absolute top-0 right-0 w-32 h-32 bg-chop-moss/20 blur-3xl rounded-full -mr-16 -mt-16" />
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40 mb-1">Available Credits</p>
          <span className="text-4xl font-display font-black italic uppercase leading-none">MC {mcBalance}</span>
          <div className="flex gap-3 mt-8 relative z-10">
            <button onClick={() => setIsTopUpOpen(true)} className="flex-1 py-4 bg-chop-moss rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg">Top Up</button>
            <button className="flex-1 py-4 bg-white/5 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest">History</button>
          </div>
        </div>
      </section>

      <section className="px-6 mb-8">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input type="text" placeholder="Search Science Market, CALC..." className="w-full bg-white border border-black/5 rounded-2xl py-5 pl-12 pr-4 text-xs font-bold focus:outline-none text-chop-dark" />
        </div>
      </section>

      <section className="px-6 pb-12">
        <div className="flex justify-between items-end mb-6"><h3 className="text-lg font-display font-black uppercase italic tracking-tight text-chop-dark">Vetted Spots</h3><button className="text-[10px] font-black uppercase text-chop-moss tracking-widest">See All</button></div>
        <VendorCard name="Science Market Jollof" location="Science Market" rating="4.8" time="15" image="https://images.unsplash.com/photo-1541518763531-d4a46473d064?q=80&w=300" onClick={() => setSelectedVendor({ name: "Science Market Jollof", location: "Science Market" })} />
        <VendorCard name="Auntie Mary's Waakye" location="Near Valco Hall" rating="4.9" time="10" image="https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?q=80&w=300" onClick={() => setSelectedVendor({ name: "Auntie Mary's Waakye", location: "Near Valco Hall" })} />
      </section>

      <nav className="fixed bottom-0 w-full bg-white/90 backdrop-blur-xl border-t border-black/5 px-8 py-6 flex justify-between items-center z-50 text-gray-300">
        <div className="flex flex-col items-center gap-1 text-chop-moss"><Utensils size={20} /><span className="text-[8px] font-black uppercase tracking-widest">Chop</span></div>
        <div className="flex flex-col items-center gap-1"><Clock size={20} /><span className="text-[8px] font-black uppercase tracking-widest">Orders</span></div>
        <div className="flex flex-col items-center gap-1"><Wallet size={20} /><span className="text-[8px] font-black uppercase tracking-widest">Wallet</span></div>
      </nav>
    </div>
  );
};

export default StudentDashboard;