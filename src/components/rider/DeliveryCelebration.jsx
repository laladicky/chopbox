import { useEffect, useMemo } from "react";

const SHADES = ["bg-zinc-950 dark:bg-white", "bg-zinc-400", "border border-zinc-950 bg-white dark:border-white dark:bg-zinc-950"];
const SHOW_MS = 2800;

export const deliveriesLabel = (count) => `${count} ${count === 1 ? "delivery" : "deliveries"} today`;

// Shown for a moment after a delivery. It never blocks taps, and the confetti is left out for reduced motion.
export default function DeliveryCelebration({ earnedMc, deliveriesToday, onDone }) {
  const pieces = useMemo(() => Array.from({ length: 28 }, (_, index) => {
    const angle = (index / 28) * Math.PI * 2;
    const distance = 90 + Math.random() * 130;
    return {
      shade: SHADES[index % SHADES.length],
      style: {
        "--x": `${Math.cos(angle) * distance}px`,
        "--y": `${Math.sin(angle) * distance}px`,
        "--spin": `${Math.random() * 720 - 360}deg`,
      },
    };
  }), []);

  useEffect(() => {
    const timer = window.setTimeout(onDone, SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div role="status" className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center px-4">
      <div aria-hidden="true" className="absolute left-1/2 top-1/2 motion-reduce:hidden">
        {pieces.map((piece, index) => (
          <span key={index} style={piece.style} className={`cbx-confetti absolute h-3 w-2 rounded-[2px] ${piece.shade}`} />
        ))}
      </div>
      <div className="cbx-float-up rounded-[2rem] bg-zinc-950 px-8 py-6 text-center text-white shadow-2xl dark:bg-white dark:text-zinc-950">
        <p className="text-sm font-black">Delivered!</p>
        {earnedMc == null ? null : <p className="mt-1 text-5xl font-black tracking-tight tabular-nums">+{Number(earnedMc.toFixed(2))} MC</p>}
        {deliveriesToday > 0 ? <p className="mt-2 text-sm font-semibold">{deliveriesLabel(deliveriesToday)}</p> : null}
      </div>
    </div>
  );
}
