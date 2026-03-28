import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bike,
  Clock3,
  GraduationCap,
  MapPin,
  ReceiptText,
  Store,
  WalletMinimal,
} from "lucide-react";
import sceneThree from "../assets/illustrations/onboarding/scene-3.svg";

const LANDING_VARIANTS = {
  home: {
    roleLabel: "Student",
    eyebrow: "Campus meal access",
    tension: "Food money doesn't always reach food.",
    title: "Never skip a meal again.",
    description:
      "ChopBox converts your food budget into Meal Credits — a protected balance locked for campus meals, no matter how busy your day gets.",
    primaryLabel: "Start Ordering",
    secondaryLabel: "For Vendors",
    tertiaryLabel: "For Riders",
    heroIllustration: sceneThree,
    heroBalance: 120,
    heroLabel: "Meal Credits ready",
    heroSignalLabel: "Food-only balance",
    heroSignalTitle: "Money becomes Meal Credits before the order.",
    heroSignals: [
      {
        title: "Your food budget stays protected",
        description: "Meal Credits are locked for food — they can't drift into airtime, transport, or anything else.",
        icon: WalletMinimal,
      },
      {
        title: "Campus vendors are already close",
        description: "Order from the vendors you know, with delivery built around the routes you actually use.",
        icon: Store,
      },
    ],
    sections: [
      {
        id: "problem",
        eyebrow: "Why students feel the gap",
        title: "When a day gets hard, food is usually the first thing to slip.",
        lead:
          "The problem is not just hunger. It's the way food money disappears before an order is even placed — and how hard it becomes to recover.",
        cards: [
          {
            title: "Food money quietly leaks",
            description: "You set money aside for lunch, then transport, airtime, and small costs eat it before you place the order.",
            icon: WalletMinimal,
          },
          {
            title: "Long days become skipped meals",
            description: "A lab block, lecture stretch, or project crunch pushes food so far back that skipping feels easier.",
            icon: Clock3,
          },
          {
            title: "Campus ordering feels scattered",
            description: "The food is nearby — but menus, payment, and delivery timing rarely line up when you're actually hungry.",
            icon: GraduationCap,
          },
        ],
      },
      {
        id: "solution",
        eyebrow: "The ChopBox system",
        title: "Money becomes Meal Credits.",
        lead:
          "Meal Credits are not a wallet balance. They are food money that has already made its commitment — held inside the campus meal system until they become an order.",
        cards: [
          {
            title: "MC stays for meals only",
            description: "Once converted, Meal Credits cannot be spent on anything but food — by design, not by discipline.",
            icon: WalletMinimal,
            badge: "MC rule",
          },
          {
            title: "Campus demand becomes real",
            description: "Vendors see orders backed by money already set aside — not hopeful requests from students still deciding.",
            icon: Store,
            badge: "Campus demand",
          },
          {
            title: "Delivery fits campus movement",
            description: "Pickup, drop-off, and tracking stay connected in one flow built around hostels, lecture blocks, and real meet points.",
            icon: MapPin,
            badge: "Campus flow",
          },
        ],
      },
      {
        id: "how",
        eyebrow: "How it works",
        title: "Three steps. One meal routine that holds.",
        lead:
          "ChopBox is not a delivery app. It is a feeding system that keeps your food budget inside the path to food — from top-up to table.",
        cards: [
          {
            title: "Convert money into Meal Credits",
            description: "Set your food budget aside first. The balance is protected and ready when hunger arrives.",
            icon: WalletMinimal,
            step: "01",
          },
          {
            title: "Order from campus vendors",
            description: "Pick a familiar vendor, browse the menu, and place your order with your Meal Credits.",
            icon: Store,
            step: "02",
          },
          {
            title: "Track prep and delivery",
            description: "Follow your meal from vendor to rider until it reaches your drop-off point.",
            icon: Bike,
            step: "03",
          },
        ],
      },
      {
        id: "roles",
        eyebrow: "Built for everyone on campus",
        title: "One system. Three clear roles.",
        lead:
          "Students order. Vendors prepare. Riders deliver. Each role has its own focused app — so nothing gets confused when campus gets busy.",
        cards: [
          {
            title: "Students",
            description: "Convert money into Meal Credits, browse campus vendors, and track every meal from order to drop-off.",
            icon: GraduationCap,
            roleTag: "Primary",
          },
          {
            title: "Vendors",
            description: "See MC-backed orders in a clean kitchen view. Prepare, update, and hand off without the scramble.",
            icon: Store,
            roleTag: "Kitchen",
          },
          {
            title: "Riders",
            description: "Pick up ready meals with clear context, deliver to confirmed campus points, and track completion.",
            icon: Bike,
            roleTag: "Delivery",
          },
        ],
      },
      {
        id: "trust",
        eyebrow: "Built for campus reality",
        title: "Designed for repeat use — not one-off delivery hype.",
        lead:
          "ChopBox is shaped around the way campus life actually works: lunch windows, hostel clusters, lecture-day routines, and the short loops that define student eating.",
        cards: [
          {
            title: "Campus-first from the ground up",
            description: "Every decision — from Meal Credits to rider flow — is built around the hostel, canteen, and lecture block reality of student life.",
            icon: GraduationCap,
          },
          {
            title: "Operational clarity by role",
            description: "Students, vendors, and riders each open into their own ChopBox surface — so the system stays understandable as real usage grows.",
            icon: ReceiptText,
          },
        ],
        quote: {
          text: "When I preload Meal Credits, I actually eat before evening class instead of hoping I still have food money left.",
          author: "Student pilot participant",
        },
      },
    ],
  },
  student: {
    roleLabel: "Student",
    eyebrow: "For students",
    tension: "Food money doesn't always reach food.",
    title: "Never skip a meal again.",
    description:
      "ChopBox converts your food budget into Meal Credits — a protected balance locked for campus meals, so your money goes where it's supposed to.",
    primaryLabel: "Start with ChopBox",
    secondaryLabel: "Back to ChopBox",
    tertiaryLabel: null,
    heroIllustration: sceneThree,
    heroBalance: 120,
    heroLabel: "Meal Credits ready",
    heroSignalLabel: "Food-only balance",
    heroSignalTitle: "Money becomes Meal Credits before the order.",
    heroSignals: [
      {
        title: "Meal money stays visible",
        description: "Your protected food balance is always right there — clear and ready.",
        icon: WalletMinimal,
      },
      {
        title: "Campus delivery stays close",
        description: "Shaped around nearby vendors and real campus drop-off points.",
        icon: MapPin,
      },
    ],
    sections: null,
  },
  vendor: {
    roleLabel: "Vendor",
    eyebrow: "For vendors",
    tension: "Rush hour gets messy when demand shows up half-ready.",
    title: "Serve campus demand without the scramble.",
    description:
      "ChopBox helps campus demand arrive meal-ready by converting student money into Meal Credits before the order enters your kitchen.",
    primaryLabel: "Start with ChopBox",
    secondaryLabel: "Back to ChopBox",
    tertiaryLabel: null,
    heroBalance: 280,
    heroLabel: "MC-backed orders queued",
    heroSignalLabel: "Campus demand",
    heroSignalTitle: "Food spend is committed before service starts.",
    heroSignals: [
      {
        title: "Students arrive ready to order",
        description: "Meal Credits keep food spend focused — campus demand feels more real.",
        icon: WalletMinimal,
      },
      {
        title: "Kitchen flow stays clearer",
        description: "Placed, preparing, and ready orders are easier to sort during lunch peaks.",
        icon: ReceiptText,
      },
      {
        title: "Rider handoff stays cleaner",
        description: "Ready meals move into pickup with less confusion and less delay.",
        icon: Bike,
      },
    ],
    sections: [
      {
        id: "problem",
        eyebrow: "What vendors deal with",
        title: "Campus demand is real, but the flow around it often breaks down.",
        lead:
          "The stress is not just volume. It is incomplete orders, blurred kitchen visibility, and slow handoffs right when the line gets longest.",
        cards: [
          {
            title: "Rush hour becomes guesswork",
            description: "Students browse and disappear when ordering and payment are still scattered across too many steps.",
            icon: Store,
          },
          {
            title: "Kitchen status gets blurry",
            description: "Accepted, preparing, and ready meals start to feel the same when staff are moving fast.",
            icon: ReceiptText,
          },
          {
            title: "Pickup delays hurt the handoff",
            description: "Prepared food loses momentum when rider pickup context is unclear or arrives late.",
            icon: Clock3,
          },
        ],
      },
      {
        id: "solution",
        eyebrow: "Why the system works",
        title: "Meal Credits make demand feel more committed.",
        lead:
          "Students set aside food money before they order, so ChopBox starts with more intention and carries that clarity through kitchen and delivery.",
        cards: [
          {
            title: "Orders begin with protected food spend",
            description: "Students are not deciding whether to spend on food at the last second. The balance is already there.",
            icon: WalletMinimal,
            badge: "MC demand",
          },
          {
            title: "Kitchen visibility improves",
            description: "Your team sees what has arrived, what is in progress, and what is ready — in one clear view.",
            icon: ReceiptText,
            badge: "Kitchen flow",
          },
          {
            title: "Delivery handoff stays connected",
            description: "Vendor and rider actions stay in the same campus order path, not scattered across side conversations.",
            icon: Bike,
            badge: "Campus ops",
          },
        ],
      },
      {
        id: "how",
        eyebrow: "How it works",
        title: "A clearer path from food budget to fulfilled order.",
        lead:
          "ChopBox is not a normal wallet app. It is a campus meal system where student food balance becomes actual order flow.",
        cards: [
          {
            title: "Students convert money into Meal Credits",
            description: "Food money is set aside before the lunch rush starts.",
            icon: WalletMinimal,
            step: "01",
          },
          {
            title: "Orders land in your vendor app",
            description: "Your team sees incoming meals in a cleaner kitchen-first view.",
            icon: Store,
            step: "02",
          },
          {
            title: "Prepare and hand off with clarity",
            description: "Mark the order ready and move it into rider pickup without losing track.",
            icon: Bike,
            step: "03",
          },
        ],
      },
      {
        id: "trust",
        eyebrow: "Campus credibility",
        title: "Built around campus lunch peaks and repeat ordering behavior.",
        lead:
          "The pilot framing is specific: hostel clusters, lecture-day lunch windows, and the short travel loops that campus food businesses handle every day.",
        cards: [
          {
            title: "Campus meal rhythm",
            description: "Designed for concentrated lunch traffic — not broad city delivery assumptions.",
            icon: Clock3,
          },
          {
            title: "Role-separated operations",
            description: "Students, vendors, riders, and admins each get a focused app so workflow stays clean as volume grows.",
            icon: Store,
          },
        ],
        quote: {
          text: "When an order comes through ChopBox, it feels more serious because the student already set the money aside for food.",
          author: "Campus food vendor, early pilot conversation",
        },
      },
    ],
  },
  rider: {
    roleLabel: "Rider",
    eyebrow: "For riders",
    tension: "Campus delivery gets harder when pickup and drop-off context arrive too late.",
    title: "Run campus deliveries with more clarity.",
    description:
      "ChopBox keeps student meal demand, vendor readiness, and rider flow inside one campus system — so delivery work feels less scattered from pickup to handoff.",
    primaryLabel: "Start with ChopBox",
    secondaryLabel: "Back to ChopBox",
    tertiaryLabel: null,
    heroBalance: 48,
    heroLabel: "MC-backed meals in flow",
    heroSignalLabel: "Delivery clarity",
    heroSignalTitle: "A meal system creates cleaner jobs than random errands.",
    heroSignals: [
      {
        title: "Jobs start from real meal demand",
        description: "Students already set aside food money before the order reaches delivery.",
        icon: WalletMinimal,
      },
      {
        title: "Pickup and drop-off stay visible",
        description: "Riders see the campus path more clearly before movement starts.",
        icon: MapPin,
      },
      {
        title: "Completion stays traceable",
        description: "The delivery flow carries all the way through handoff instead of stopping at dispatch.",
        icon: Bike,
      },
    ],
    sections: [
      {
        id: "problem",
        eyebrow: "What riders feel",
        title: "A short campus delivery can still turn messy fast.",
        lead:
          "The time loss is usually not distance. It is waiting at pickup, chasing drop-off clarity, and carrying delivery responsibility without enough context.",
        cards: [
          {
            title: "Pickup delays steal momentum",
            description: "You arrive at the vendor and still need to confirm what is ready, what is missing, and what you are taking.",
            icon: Store,
          },
          {
            title: "Drop-offs shift with campus movement",
            description: "Lecture blocks, hostels, and meeting points change fast — vague handoff details cost real time.",
            icon: MapPin,
          },
          {
            title: "Status confusion affects earnings",
            description: "When delivery progress is unclear, riders feel the delay in both coordination and payout visibility.",
            icon: WalletMinimal,
          },
        ],
      },
      {
        id: "solution",
        eyebrow: "Why the system works",
        title: "Meal Credits keep the whole job inside a food-first flow.",
        lead:
          "Because students set food money aside before ordering, the rider flow starts from committed meal demand and stays easier to follow all the way to confirmation.",
        cards: [
          {
            title: "Orders start with protected meal spend",
            description: "You are moving a real food order — not chasing a loose request that may fall apart halfway through.",
            icon: WalletMinimal,
            badge: "MC system",
          },
          {
            title: "Pickup context stays clearer",
            description: "Vendor readiness and rider action live in the same operational path, so handoff is easier to read.",
            icon: Store,
            badge: "Pickup flow",
          },
          {
            title: "Delivery stays accountable",
            description: "The job continues through confirmation, keeping delivery outcomes traceable for everyone.",
            icon: Bike,
            badge: "Confirmed handoff",
          },
        ],
      },
      {
        id: "how",
        eyebrow: "How it works",
        title: "A tighter campus loop from vendor counter to student handoff.",
        lead:
          "ChopBox is not a generic wallet or errand tool. It is a structured campus meal flow with riders built into the path.",
        cards: [
          {
            title: "Students convert money into Meal Credits",
            description: "The order begins with money already set aside for food.",
            icon: WalletMinimal,
            step: "01",
          },
          {
            title: "Vendors prepare and mark ready",
            description: "Pickup only starts once the meal is moved into a clear next step.",
            icon: Store,
            step: "02",
          },
          {
            title: "Riders pick up, deliver, and confirm",
            description: "The delivery keeps moving in one path until the student receives the order.",
            icon: Bike,
            step: "03",
          },
        ],
      },
      {
        id: "trust",
        eyebrow: "Campus credibility",
        title: "Built for short campus loops, repeat routes, and real handoff points.",
        lead:
          "The system is framed around the way campus delivery actually behaves: close-distance movement, repeated pickup points, and time-sensitive meal windows.",
        cards: [
          {
            title: "Campus route reality",
            description: "Rider flow is shaped around nearby vendor counters, hostels, academic blocks, and the movement between them.",
            icon: MapPin,
          },
          {
            title: "Role clarity at scale",
            description: "Separate student, vendor, rider, and admin surfaces help each step stay understandable as more jobs move through the system.",
            icon: ReceiptText,
          },
        ],
        quote: {
          text: "The clearer the pickup and drop-off flow is, the faster I can finish a delivery and move to the next one.",
          author: "Campus rider, pilot feedback",
        },
      },
    ],
  },
};

LANDING_VARIANTS.student.sections = LANDING_VARIANTS.home.sections;

function useCountUp(target, duration = 1200) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    const safeTarget = Number.isFinite(target) ? Math.max(0, target) : 0;
    let frame = 0;
    let startTime = 0;

    function step(timestamp) {
      if (!startTime) {
        startTime = timestamp;
      }

      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(safeTarget * eased));

      if (progress < 1) {
        frame = window.requestAnimationFrame(step);
      }
    }

    frame = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [duration, target]);

  return value;
}

function MealCreditsBadge({ children = "Meal Credits" }) {
  return (
    <span className="marketing-mc-badge">
      <span className="marketing-mc-dot" />
      {children}
    </span>
  );
}

function LandingHeroPanel({ content, variant }) {
  const animatedBalance = useCountUp(content.heroBalance ?? 0);

  if (content.heroIllustration) {
    return (
      <div className="marketing-illustration-shell marketing-hero-visual">
        <img src={content.heroIllustration} alt="" className="marketing-illustration" />
        <div className="marketing-balance-card">
          <div className="marketing-balance-header">
            <MealCreditsBadge>{content.heroSignalLabel}</MealCreditsBadge>
            <span className="marketing-balance-caption">Campus-ready balance</span>
          </div>
          <strong>{animatedBalance.toLocaleString()} MC</strong>
          <p>{content.heroSignalTitle}</p>
          <div className="marketing-conversion-strip">
            <span>Money in</span>
            <ArrowRight size={16} strokeWidth={1.9} />
            <span>{content.heroLabel}</span>
          </div>
        </div>
        <span className="marketing-floating-token">MC</span>
        <span className="marketing-steam marketing-steam-one" />
        <span className="marketing-steam marketing-steam-two" />
      </div>
    );
  }

  return (
    <div className={`marketing-signal-card marketing-preview-card marketing-preview-${variant}`}>
      <span className="marketing-floating-token">MC</span>
      <span className="marketing-steam marketing-steam-one" />
      <span className="marketing-steam marketing-steam-two" />
      <div className="marketing-signal-topline">
        <MealCreditsBadge>{content.heroSignalLabel}</MealCreditsBadge>
        <strong>{content.heroSignalTitle}</strong>
      </div>
      <div className="marketing-preview-balance">
        <span className="marketing-preview-balance-label">{content.heroLabel}</span>
        <strong>{animatedBalance.toLocaleString()} MC</strong>
      </div>
      <div className="marketing-conversion-strip">
        <span>Money set aside</span>
        <ArrowRight size={16} strokeWidth={1.9} />
        <span>Meal Credits ready</span>
      </div>
      <div className="marketing-signal-grid">
        {content.heroSignals.map((card) => {
          const Icon = card.icon;

          return (
            <article className="marketing-signal-cell" key={card.title}>
              <span className="section-icon-badge">
                <Icon size={16} strokeWidth={1.9} />
              </span>
              <div>
                <strong>{card.title}</strong>
                <p>{card.description}</p>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function MCFlowDiagram() {
  return (
    <div className="marketing-mc-flow">
      <div className="marketing-mc-flow-step">
        <div className="marketing-mc-flow-icon marketing-mc-flow-icon-money">
          <WalletMinimal size={20} strokeWidth={1.8} />
        </div>
        <span className="marketing-mc-flow-label">Your money</span>
      </div>
      <div className="marketing-mc-flow-arrow">
        <ArrowRight size={18} strokeWidth={2} />
        <span>converts to</span>
      </div>
      <div className="marketing-mc-flow-step marketing-mc-flow-step-mc">
        <div className="marketing-mc-flow-icon marketing-mc-flow-icon-mc">
          <span>MC</span>
        </div>
        <span className="marketing-mc-flow-label">Meal Credits</span>
      </div>
      <div className="marketing-mc-flow-arrow">
        <ArrowRight size={18} strokeWidth={2} />
        <span>becomes</span>
      </div>
      <div className="marketing-mc-flow-step">
        <div className="marketing-mc-flow-icon marketing-mc-flow-icon-food">
          <Store size={20} strokeWidth={1.8} />
        </div>
        <span className="marketing-mc-flow-label">Your meal</span>
      </div>
    </div>
  );
}

function RoleCard({ card }) {
  const Icon = card.icon;
  const isStudent = card.roleTag === "Primary";

  return (
    <article className={`marketing-role-card ${isStudent ? "marketing-role-card-primary" : ""}`}>
      <div className="marketing-role-card-top">
        <span className="section-icon-badge marketing-role-icon">
          <Icon size={18} strokeWidth={1.9} />
        </span>
        <span className={`marketing-role-tag ${isStudent ? "marketing-role-tag-primary" : ""}`}>
          {card.roleTag}
        </span>
      </div>
      <h3>{card.title}</h3>
      <p>{card.description}</p>
    </article>
  );
}

function LandingSection({ section }) {
  const isRoles = section.id === "roles";
  const isSolution = section.id === "solution";

  return (
    <section className={`marketing-section marketing-section-${section.id}`}>
      <div className="marketing-section-heading">
        <p className="eyebrow">{section.eyebrow}</p>
        <h2>{section.title}</h2>
        <p className="marketing-lead">{section.lead}</p>
      </div>

      {isSolution && <MCFlowDiagram />}

      <div className={`marketing-grid ${section.id === "how" ? "marketing-grid-steps" : ""} ${isRoles ? "marketing-roles-grid" : ""}`}>
        {section.cards.map((card) => {
          const Icon = card.icon;

          if (isRoles) {
            return <RoleCard key={card.title} card={card} />;
          }

          return (
            <article className="marketing-card" key={card.title}>
              {card.step ? <span className="marketing-card-step">{card.step}</span> : null}
              {card.badge ? <MealCreditsBadge>{card.badge}</MealCreditsBadge> : null}
              <span className="section-icon-badge">
                <Icon size={18} strokeWidth={1.9} />
              </span>
              <h3>{card.title}</h3>
              <p>{card.description}</p>
            </article>
          );
        })}
      </div>

      {section.quote ? (
        <aside className="marketing-quote-card">
          <MealCreditsBadge>Campus feedback</MealCreditsBadge>
          <p>"{section.quote.text}"</p>
          <strong>{section.quote.author}</strong>
        </aside>
      ) : null}
    </section>
  );
}

export default function PublicLandingPage({
  variant = "home",
  isAuthenticated = false,
  onPrimaryAction,
  onSecondaryAction,
  onTertiaryAction,
}) {
  const content = LANDING_VARIANTS[variant] ?? LANDING_VARIANTS.home;

  return (
    <main className="marketing-shell marketing-shell-upgraded">
      <section className="marketing-page marketing-page-upgraded">
        <header className="marketing-topbar">
          <div className="marketing-brand">
            <span className="marketing-brand-mark">CB</span>
            <div className="marketing-brand-copy">
              <strong>ChopBox</strong>
              <span>Campus meals, kept moving.</span>
            </div>
          </div>

          <button type="button" className="secondary compact-button" onClick={onPrimaryAction}>
            {isAuthenticated ? "Open app" : "Get started"}
          </button>
        </header>

        <section className={`marketing-hero marketing-hero-${variant} marketing-hero-upgraded`}>
          <div className="marketing-hero-copy marketing-hero-copy-upgraded">
            <p className="eyebrow marketing-eyebrow">{content.eyebrow}</p>
            <p className="marketing-tension-line">{content.tension}</p>
            <h1>{content.title}</h1>
            <p className="marketing-lead">{content.description}</p>

            <div className="marketing-cta-row">
              <button type="button" onClick={onPrimaryAction}>
                {content.primaryLabel}
                <ArrowRight size={16} strokeWidth={1.9} />
              </button>
              {content.secondaryLabel ? (
                <button type="button" className="secondary" onClick={onSecondaryAction}>
                  {content.secondaryLabel}
                </button>
              ) : null}
              {content.tertiaryLabel ? (
                <button type="button" className="ghost" onClick={onTertiaryAction}>
                  {content.tertiaryLabel}
                </button>
              ) : null}
            </div>

            <div className="marketing-highlight-strip marketing-highlight-strip-emphasis">
              <MealCreditsBadge>Meal Credits</MealCreditsBadge>
              <span className="status-pill neutral">Food-only balance</span>
              <span className="status-pill neutral">Campus delivery</span>
            </div>
          </div>

          <div className="marketing-hero-panel">
            <LandingHeroPanel content={content} variant={variant} />
          </div>
        </section>

        {content.sections && content.sections.map((section) => (
          <LandingSection key={section.id} section={section} />
        ))}

        {variant === "home" && (
          <section className="marketing-section marketing-section-final-cta">
            <div className="marketing-final-cta-inner">
              <div className="marketing-final-cta-copy">
                <MealCreditsBadge>Get started today</MealCreditsBadge>
                <h2>Your food budget, finally working for you.</h2>
                <p className="marketing-lead">
                  Convert money into Meal Credits, order from campus vendors you know, and never let a busy day become a skipped meal.
                </p>
              </div>
              <button type="button" className="marketing-final-cta-btn" onClick={onPrimaryAction}>
                Start Ordering
                <ArrowRight size={18} strokeWidth={2} />
              </button>
            </div>
          </section>
        )}

        <footer className="marketing-footer">
          <div>
            <strong>ChopBox</strong>
            <p>Meal Credits keep food money inside the path to food.</p>
          </div>
          <p>
            Contact:{" "}
            <a href="mailto:hello@chopbox.club">hello@chopbox.club</a>
          </p>
        </footer>
      </section>
    </main>
  );
}
