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

const HOME_STEPS = [
  {
    title: "Top up meal credits",
    description: "Keep your food budget ready without mixing it into everyday spending.",
    icon: WalletMinimal,
  },
  {
    title: "Order from nearby vendors",
    description: "Find familiar campus vendors quickly and place a meal order without the usual friction.",
    icon: Store,
  },
  {
    title: "Get food delivered on campus",
    description: "Track the handoff from vendor to rider and get meals where you actually are.",
    icon: MapPin,
  },
];

const HOME_WHY = [
  {
    title: "Better meal consistency",
    description: "ChopBox keeps meal access dependable even when campus days stop going to plan.",
    icon: GraduationCap,
  },
  {
    title: "Faster vendor discovery",
    description: "Browse open vendors, recent picks, and active menus without the guesswork.",
    icon: Store,
  },
  {
    title: "Campus-focused convenience",
    description: "Drop-off points, delivery flow, and wallet rules are built around student reality.",
    icon: Clock3,
  },
];

const HOME_VENDOR_POINTS = [
  "Reach real student demand on campus",
  "Keep kitchen flow clear and organized",
  "Hand orders off cleanly for delivery",
];

const VARIANTS = {
  home: {
    eyebrow: "Campus meal access",
    title: "Never skip a meal again.",
    description:
      "ChopBox helps students top up meal credits, order from nearby campus vendors, and keep spending focused on food instead of drifting into everything else.",
    primaryLabel: "Start Ordering",
    secondaryLabel: "For Vendors",
    tertiaryLabel: "For Riders",
    heroIllustration: sceneThree,
  },
  vendor: {
    eyebrow: "For vendors",
    title: "Serve campus demand without the scramble.",
    description:
      "ChopBox gives vendors a clearer order flow, better student visibility, and a cleaner handoff into delivery when campus traffic gets busy.",
    primaryLabel: "Start with ChopBox",
    secondaryLabel: "Back to ChopBox",
    tertiaryLabel: null,
  },
  rider: {
    eyebrow: "For riders",
    title: "Run campus deliveries with more clarity.",
    description:
      "ChopBox helps riders see pickup, drop-off, earnings, and delivery steps in one focused flow built for campus movement.",
    primaryLabel: "Start with ChopBox",
    secondaryLabel: "Back to ChopBox",
    tertiaryLabel: null,
  },
};

const VENDOR_POINTS = [
  {
    title: "Access student demand",
    description: "Stay visible when students are ready to order, not after they have already moved on.",
    icon: Store,
  },
  {
    title: "Better order flow",
    description: "Keep placed, preparing, and ready orders clearly separated without extra admin work.",
    icon: ReceiptText,
  },
  {
    title: "Organized delivery support",
    description: "Hand off ready meals into rider pickup with a cleaner campus-ready workflow.",
    icon: Bike,
  },
];

const RIDER_POINTS = [
  {
    title: "Clear job context",
    description: "See pickup point, drop-off, batch size, and expected earnings without digging.",
    icon: MapPin,
  },
  {
    title: "Faster handoff flow",
    description: "Move from rider assignment to pickup, delivery start, and confirmation in one clean path.",
    icon: Bike,
  },
  {
    title: "Reliable payout visibility",
    description: "Track earnings and available payout progress with clearer operational signals.",
    icon: WalletMinimal,
  },
];

export default function PublicLandingPage({
  variant = "home",
  isAuthenticated = false,
  onPrimaryAction,
  onSecondaryAction,
  onTertiaryAction,
}) {
  const content = VARIANTS[variant] ?? VARIANTS.home;
  const featureCards = variant === "vendor" ? VENDOR_POINTS : variant === "rider" ? RIDER_POINTS : [];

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
              <span className="status-pill accent">Focused meal spending</span>
              <span className="status-pill neutral">Campus delivery workflow</span>
              <span className="status-pill neutral">Built for repeat use</span>
            </div>
          </div>

          <div className="marketing-hero-panel">
            {content.heroIllustration ? (
              <div className="marketing-illustration-shell">
                <img src={content.heroIllustration} alt="" className="marketing-illustration" />
              </div>
            ) : (
              <div className="marketing-signal-card">
                <div className="marketing-signal-topline">
                  <span className="status-pill accent">{variant === "vendor" ? "Vendor flow" : "Rider flow"}</span>
                  <strong>{variant === "vendor" ? "Campus orders, cleaned up." : "Delivery work, kept clear."}</strong>
                </div>
                <div className="marketing-signal-grid">
                  {featureCards.map((card) => {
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
            )}
          </div>
        </section>

        {variant === "home" ? (
          <>
            <section className="marketing-section">
              <div className="marketing-section-heading">
                <p className="eyebrow">How it works</p>
                <h2>A more dependable campus meal routine.</h2>
              </div>

              <div className="marketing-grid marketing-grid-steps">
                {HOME_STEPS.map((step, index) => {
                  const Icon = step.icon;

                  return (
                    <article className="marketing-card" key={step.title}>
                      <span className="marketing-card-step">0{index + 1}</span>
                      <span className="section-icon-badge">
                        <Icon size={18} strokeWidth={1.9} />
                      </span>
                      <h3>{step.title}</h3>
                      <p>{step.description}</p>
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="marketing-section">
              <div className="marketing-section-heading">
                <p className="eyebrow">Why ChopBox</p>
                <h2>Built around campus reality, not generic delivery assumptions.</h2>
              </div>

              <div className="marketing-grid">
                {HOME_WHY.map((point) => {
                  const Icon = point.icon;

                  return (
                    <article className="marketing-card" key={point.title}>
                      <span className="section-icon-badge">
                        <Icon size={18} strokeWidth={1.9} />
                      </span>
                      <h3>{point.title}</h3>
                      <p>{point.description}</p>
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="marketing-section marketing-vendor-spotlight">
              <div className="marketing-section-heading">
                <p className="eyebrow">For vendors</p>
                <h2>Plug into student demand with a cleaner operating flow.</h2>
              </div>

              <div className="marketing-grid marketing-grid-tight">
                {HOME_VENDOR_POINTS.map((point) => (
                  <article className="marketing-card marketing-point-card" key={point}>
                    <span className="section-icon-badge">
                      <Store size={18} strokeWidth={1.9} />
                    </span>
                    <p>{point}</p>
                  </article>
                ))}
              </div>
            </section>
          </>
        ) : (
          <section className="marketing-section">
            <div className="marketing-section-heading">
              <p className="eyebrow">{variant === "vendor" ? "Why vendors use ChopBox" : "Why riders use ChopBox"}</p>
              <h2>{variant === "vendor" ? "More order clarity, less operational drag." : "A cleaner campus delivery flow from pickup to handoff."}</h2>
            </div>

            <div className="marketing-grid">
              {featureCards.map((point) => {
                const Icon = point.icon;

                return (
                  <article className="marketing-card" key={point.title}>
                    <span className="section-icon-badge">
                      <Icon size={18} strokeWidth={1.9} />
                    </span>
                    <h3>{point.title}</h3>
                    <p>{point.description}</p>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <footer className="marketing-footer">
          <div>
            <strong>ChopBox</strong>
            <p>Campus meals, with more consistency and less friction.</p>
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
