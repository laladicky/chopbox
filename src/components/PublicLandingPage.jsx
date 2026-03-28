import { useState } from "react";
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Clock3,
  CreditCard,
  GraduationCap,
  Menu,
  ReceiptText,
  ShieldCheck,
  Store,
  WalletMinimal,
  X,
} from "lucide-react";
import { getRoleAppUrl, isWebAppBuild } from "../lib/appConfig.js";
import "./PublicLandingPage.css";

const WEB_BUILD = isWebAppBuild();

const NAV_ITEMS = [
  { label: "Home", target: "landing-top" },
  { label: "How It Works", target: "how-it-works" },
  { label: "Vendors", target: "vendors" },
  { label: "Students", target: "students" },
  { label: "Riders", target: "riders" },
];

const PROBLEM_ITEMS = [
  {
    title: "Students skip meals",
    description: "Poor budgeting and unexpected expenses often leave students without food.",
    Icon: GraduationCap,
  },
  {
    title: "Vendors lose money",
    description: "Fake or cancelled orders lead to wasted food and lost revenue.",
    Icon: Store,
  },
  {
    title: "Riders face inefficiency",
    description: "Unstructured demand leads to low-value trips and wasted time.",
    Icon: Bike,
  },
];

const SYSTEM_POINTS = [
  {
    title: "Protected at the wallet level",
    description: "Meal Credits stay dedicated to food, so students always know what balance is truly available for meals.",
  },
  {
    title: "Guaranteed before kitchens prepare",
    description: "Orders arrive prepaid, which removes cancellations from the cooking flow and gives vendors a cleaner queue.",
  },
  {
    title: "Structured delivery across campus",
    description: "Riders move through a tighter handoff process with batching that makes each trip more worthwhile.",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    number: "01",
    title: "Fund your wallet",
    description: "Add money as Meal Credits dedicated only for food.",
    Icon: CreditCard,
  },
  {
    number: "02",
    title: "Order your meal",
    description: "Choose from trusted vendors on campus.",
    Icon: ReceiptText,
  },
  {
    number: "03",
    title: "Get it delivered",
    description: "Riders deliver efficiently through optimized batching.",
    Icon: Bike,
  },
];

const DIFFERENTIATORS = [
  {
    title: "Money for food stays food",
    description: "Funds cannot be used for anything else.",
    Icon: WalletMinimal,
  },
  {
    title: "Zero fake or cancelled orders",
    description: "Every order is prepaid and guaranteed.",
    Icon: ShieldCheck,
  },
  {
    title: "Built for campus life",
    description: "Designed specifically for student environments.",
    Icon: GraduationCap,
  },
  {
    title: "Faster, more efficient delivery",
    description: "Batched delivery improves speed and reduces cost.",
    Icon: Clock3,
  },
];

const ROLE_DETAILS = [
  {
    id: "students",
    role: "student",
    title: "Students",
    description: "Never skip meals. Take control of your food budget and order with confidence.",
    detail: "Meal Credits make food money visible, predictable, and usable when it matters.",
    Icon: GraduationCap,
  },
  {
    id: "vendors",
    role: "vendor",
    title: "Vendors",
    description: "Receive guaranteed orders, eliminate cancellations, and operate more efficiently.",
    detail: "Prepaid demand means kitchens can plan around real orders instead of uncertainty.",
    Icon: Store,
  },
  {
    id: "riders",
    role: "rider",
    title: "Riders",
    description: "Deliver smarter with batched orders, earn more per trip, and reduce downtime.",
    detail: "Structured pickup and drop-off flow turns short campus trips into cleaner runs.",
    Icon: Bike,
  },
];

const TRUST_METRICS = [
  { value: "3", label: "coordinated roles" },
  { value: "1", label: "prepaid meal loop" },
  { value: "0", label: "unfunded orders" },
];

const TRUST_POINTS = [
  "Students know what meal balance is left before they check out.",
  "Vendors only receive orders that are already funded.",
  "Riders work through clearer batching, pickup, and handoff flow.",
];

const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "How it works", href: "#how-it-works" },
      { label: "Why ChopBox", href: "#differentiators" },
      { label: "Reliability", href: "#reliability" },
    ],
  },
  {
    title: "Roles",
    links: [
      { label: "Students", href: "#students" },
      { label: "Vendors", href: "#vendors" },
      { label: "Riders", href: "#riders" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Terms", href: "/terms" },
      { label: "Start here", href: "/" },
      { label: "Campus platform", href: "#role-based" },
    ],
  },
];

const VARIANT_CONTENT = {
  home: {
    eyebrow: "Campus meal-credit system",
    headline: "Food money should actually buy food.",
    description:
      "A prepaid meal credit system that guarantees meals for students, reliable orders for vendors, and efficient delivery across campus.",
    primaryLabel: "Get Started",
    secondaryLabel: "Join as Vendor",
    secondaryMode: "vendor",
    heroTag: "Students, vendors, and riders in one structured loop",
    heroBalanceLabel: "Meal Credits wallet",
    heroBalanceValue: "GHS 84.00 MC",
    heroBalanceMeta: "Food-only balance",
    heroQueueTitle: "Guaranteed campus orders",
    heroQueueMeta: "Prepaid before prep begins",
    heroBatchTitle: "Structured rider batching",
    heroBatchMeta: "Shorter waits, cleaner handoffs",
    roleHighlight: "student",
    reliabilityChip: "Built for dependable daily meals",
    footerNote: "Meal Credits are dedicated to food purchases inside the ChopBox system.",
  },
  student: {
    eyebrow: "Student access",
    headline: "Food money should actually buy food.",
    description:
      "Stay in control of your meal budget with a prepaid food balance that works the way campus life actually works.",
    primaryLabel: "Get Started",
    secondaryLabel: "Back Home",
    secondaryMode: "home",
    heroTag: "Track meal money clearly before checkout",
    heroBalanceLabel: "Your meal balance",
    heroBalanceValue: "GHS 84.00 MC",
    heroBalanceMeta: "Ready for meals only",
    heroQueueTitle: "Trusted campus vendors",
    heroQueueMeta: "Order confidently from approved kitchens",
    heroBatchTitle: "Reliable drop-off flow",
    heroBatchMeta: "Campus delivery without guesswork",
    roleHighlight: "student",
    reliabilityChip: "Designed around everyday student routines",
    footerNote: "Meal Credits keep food budgets visible instead of drifting into other spending.",
  },
  vendor: {
    eyebrow: "Vendor network",
    headline: "Reliable campus orders, already paid for.",
    description:
      "ChopBox helps vendors receive guaranteed demand through prepaid meal credits, so kitchens can prepare with confidence.",
    primaryLabel: "Join as Vendor",
    secondaryLabel: "Back Home",
    secondaryMode: "home",
    heroTag: "Guaranteed demand before the kitchen starts moving",
    heroBalanceLabel: "Live prepaid queue",
    heroBalanceValue: "12 funded meals",
    heroBalanceMeta: "Orders already covered",
    heroQueueTitle: "Zero fake tickets",
    heroQueueMeta: "No unpaid demand entering the kitchen",
    heroBatchTitle: "Cleaner prep-to-pickup handoff",
    heroBatchMeta: "Riders collect within a more structured flow",
    roleHighlight: "vendor",
    reliabilityChip: "Built to protect kitchen time and margin",
    footerNote: "Every order enters the vendor flow prepaid, which reduces waste and cancellations.",
  },
  rider: {
    eyebrow: "Rider network",
    headline: "Structured campus delivery that makes each trip count.",
    description:
      "ChopBox gives riders more efficient campus movement through prepaid orders, clearer handoff states, and smarter batching.",
    primaryLabel: "Join as Rider",
    secondaryLabel: "Back Home",
    secondaryMode: "home",
    heroTag: "Batched campus runs with clearer pickups and drop-offs",
    heroBalanceLabel: "Active pickup run",
    heroBalanceValue: "3 orders - 1 vendor",
    heroBalanceMeta: "Ready for one clean route",
    heroQueueTitle: "Less idle waiting",
    heroQueueMeta: "Funded demand moves faster into pickup",
    heroBatchTitle: "Higher-value campus trips",
    heroBatchMeta: "Structured batching improves efficiency",
    roleHighlight: "rider",
    reliabilityChip: "Designed for smoother campus fulfillment",
    footerNote: "Prepaid order flow helps riders work with fewer dead-end trips and cleaner batching.",
  },
};

function scrollToSection(sectionId) {
  if (typeof document === "undefined") {
    return;
  }

  const target = document.getElementById(sectionId);
  if (target) {
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function openRoute(route, fallback) {
  if (typeof window === "undefined") {
    fallback?.();
    return;
  }

  if (route === "home") {
    if (WEB_BUILD) {
      window.location.assign("/");
      return;
    }

    const publicSiteUrl = getRoleAppUrl("web", "/");
    if (publicSiteUrl) {
      window.location.assign(publicSiteUrl);
      return;
    }

    fallback?.();
    return;
  }

  if (WEB_BUILD) {
    window.location.assign(route === "student" ? "/student" : `/${route}`);
    return;
  }

  const routeUrl = getRoleAppUrl(route, "/");
  if (routeUrl) {
    window.location.assign(routeUrl);
    return;
  }

  fallback?.();
}

function SectionIntro({ eyebrow, title, body, light = false }) {
  return (
    <div className={light ? "cbx-section__intro cbx-section__intro--light" : "cbx-section__intro"}>
      <p className="cbx-section__eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p>{body}</p>
    </div>
  );
}

function ProblemCard({ title, description, Icon }) {
  return (
    <article className="cbx-problem-card">
      <span className="cbx-icon-badge" aria-hidden="true">
        <Icon size={18} strokeWidth={2} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
    </article>
  );
}

function StepCard({ number, title, description, Icon }) {
  return (
    <article className="cbx-step-card">
      <div className="cbx-step-card__header">
        <span className="cbx-step-card__number">{number}</span>
        <span className="cbx-step-card__icon" aria-hidden="true">
          <Icon size={18} strokeWidth={2} />
        </span>
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
    </article>
  );
}

function DifferentiatorCard({ title, description, Icon }) {
  return (
    <article className="cbx-feature-card">
      <span className="cbx-icon-badge cbx-icon-badge--soft" aria-hidden="true">
        <Icon size={18} strokeWidth={2} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
    </article>
  );
}

function RoleCard({
  id,
  title,
  description,
  detail,
  Icon,
  actionLabel,
  onAction,
  active = false,
}) {
  return (
    <article
      id={id}
      className={active ? "cbx-role-card cbx-role-card--active" : "cbx-role-card"}
    >
      <div className="cbx-role-card__header">
        <span className="cbx-icon-badge" aria-hidden="true">
          <Icon size={18} strokeWidth={2} />
        </span>
        {active ? <span className="cbx-role-card__tag">Focused here</span> : null}
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      <p className="cbx-role-card__detail">{detail}</p>
      <button type="button" className="cbx-role-card__link" onClick={onAction}>
        {actionLabel}
        <ArrowRight size={15} strokeWidth={2} />
      </button>
    </article>
  );
}

function FooterColumn({ title, links, onLinkClick }) {
  return (
    <div className="cbx-footer__column">
      <h3>{title}</h3>
      <ul>
        {links.map((link) => (
          <li key={`${title}-${link.label}`}>
            <a href={link.href} onClick={onLinkClick}>
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function PublicLandingPage({
  variant = "home",
  isAuthenticated = false,
  onPrimaryAction,
  onSecondaryAction,
  onTertiaryAction,
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const content = VARIANT_CONTENT[variant] ?? VARIANT_CONTENT.home;

  function closeMobileNav() {
    setMobileNavOpen(false);
  }

  function handlePrimaryAction() {
    closeMobileNav();
    onPrimaryAction?.();
  }

  function handleSecondaryAction() {
    closeMobileNav();

    if (content.secondaryMode === "vendor") {
      if (typeof onSecondaryAction === "function") {
        onSecondaryAction();
        return;
      }

      openRoute("vendor");
      return;
    }

    if (content.secondaryMode === "home") {
      if (typeof onSecondaryAction === "function") {
        onSecondaryAction();
        return;
      }

      openRoute("home");
      return;
    }

    scrollToSection(content.secondaryMode);
  }

  function handleRoleAction(role) {
    closeMobileNav();

    if (role === "student") {
      if (variant === "home" || variant === "student") {
        onPrimaryAction?.();
        return;
      }

      openRoute("student", onSecondaryAction);
      return;
    }

    if (role === "vendor") {
      if (variant === "vendor") {
        onPrimaryAction?.();
        return;
      }

      if (variant === "home" && typeof onSecondaryAction === "function") {
        onSecondaryAction();
        return;
      }

      openRoute("vendor", onSecondaryAction);
      return;
    }

    if (role === "rider") {
      if (variant === "rider") {
        onPrimaryAction?.();
        return;
      }

      if (variant === "home" && typeof onTertiaryAction === "function") {
        onTertiaryAction();
        return;
      }

      openRoute("rider", onSecondaryAction);
    }
  }

  function handleAnchorClick(event, target) {
    closeMobileNav();

    if (!target.startsWith("#")) {
      return;
    }

    event.preventDefault();
    scrollToSection(target.slice(1));
  }

  const navActionLabel = isAuthenticated ? "Open App" : content.primaryLabel;
  const finalSecondaryLabel = variant === "home" ? "Join the Platform" : "Back Home";
  const finalSecondaryAction = () => {
    closeMobileNav();
    if (variant === "home") {
      scrollToSection("role-based");
      return;
    }

    openRoute("home", onSecondaryAction);
  };

  return (
    <main className={`cbx-landing cbx-landing--${variant}`} id="landing-top">
      <div className="cbx-landing__frame">
        <header className="cbx-nav">
          <button type="button" className="cbx-brand" onClick={() => scrollToSection("landing-top")}>
            <span className="cbx-brand__mark">CB</span>
            <span className="cbx-brand__copy">
              <strong>ChopBox</strong>
              <span>Campus meal-credit system</span>
            </span>
          </button>

          <button
            type="button"
            className="cbx-nav__toggle"
            aria-label={mobileNavOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((current) => !current)}
          >
            {mobileNavOpen ? <X size={18} strokeWidth={2} /> : <Menu size={18} strokeWidth={2} />}
          </button>

          <div className={mobileNavOpen ? "cbx-nav__panel is-open" : "cbx-nav__panel"}>
            <nav className="cbx-nav__links" aria-label="Primary">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.label}
                  className="cbx-nav__link"
                  href={`#${item.target}`}
                  onClick={(event) => handleAnchorClick(event, `#${item.target}`)}
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="cbx-nav__cta">
              <button type="button" className="cbx-button cbx-button--primary" onClick={handlePrimaryAction}>
                {navActionLabel}
              </button>
            </div>
          </div>
        </header>

        <section className="cbx-hero">
          <div className="cbx-hero__content">
            <div className="cbx-kicker-row">
              <span className="cbx-kicker-pill">{content.eyebrow}</span>
              <span className="cbx-kicker-pill cbx-kicker-pill--soft">{content.reliabilityChip}</span>
            </div>

            <h1>{content.headline}</h1>
            <p className="cbx-hero__lede">{content.description}</p>

            <div className="cbx-hero__actions">
              <button type="button" className="cbx-button cbx-button--primary" onClick={handlePrimaryAction}>
                {navActionLabel}
                <ArrowRight size={16} strokeWidth={2} />
              </button>
              <button type="button" className="cbx-button cbx-button--secondary" onClick={handleSecondaryAction}>
                {isAuthenticated && variant !== "home" ? "Back Home" : content.secondaryLabel}
              </button>
            </div>

            <div className="cbx-hero__highlights">
              <div className="cbx-highlight">
                <span>Protected balance</span>
                <strong>{content.heroBalanceMeta}</strong>
              </div>
              <div className="cbx-highlight">
                <span>Campus-ready</span>
                <strong>Prepaid orders only</strong>
              </div>
              <div className="cbx-highlight">
                <span>Delivery flow</span>
                <strong>Structured for short campus routes</strong>
              </div>
            </div>

            <div className="cbx-hero__trust">
              <CheckCircle2 size={16} strokeWidth={2} />
              <p>{content.heroTag}</p>
            </div>
          </div>

          <div className="cbx-hero__visual" aria-hidden="true">
            <div className="cbx-mockup">
              <div className="cbx-mockup__wallet">
                <div>
                  <span className="cbx-mockup__label">{content.heroBalanceLabel}</span>
                  <strong>{content.heroBalanceValue}</strong>
                </div>
                <span className="cbx-mockup__coin">MC</span>
              </div>

              <div className="cbx-mockup__grid">
                <div className="cbx-mockup__panel">
                  <div className="cbx-mockup__panel-head">
                    <span className="cbx-icon-badge cbx-icon-badge--soft">
                      <ReceiptText size={16} strokeWidth={2} />
                    </span>
                    <div>
                      <p>{content.heroQueueTitle}</p>
                      <span>{content.heroQueueMeta}</span>
                    </div>
                  </div>

                  <div className="cbx-order-list">
                    <div className="cbx-order-row">
                      <div>
                        <strong>Jollof + chicken</strong>
                        <span>Vendor accepted - ready next</span>
                      </div>
                      <span className="cbx-order-row__price">18 MC</span>
                    </div>
                    <div className="cbx-order-row">
                      <div>
                        <strong>Waakye bowl</strong>
                        <span>Prepaid and queued</span>
                      </div>
                      <span className="cbx-order-row__price">14 MC</span>
                    </div>
                    <div className="cbx-order-row">
                      <div>
                        <strong>Plantain + egg</strong>
                        <span>Drop-off confirmed</span>
                      </div>
                      <span className="cbx-order-row__price">9 MC</span>
                    </div>
                  </div>
                </div>

                <div className="cbx-mockup__stack">
                  <div className="cbx-mockup__status">
                    <span className="cbx-icon-badge cbx-icon-badge--soft">
                      <Bike size={16} strokeWidth={2} />
                    </span>
                    <strong>{content.heroBatchTitle}</strong>
                    <p>{content.heroBatchMeta}</p>
                  </div>

                  <div className="cbx-mockup__status cbx-mockup__status--warm">
                    <span className="cbx-icon-badge cbx-icon-badge--warm">
                      <Store size={16} strokeWidth={2} />
                    </span>
                    <strong>Closed-loop checkout</strong>
                    <p>Student funds to vendor prep to rider delivery.</p>
                  </div>
                </div>
              </div>

              <div className="cbx-mockup__rail">
                <div className="cbx-rail-step">
                  <CreditCard size={16} strokeWidth={2} />
                  <span>Wallet funded</span>
                </div>
                <div className="cbx-rail-step">
                  <WalletMinimal size={16} strokeWidth={2} />
                  <span>Meal Credits locked</span>
                </div>
                <div className="cbx-rail-step">
                  <Store size={16} strokeWidth={2} />
                  <span>Vendor prepares</span>
                </div>
                <div className="cbx-rail-step">
                  <Bike size={16} strokeWidth={2} />
                  <span>Rider batches delivery</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="cbx-section cbx-section--airy" id="problem">
          <SectionIntro
            eyebrow="The problem"
            title="Campus food breaks down quietly when money loses structure."
            body="Students, vendors, and riders all feel the cost when campus meals rely on unprotected spending and loose order flow."
          />

          <div className="cbx-problem-grid">
            {PROBLEM_ITEMS.map((item) => (
              <ProblemCard key={item.title} {...item} />
            ))}
          </div>
        </section>

        <section className="cbx-section cbx-section--split cbx-section--tinted" id="solution">
          <div className="cbx-solution__content">
            <SectionIntro
              eyebrow="Closed-loop system"
              title="A system built for reliable campus feeding"
              body="ChopBox is a closed-loop food system powered by prepaid meal credits. Students can only spend on food, vendors receive guaranteed orders, and riders operate in a structured and efficient delivery flow."
            />

            <div className="cbx-solution__points">
              {SYSTEM_POINTS.map((point) => (
                <article key={point.title} className="cbx-solution__point">
                  <span className="cbx-solution__point-marker" aria-hidden="true" />
                  <div>
                    <h3>{point.title}</h3>
                    <p>{point.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="cbx-loop-board" aria-hidden="true">
            <div className="cbx-loop-board__core">
              <span>Meal Credits</span>
              <strong>Protected for food only</strong>
            </div>
            <div className="cbx-loop-board__flow">
              <div className="cbx-loop-board__node">
                <p>1</p>
                <strong>Fund wallet</strong>
                <span>Students start with food-ready balance.</span>
              </div>
              <div className="cbx-loop-board__node">
                <p>2</p>
                <strong>Prepaid checkout</strong>
                <span>Orders are confirmed before kitchens cook.</span>
              </div>
              <div className="cbx-loop-board__node">
                <p>3</p>
                <strong>Vendor fulfillment</strong>
                <span>Preparation starts from funded demand only.</span>
              </div>
              <div className="cbx-loop-board__node">
                <p>4</p>
                <strong>Campus delivery</strong>
                <span>Riders batch routes and complete structured handoff.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="cbx-section" id="how-it-works">
          <SectionIntro
            eyebrow="How it works"
            title="Three simple steps to a more reliable meal routine."
            body="The flow stays easy for students while the structure behind it keeps vendors and riders in a better operating lane."
          />

          <div className="cbx-step-grid">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <StepCard key={step.number} {...step} />
            ))}
          </div>
        </section>

        <section className="cbx-section cbx-section--muted" id="differentiators">
          <SectionIntro
            eyebrow="Why ChopBox"
            title="The advantage is not just convenience. It is control."
            body="ChopBox behaves like an operating system for campus meals, not a generic delivery storefront."
          />

          <div className="cbx-feature-grid">
            {DIFFERENTIATORS.map((item) => (
              <DifferentiatorCard key={item.title} {...item} />
            ))}
          </div>
        </section>

        <section className="cbx-section cbx-section--roles" id="role-based">
          <SectionIntro
            eyebrow="Built for you"
            title="One campus system, designed for every side of the meal flow."
            body="The product works best when students, vendors, and riders all get a clearer operating experience."
          />

          <div className="cbx-role-grid">
            {ROLE_DETAILS.map((roleCard) => (
              <RoleCard
                key={roleCard.role}
                {...roleCard}
                active={content.roleHighlight === roleCard.role}
                actionLabel={
                  roleCard.role === "student"
                    ? "Get started"
                    : roleCard.role === "vendor"
                      ? "See vendor flow"
                      : "See rider flow"
                }
                onAction={() => handleRoleAction(roleCard.role)}
              />
            ))}
          </div>
        </section>

        <section className="cbx-section cbx-section--split cbx-section--clean" id="reliability">
          <div className="cbx-trust-copy">
            <SectionIntro
              eyebrow="System reliability"
              title="Built for reliable campus feeding"
              body="ChopBox creates a structured and accountable system where students always have access to meals, vendors receive consistent demand, and riders operate efficiently."
            />

            <ul className="cbx-trust-points">
              {TRUST_POINTS.map((point) => (
                <li key={point}>
                  <CheckCircle2 size={16} strokeWidth={2} />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="cbx-trust-panel">
            <div className="cbx-trust-metrics">
              {TRUST_METRICS.map((metric) => (
                <article key={metric.label} className="cbx-trust-metric">
                  <strong>{metric.value}</strong>
                  <span>{metric.label}</span>
                </article>
              ))}
            </div>

            <div className="cbx-trust-panel__note">
              <ShieldCheck size={18} strokeWidth={2} />
              <div>
                <strong>Dependability over hype</strong>
                <p>The promise is simple: funded orders, campus-aware routing, and cleaner food access for all three sides of the platform.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="cbx-final-cta" id="final-cta">
          <SectionIntro
            eyebrow="Final call"
            title="Start eating smarter today"
            body="Take control of your food budget and never miss a meal again."
            light
          />

          <div className="cbx-final-cta__actions">
            <button type="button" className="cbx-button cbx-button--light" onClick={handlePrimaryAction}>
              {navActionLabel}
              <ArrowRight size={16} strokeWidth={2} />
            </button>
            <button type="button" className="cbx-button cbx-button--outline-light" onClick={finalSecondaryAction}>
              {finalSecondaryLabel}
            </button>
          </div>
        </section>

        <footer className="cbx-footer">
          <div className="cbx-footer__lead">
            <span className="cbx-brand__mark cbx-brand__mark--footer">CB</span>
            <div>
              <h2>ChopBox</h2>
              <p>{content.footerNote}</p>
            </div>
          </div>

          <div className="cbx-footer__links">
            {FOOTER_COLUMNS.map((column) => (
              <FooterColumn
                key={column.title}
                {...column}
                onLinkClick={() => closeMobileNav()}
              />
            ))}
          </div>
        </footer>
      </div>
    </main>
  );
}
