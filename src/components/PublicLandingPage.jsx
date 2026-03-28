import {
  ArrowRight,
  GraduationCap,
  ShieldCheck,
  Store,
  WalletMinimal,
} from "lucide-react";
import HeroIllustration from "../assets/illustrations/HeroIllustration.jsx";
import StepIllustrationOne from "../assets/illustrations/StepIllustrationOne.jsx";
import StepIllustrationTwo from "../assets/illustrations/StepIllustrationTwo.jsx";
import StepIllustrationThree from "../assets/illustrations/StepIllustrationThree.jsx";

const LANDING_VARIANTS = {
  home: {
    eyebrow: "Campus food system",
    headline: "Your food money. Actually used for food.",
    description:
      "ChopBox turns your meal budget into Meal Credits so campus food money stays ready for meals, not random spending.",
    primaryLabel: "Start Eating Better",
    topbarLabel: "Get started",
    roleLabel: "For students first",
  },
  student: {
    eyebrow: "Student app",
    headline: "Your food money. Actually used for food.",
    description:
      "ChopBox keeps your meal money inside the path to food, so ordering on campus feels easy and reliable.",
    primaryLabel: "Start Eating Better",
    topbarLabel: "Back to ChopBox",
    roleLabel: "For students",
  },
  vendor: {
    eyebrow: "Vendor app",
    headline: "Campus orders that are ready to cook.",
    description:
      "ChopBox sends vendors orders backed by committed Meal Credits, so demand feels real before the kitchen starts moving.",
    primaryLabel: "Open Vendor App",
    topbarLabel: "Back to ChopBox",
    roleLabel: "For vendors",
  },
  rider: {
    eyebrow: "Rider app",
    headline: "Campus deliveries with cleaner handoff flow.",
    description:
      "ChopBox gives riders clearer pickup, drop-off, and completion flow across the short campus routes that matter most.",
    primaryLabel: "Open Rider App",
    topbarLabel: "Back to ChopBox",
    roleLabel: "For riders",
  },
};

const HOW_IT_WORKS_STEPS = [
  {
    number: "01",
    title: "Add Money",
    description: "Top up once, then keep your food budget in Meal Credits.",
    Illustration: StepIllustrationOne,
  },
  {
    number: "02",
    title: "Order Food",
    description: "Browse campus meals and place your order in a few taps.",
    Illustration: StepIllustrationTwo,
  },
  {
    number: "03",
    title: "Eat Without Stress",
    description: "Track the order and enjoy the meal without scrambling for cash.",
    Illustration: StepIllustrationThree,
  },
];

const DIFFERENTIATORS = [
  {
    title: "Money for food stays food",
    description: "Meal Credits keep food money inside the meal flow instead of letting it drift away.",
    Icon: WalletMinimal,
    tone: "accent",
  },
  {
    title: "Built for students",
    description: "Designed around campus hunger, short routes, and the way students actually eat.",
    Icon: GraduationCap,
    tone: "warm",
  },
  {
    title: "No fake orders for vendors",
    description: "Vendors see demand backed by committed Meal Credits before they start cooking.",
    Icon: Store,
    tone: "deep",
  },
];

function scrollToSection(sectionId) {
  if (typeof document === "undefined") {
    return;
  }

  const target = document.getElementById(sectionId);
  if (target) {
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function HomeRoleRail({ onVendorAction, onRiderAction }) {
  return (
    <div className="landing-role-rail">
      <span className="landing-role-rail-label">Also built for campus operations</span>
      <div className="landing-role-rail-actions">
        <button type="button" className="secondary landing-role-button" onClick={onVendorAction}>
          Vendor app
        </button>
        <button type="button" className="ghost landing-role-button" onClick={onRiderAction}>
          Rider app
        </button>
      </div>
    </div>
  );
}

function StepCard({ number, title, description, Illustration }) {
  return (
    <article className="landing-step-card">
      <span className="landing-step-number">{number}</span>
      <div className="landing-step-visual">
        <Illustration className="landing-step-illustration landing-float-quiet" />
      </div>
      <div className="landing-step-copy">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
    </article>
  );
}

function FeatureCard({ title, description, Icon, tone }) {
  return (
    <article className={`landing-feature-card landing-feature-card-${tone}`}>
      <span className="landing-feature-icon">
        <Icon size={18} strokeWidth={1.9} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
    </article>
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
  const isHome = variant === "home";
  const topbarAction = isAuthenticated || isHome ? onPrimaryAction : (onSecondaryAction || onPrimaryAction);

  return (
    <main className="landing-shell">
      <section className="landing-page">
        <header className="landing-topbar">
          <div className="landing-brand">
            <span className="landing-brand-mark">CB</span>
            <div className="landing-brand-copy">
              <strong>ChopBox</strong>
              <span>Meal Credits for campus life</span>
            </div>
          </div>

          <button
            type="button"
            className="secondary landing-topbar-action"
            onClick={topbarAction}
          >
            {isAuthenticated ? "Open app" : content.topbarLabel}
          </button>
        </header>

        <section className={`landing-hero landing-hero-${variant}`}>
          <div className="landing-hero-copy">
            <div className="landing-hero-kicker">
              <span className="landing-kicker-pill">{content.eyebrow}</span>
              <span className="landing-kicker-pill landing-kicker-pill-soft">{content.roleLabel}</span>
            </div>

            <h1>{content.headline}</h1>
            <p className="landing-hero-description">{content.description}</p>

            <div className="landing-hero-actions">
              <button type="button" className="landing-primary-button" onClick={onPrimaryAction}>
                {content.primaryLabel}
                <ArrowRight size={16} strokeWidth={2} />
              </button>
              <button
                type="button"
                className="secondary landing-secondary-button"
                onClick={() => scrollToSection("landing-how-it-works")}
              >
                How It Works
              </button>
            </div>

            <div className="landing-proof-pills">
              <span className="landing-proof-pill">Meal Credits only</span>
              <span className="landing-proof-pill">Campus vendors</span>
              <span className="landing-proof-pill">Delivery built in</span>
            </div>

            {isHome && onSecondaryAction && onTertiaryAction ? (
              <HomeRoleRail onVendorAction={onSecondaryAction} onRiderAction={onTertiaryAction} />
            ) : null}
          </div>

          <div className="landing-hero-visual">
            <div className="landing-hero-visual-card">
              <div className="landing-hero-visual-stage">
                <span className="landing-hero-glow" />
                <HeroIllustration className="landing-hero-illustration landing-float-main" />
              </div>
              <div className="landing-hero-signal">
                <div className="landing-hero-signal-top">
                  <span className="landing-hero-signal-badge">Meal Credits</span>
                  <span className="landing-hero-signal-meta">Food-only balance</span>
                </div>
                <div className="landing-hero-signal-copy">
                  <strong>Money becomes food-ready balance</strong>
                  <p>Built for campus routines, not generic wallet behavior.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="landing-how-it-works" className="landing-section landing-section-soft">
          <div className="landing-section-heading">
            <span className="landing-section-label">How it works</span>
            <h2>Simple enough to understand in one glance.</h2>
            <p>Three steps. One clean meal routine.</p>
          </div>

          <div className="landing-steps-grid">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <StepCard key={step.number} {...step} />
            ))}
          </div>
        </section>

        <section className="landing-section landing-section-features">
          <div className="landing-section-heading">
            <span className="landing-section-label">Why ChopBox</span>
            <h2>Built around the real reason students skip meals.</h2>
            <p>Food money leaks. Meal Credits stop the leak.</p>
          </div>

          <div className="landing-features-grid">
            {DIFFERENTIATORS.map((feature) => (
              <FeatureCard key={feature.title} {...feature} />
            ))}
          </div>
        </section>

        <section className="landing-trust-block">
          <span className="landing-section-label">Built for real life</span>
          <h2>Built for campus life. Designed to make sure students actually eat.</h2>
          <p>Warm enough to feel human. Structured enough to work every day.</p>
          <div className="landing-trust-line">
            <ShieldCheck size={18} strokeWidth={1.9} />
            <span>Meal Credits keep the product food-first from top-up to delivery.</span>
          </div>
        </section>

        <section className="landing-final-cta">
          <div className="landing-final-cta-copy">
            <span className="landing-section-label landing-section-label-light">Start now</span>
            <h2>Stop skipping meals.</h2>
            <p>Put your food money where your next meal actually needs it.</p>
          </div>
          <button type="button" className="landing-primary-button landing-primary-button-large" onClick={onPrimaryAction}>
            {content.primaryLabel}
            <ArrowRight size={18} strokeWidth={2} />
          </button>
        </section>
      </section>
    </main>
  );
}
