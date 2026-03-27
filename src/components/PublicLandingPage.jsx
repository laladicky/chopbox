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
    tension: "Food money doesn't always go to food.",
    title: "Never skip a meal again.",
    description:
      "ChopBox turns the money you set aside into Meal Credits, so your food balance stays ready for food when campus life gets chaotic.",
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
        title: "Food budget stays protected",
        description: "The balance is set aside for meals, not random spending that happens during the day.",
        icon: WalletMinimal,
      },
      {
        title: "Campus vendors stay close",
        description: "You order from familiar places with delivery built around the routes you actually use.",
        icon: Store,
      },
    ],
    sections: [
      {
        id: "problem",
        eyebrow: "Why students feel the gap",
        title: "When a day gets hard, meals are usually the first thing to slip.",
        lead:
          "The problem is not just hunger. It is the way food money disappears, timing breaks down, and ordering still feels harder than it should.",
        cards: [
          {
            title: "Food money leaks away",
            description: "You set money aside for lunch, then transport, airtime, and little daily costs eat it before you place the order.",
            icon: WalletMinimal,
          },
          {
            title: "Long days turn into missed meals",
            description: "A lab, lecture block, or project stretch can push food so far back that you end up skipping it entirely.",
            icon: Clock3,
          },
          {
            title: "Campus ordering still feels scattered",
            description: "The food is nearby, but menus, payment, and delivery timing often do not line up when you are actually hungry.",
            icon: GraduationCap,
          },
        ],
      },
      {
        id: "solution",
        eyebrow: "The ChopBox system",
        title: "Money becomes Meal Credits.",
        lead:
          "Meal Credits make food money behave like food money. The amount you set aside stays inside the campus meal system until it becomes an order.",
        cards: [
          {
            title: "Meal Credits stay for meals",
            description: "They are not a normal wallet balance, so they do not quietly drift into non-food spending.",
            icon: WalletMinimal,
            badge: "MC rule",
          },
          {
            title: "Orders start with real intent",
            description: "Campus vendors see demand from students who already set aside money for food.",
            icon: Store,
            badge: "Campus demand",
          },
          {
            title: "Delivery fits campus movement",
            description: "Pickup, drop-off, and order tracking stay connected in one flow built around hostels, lecture blocks, and meet points.",
            icon: MapPin,
            badge: "Campus flow",
          },
        ],
      },
      {
        id: "how",
        eyebrow: "How it works",
        title: "A meal routine that holds together under pressure.",
        lead:
          "ChopBox is not a normal wallet. It is a feeding system that keeps meal money inside the path to food.",
        cards: [
          {
            title: "Convert money into Meal Credits",
            description: "Set your food budget aside first, so the amount is ready when you need a meal.",
            icon: WalletMinimal,
            step: "01",
          },
          {
            title: "Order from nearby campus vendors",
            description: "Pick a familiar vendor, place the order, and keep the food journey visible from the start.",
            icon: Store,
            step: "02",
          },
          {
            title: "Track prep and delivery",
            description: "Follow the handoff from vendor to rider until the meal reaches your drop-off point.",
            icon: Bike,
            step: "03",
          },
        ],
      },
      {
        id: "trust",
        eyebrow: "Built for campus reality",
        title: "Designed for repeat campus use, not one-off delivery hype.",
        lead:
          "ChopBox is framed as a campus feeding system from the start, with separate student, vendor, and rider flows that stay clear as real usage grows.",
        cards: [
          {
            title: "Campus-first pilot framing",
            description: "The product is shaped around lunch breaks, hostel routines, and the short movement loops that define student eating habits.",
            icon: GraduationCap,
          },
          {
            title: "Operational clarity by role",
            description: "Students, vendors, and riders each open into their own ChopBox app so the system stays understandable in daily use.",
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
    tension: "Food money doesn't always go to food.",
    title: "Never skip a meal again.",
    description:
      "ChopBox turns the money you set aside into Meal Credits, so your food balance stays ready for food when campus life gets chaotic.",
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
        description: "You can see the balance that is still protected for food.",
        icon: WalletMinimal,
      },
      {
        title: "Campus delivery stays close",
        description: "The flow is shaped around nearby vendors and real drop-off points.",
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
      "ChopBox helps campus demand arrive meal-ready by turning student money into Meal Credits before the order enters your kitchen flow.",
    primaryLabel: "Start with ChopBox",
    secondaryLabel: "Back to ChopBox",
    tertiaryLabel: null,
    heroBalance: 280,
    heroLabel: "MC-backed orders queued",
    heroSignalLabel: "Campus demand",
    heroSignalTitle: "Food spend is already committed before service starts.",
    heroSignals: [
      {
        title: "Students arrive ready to order",
        description: "Meal Credits keep food spend focused, which makes campus demand feel more real.",
        icon: WalletMinimal,
      },
      {
        title: "Kitchen flow stays clearer",
        description: "Placed, preparing, and ready orders stay easier to sort during lunch peaks.",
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
            description: "Students ask, browse, and disappear when ordering and payment are still scattered across too many steps.",
            icon: Store,
          },
          {
            title: "Kitchen status gets blurry",
            description: "Accepted, preparing, and ready meals can start to feel the same when staff are moving fast.",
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
          "Students set aside food money before they order, so ChopBox starts with more intention and carries that clarity through kitchen and delivery flow.",
        cards: [
          {
            title: "Orders begin with protected food spend",
            description: "Students are not deciding whether to spend on food at the very last second. The meal balance is already there.",
            icon: WalletMinimal,
            badge: "MC demand",
          },
          {
            title: "Kitchen visibility improves",
            description: "The app gives your team a cleaner way to see what has arrived, what is in progress, and what is ready to go.",
            icon: ReceiptText,
            badge: "Kitchen flow",
          },
          {
            title: "Delivery handoff stays connected",
            description: "Vendor and rider actions stay in the same campus order path instead of breaking into side conversations.",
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
            description: "Mark the order ready and move it into rider pickup without losing track of the job.",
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
            description: "The system is designed for concentrated lunch traffic, not broad city delivery assumptions.",
            icon: Clock3,
          },
          {
            title: "Role-separated operations",
            description: "Students, vendors, riders, and admins each get a focused app so the workflow stays clean as volume grows.",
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
      "ChopBox keeps student meal demand, vendor readiness, and rider flow inside one campus system, so delivery work feels less scattered from pickup to handoff.",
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
            description: "You arrive at the vendor and still need to confirm what is ready, what is missing, and what you are actually taking.",
            icon: Store,
          },
          {
            title: "Drop-offs shift with campus movement",
            description: "Lecture blocks, hostels, and meeting points change fast, so vague handoff details cost real time.",
            icon: MapPin,
          },
          {
            title: "Status confusion affects earnings",
            description: "When delivery progress is unclear, riders feel the delay immediately in both coordination and payout visibility.",
            icon: WalletMinimal,
          },
        ],
      },
      {
        id: "solution",
        eyebrow: "Why the system works",
        title: "Meal Credits keep the whole job inside a food-first flow.",
        lead:
          "Because students set food money aside before ordering, the rider flow starts from committed meal demand and stays easier to follow all the way to delivery confirmation.",
        cards: [
          {
            title: "Orders start with protected meal spend",
            description: "You are moving a real food order, not chasing a loose request that may fall apart halfway through.",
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
            description: "The job continues through confirmation, which helps the system keep delivery outcomes traceable.",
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

function LandingSection({ section }) {
  return (
    <section className={`marketing-section marketing-section-${section.id}`}>
      <div className="marketing-section-heading">
        <p className="eyebrow">{section.eyebrow}</p>
        <h2>{section.title}</h2>
        <p className="marketing-lead">{section.lead}</p>
      </div>

      <div className={`marketing-grid ${section.id === "how" ? "marketing-grid-steps" : ""}`}>
        {section.cards.map((card) => {
          const Icon = card.icon;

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
    <main className="marketing-shell">
      <section className="marketing-page">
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

        <section className={`marketing-hero marketing-hero-${variant}`}>
          <div className="marketing-hero-copy">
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

            <div className="marketing-highlight-strip">
              <MealCreditsBadge>Meal Credits</MealCreditsBadge>
              <span className="status-pill neutral">Food-only balance</span>
              <span className="status-pill neutral">Campus delivery flow</span>
            </div>
          </div>

          <div className="marketing-hero-panel">
            <LandingHeroPanel content={content} variant={variant} />
          </div>
        </section>

        {content.sections.map((section) => (
          <LandingSection key={section.id} section={section} />
        ))}

        <footer className="marketing-footer">
          <div>
            <strong>ChopBox</strong>
            <p>Meal Credits keep food money inside the path to food.</p>
          </div>
          <p>
            Contact:
            {" "}
            <a href="mailto:hello@chopbox.club">hello@chopbox.club</a>
          </p>
        </footer>
      </section>
    </main>
  );
}
