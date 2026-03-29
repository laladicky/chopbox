import { motion } from "framer-motion";
import {
  ArrowRight,
  Bike,
  GraduationCap,
  MoveUpRight,
  ShieldCheck,
  Store,
} from "lucide-react";

const ROLE_CARDS = [
  {
    id: "student",
    label: "Student",
    eyebrow: "Meal wallet",
    description: "Top up protected meal credits, place orders faster, and stay inside a focused food budget.",
    bullets: ["Food-only balance", "Campus vendor ordering", "Real-time delivery flow"],
    Icon: GraduationCap,
    accentClass: "from-emerald-400/22 via-emerald-300/10 to-transparent text-emerald-200",
  },
  {
    id: "vendor",
    label: "Vendor",
    eyebrow: "Kitchen ops",
    description: "Receive funded demand, manage prep cleanly, and keep your campus order surface operational.",
    bullets: ["Verified onboarding", "Clear handoff controls", "Reliable payout visibility"],
    Icon: Store,
    accentClass: "from-cyan-400/18 via-emerald-300/8 to-transparent text-cyan-100",
  },
  {
    id: "rider",
    label: "Rider",
    eyebrow: "Dispatch flow",
    description: "Pick up delivery work with tighter routing, cleaner status changes, and better visibility into earnings.",
    bullets: ["Pickup-first routing", "Live job states", "Campus earnings tracking"],
    Icon: Bike,
    accentClass: "from-lime-300/20 via-emerald-200/8 to-transparent text-lime-100",
  },
];

const HERO_VARIANTS = {
  hidden: { opacity: 0, y: 22 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
  },
};

const CARD_VARIANTS = {
  hidden: { opacity: 0, y: 32 },
  show: (index) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: 0.12 + (index * 0.08),
      duration: 0.5,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

export default function PremiumRoleGateway({
  onEnterRole,
  onExploreRole,
  onOpenVendorApply,
}) {
  return (
    <main className="chop-fintech-shell">
      <div aria-hidden="true" className="chop-fintech-grid absolute inset-0 opacity-40" />
      <motion.div
        initial="hidden"
        animate="show"
        className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 py-6 sm:px-8 lg:px-12"
      >
        <motion.header
          variants={HERO_VARIANTS}
          className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/8 text-chop-primary shadow-[0_0_40px_rgba(16,185,129,0.16)]">
              <ShieldCheck size={22} strokeWidth={1.8} />
            </div>
            <div>
              <p className="chop-eyebrow">ChopBox</p>
              <p className="mt-1 text-sm text-slate-300">Premium role gateway for the full campus commerce stack.</p>
            </div>
          </div>

          <button type="button" className="chop-button-secondary" onClick={onOpenVendorApply}>
            Vendor onboarding
            <MoveUpRight size={16} strokeWidth={1.9} />
          </button>
        </motion.header>

        <section className="grid flex-1 items-end gap-10 py-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:py-16">
          <motion.div variants={HERO_VARIANTS} className="max-w-3xl">
            <p className="chop-eyebrow">Choose your interface</p>
            <h1 className="chop-display mt-5 max-w-4xl text-[clamp(3.1rem,8vw,7rem)] font-semibold leading-[0.94] tracking-[-0.06em] text-white">
              One platform.
              <br />
              Three focused surfaces.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
              Students, vendors, and riders all move through ChopBox differently. The root domain should feel like a
              deliberate entry lobby, not a generic landing page.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <span className="chop-pill">
                <ShieldCheck size={14} strokeWidth={1.9} />
                Protected credits
              </span>
              <span className="chop-pill">
                <Store size={14} strokeWidth={1.9} />
                Verified operations
              </span>
              <span className="chop-pill">
                <Bike size={14} strokeWidth={1.9} />
                Campus dispatch flow
              </span>
            </div>
          </motion.div>

          <motion.aside variants={HERO_VARIANTS} className="chop-fintech-panel chop-fintech-glow p-6 sm:p-7">
            <p className="chop-eyebrow">Entry logic</p>
            <div className="mt-4 space-y-5">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-400">Root domain</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Render this gateway at <span className="text-white">`/`</span> and make it the first impression for
                  the public web build.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-400">Primary action</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Each card should open the configured role app first, then fall back to the matching web route if no
                  dedicated URL is configured.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-400">Secondary action</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Keep a lighter "Explore" path so each role still has a public marketing surface before sign-in.
                </p>
              </div>
            </div>
          </motion.aside>
        </section>

        <section className="grid gap-4 pb-8 lg:grid-cols-3">
          {ROLE_CARDS.map((role, index) => {
            const Icon = role.Icon;

            return (
              <motion.article
                key={role.id}
                custom={index}
                variants={CARD_VARIANTS}
                whileHover={{ y: -6, scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                className="chop-fintech-card group relative overflow-hidden p-6 sm:p-7"
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${role.accentClass} opacity-80`} aria-hidden="true" />
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" aria-hidden="true" />

                <div className="relative flex h-full flex-col">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/8 text-white">
                      <Icon size={24} strokeWidth={1.9} />
                    </div>
                    <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-300">
                      {role.eyebrow}
                    </span>
                  </div>

                  <div className="mt-10">
                    <h2 className="chop-display text-3xl font-semibold tracking-[-0.04em] text-white">{role.label}</h2>
                    <p className="mt-3 max-w-sm text-sm leading-6 text-slate-300">{role.description}</p>
                  </div>

                  <div className="mt-8 grid gap-3">
                    {role.bullets.map((bullet) => (
                      <div key={bullet} className="flex items-center gap-3 text-sm text-slate-200">
                        <span className="h-2 w-2 rounded-full bg-chop-primary shadow-[0_0_18px_rgba(16,185,129,0.45)]" aria-hidden="true" />
                        <span>{bullet}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-auto flex flex-wrap gap-3 pt-8">
                    <button type="button" className="chop-button-primary" onClick={() => onEnterRole(role.id)}>
                      Enter {role.label}
                      <ArrowRight size={16} strokeWidth={1.9} />
                    </button>
                    <button type="button" className="chop-button-secondary" onClick={() => onExploreRole(role.id)}>
                      Explore
                      <MoveUpRight size={16} strokeWidth={1.9} />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </section>
      </motion.div>
    </main>
  );
}
