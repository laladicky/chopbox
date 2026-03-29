import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  ChevronRight,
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
import logoFull from "../assets/branding/chopbox-logo-full.png";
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
    eyebrow: "Students",
    title: "Skipping meals becomes normal",
    description: "Poor budgeting and surprise expenses leave students without a dependable food balance.",
    Icon: GraduationCap,
  },
  {
    eyebrow: "Vendors",
    title: "Kitchen demand stays uncertain",
    description: "Cancelled and fake orders waste food, staff time, and confidence in campus demand.",
    Icon: Store,
  },
  {
    eyebrow: "Riders",
    title: "Delivery runs lose value fast",
    description: "Scattered pickups and loose order timing create longer trips with weaker earnings.",
    Icon: Bike,
  },
];

const CLOSED_LOOP_TABS = [
  {
    role: "student",
    label: "For students",
    eyebrow: "Students",
    title: "Meal Credits protect the budget before hunger becomes a problem.",
    description:
      "Students fund a separate meal balance and spend it only on food, so campus meals stay visible, planned, and available.",
    bullets: [
      "Food money stays dedicated to food",
      "Balance is clear before checkout",
      "Trusted campus vendors in one place",
    ],
    visualLabel: "Meal Credits wallet",
    visualHeadline: "Fund once. Spend only on meals.",
    visualRows: [
      { label: "Wallet funded", value: "Food-only balance ready" },
      { label: "Campus vendors", value: "Approved kitchens only" },
      { label: "Delivery handoff", value: "Tracked through drop-off" },
    ],
  },
  {
    role: "vendor",
    label: "For vendors",
    eyebrow: "Vendors",
    title: "Kitchens work from real demand instead of guesswork.",
    description:
      "Every ChopBox order is prepaid before prep begins, giving vendors cleaner queues, fewer reversals, and more predictable daily flow.",
    bullets: [
      "Orders arrive already funded",
      "Less food waste from cancellations",
      "Clearer prep-to-pickup timing",
    ],
    visualLabel: "Guaranteed queue",
    visualHeadline: "Cook for confirmed orders only.",
    visualRows: [
      { label: "Queue health", value: "Prepaid before prep" },
      { label: "Kitchen signal", value: "Real order volume only" },
      { label: "Pickup timing", value: "Structured rider collection" },
    ],
  },
  {
    role: "rider",
    label: "For riders",
    eyebrow: "Riders",
    title: "Campus delivery works better when pickups are structured.",
    description:
      "Riders move through clearer pickup timing and tighter batching, so short campus runs become more efficient and more worthwhile.",
    bullets: [
      "Prepaid orders move faster into fulfillment",
      "Batching improves trip value",
      "Cleaner handoff between vendor and rider",
    ],
    visualLabel: "Campus run",
    visualHeadline: "Batch smarter. Deliver cleaner.",
    visualRows: [
      { label: "Pickup batch", value: "Grouped by vendor" },
      { label: "Trip value", value: "Shorter, cleaner routes" },
      { label: "Drop-off flow", value: "Structured status updates" },
    ],
  },
];

const HOW_IT_WORKS_STEPS = [
  { number: "01", title: "Fund your wallet", description: "Add money as Meal Credits dedicated only for food.", Icon: CreditCard },
  { number: "02", title: "Order your meal", description: "Choose from trusted vendors operating on campus.", Icon: ReceiptText },
  { number: "03", title: "Get it delivered", description: "Riders deliver efficiently through optimized campus batching.", Icon: Bike },
];

const ADVANTAGE_FEATURES = [
  { title: "Money for food stays food", description: "Meal Credits cannot be redirected into other spending.", tone: "forest" },
  { title: "Zero fake or cancelled orders", description: "Every kitchen order is prepaid before prep begins.", tone: "charcoal" },
];

const ADVANTAGE_SUPPORT = [
  {
    title: "Built for campus life",
    description: "Purpose-built for student schedules, vendor operations, and tight campus routes.",
    Icon: GraduationCap,
  },
  {
    title: "Faster, more efficient delivery",
    description: "Batching improves speed, lowers waste, and makes short trips count.",
    Icon: Clock3,
  },
];
const ROLE_DETAILS = [
  {
    id: "students",
    role: "student",
    title: "Students",
    promise: "Never skip meals.",
    description:
      "Take control of your food budget, keep spending visible, and order with confidence when campus days get unpredictable.",
    actionLabel: "Get started",
    Icon: GraduationCap,
  },
  {
    id: "vendors",
    role: "vendor",
    title: "Vendors",
    promise: "Cook for guaranteed demand.",
    description:
      "Receive prepaid orders, eliminate cancellations, and run a cleaner kitchen flow built for campus volume.",
    actionLabel: "See vendor flow",
    Icon: Store,
  },
  {
    id: "riders",
    role: "rider",
    title: "Riders",
    promise: "Deliver smarter on campus.",
    description:
      "Batch more efficiently, reduce downtime, and work from better-structured pickup and drop-off timing.",
    actionLabel: "See rider flow",
    Icon: Bike,
  },
];

const RELIABILITY_SIGNALS = [
  "Meal Credits stay food-only from funding to checkout.",
  "Vendors receive orders that are already guaranteed.",
  "Riders operate in a clearer pickup and handoff sequence.",
];

const RELIABILITY_PANELS = [
  { title: "Food-only wallet", body: "Dedicated meal balance" },
  { title: "Prepaid checkout", body: "Guaranteed before prep" },
  { title: "Campus batching", body: "Structured delivery flow" },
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
      { label: "Support", href: "/support" },
      { label: "Vendor status", href: "/vendors/status" },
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
    roleHighlight: "student",
    heroTag: "Students, vendors, and riders stay inside one accountable meal loop.",
    heroVisualBadge: "Guaranteed campus orders",
    heroVisualCaption: "Prepaid before prep. Structured through delivery.",
    heroStatA: "Food-only balance",
    heroStatB: "Campus-approved vendors",
    heroStatC: "Batched delivery handoff",
    reliabilityChip: "Built for dependable campus feeding",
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
    roleHighlight: "student",
    heroTag: "Meal budgeting becomes visible before the day gets expensive.",
    heroVisualBadge: "Your meal balance",
    heroVisualCaption: "Food-only credits ready for approved campus vendors.",
    heroStatA: "Spend only on meals",
    heroStatB: "Know what is left",
    heroStatC: "Order with confidence",
    reliabilityChip: "Designed for daily student routines",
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
    roleHighlight: "vendor",
    heroTag: "Guaranteed demand protects kitchen time, margin, and planning.",
    heroVisualBadge: "Live prepaid queue",
    heroVisualCaption: "Orders are funded before the kitchen starts moving.",
    heroStatA: "No fake tickets",
    heroStatB: "Cleaner prep queue",
    heroStatC: "Structured pickup timing",
    reliabilityChip: "Built to protect kitchen operations",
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
    roleHighlight: "rider",
    heroTag: "Campus runs work better when pickup timing and batching stay structured.",
    heroVisualBadge: "Active pickup batch",
    heroVisualCaption: "Grouped vendor handoff, cleaner drop-off flow.",
    heroStatA: "Less idle waiting",
    heroStatB: "Higher-value trips",
    heroStatC: "Clearer status updates",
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

function SectionIntro({ eyebrow, title, body, align = "center", light = false }) {
  return (
    <div className={["cbx-section-intro", align === "left" ? "cbx-section-intro--left" : "", light ? "cbx-section-intro--light" : ""].filter(Boolean).join(" ")}>
      <p className="cbx-section-intro__eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p>{body}</p>
    </div>
  );
}

function ProblemCard({ eyebrow, title, description, Icon }) {
  return (
    <article className="cbx-problem-card">
      <div className="cbx-problem-card__media" aria-hidden="true">
        <span className="cbx-problem-card__label">{eyebrow}</span>
        <span className="cbx-icon-chip">
          <Icon size={18} strokeWidth={2} />
        </span>
        <div className="cbx-problem-card__stripes">
          <span />
          <span />
          <span />
        </div>
      </div>
      <div className="cbx-problem-card__body">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
    </article>
  );
}

function ProcessCard({ number, title, description, Icon }) {
  return (
    <article className="cbx-process-card">
      <div className="cbx-process-card__top">
        <span className="cbx-process-card__number">{number}</span>
        <span className="cbx-icon-chip cbx-icon-chip--warm">
          <Icon size={18} strokeWidth={2} />
        </span>
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
    </article>
  );
}

function RoleCard({ title, promise, description, actionLabel, Icon, onAction, active = false, id }) {
  return (
    <article id={id} className={active ? "cbx-role-card cbx-role-card--active" : "cbx-role-card"}>
      <div className="cbx-role-card__top">
        <span className="cbx-icon-chip">
          <Icon size={18} strokeWidth={2} />
        </span>
        {active ? <span className="cbx-role-card__tag">Current focus</span> : null}
      </div>
      <h3>{title}</h3>
      <strong>{promise}</strong>
      <p>{description}</p>
      <button type="button" className="cbx-inline-link" onClick={onAction}>
        {actionLabel}
        <ChevronRight size={16} strokeWidth={2} />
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
  const [activeLoopRole, setActiveLoopRole] = useState(content.roleHighlight);
  const activeLoop = CLOSED_LOOP_TABS.find((item) => item.role === activeLoopRole) ?? CLOSED_LOOP_TABS[0];

  useEffect(() => {
    setActiveLoopRole(content.roleHighlight);
  }, [content.roleHighlight]);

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

  function handleFinalSecondaryAction() {
    closeMobileNav();

    if (variant === "home") {
      scrollToSection("role-based");
      return;
    }

    openRoute("home", onSecondaryAction);
  }

  return (
    <main className={`cbx-landing cbx-landing--${variant}`} id="landing-top">
      <header className="cbx-nav-shell">
        <div className="cbx-shell">
          <div className="cbx-nav">
            <a href="#landing-top" className="cbx-brand" onClick={(event) => handleAnchorClick(event, "#landing-top")} aria-label="ChopBox home">
              <img src={logoFull} alt="ChopBox" className="cbx-brand__image" />
            </a>

            <button
              type="button"
              className="cbx-nav__toggle"
              aria-label={mobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((current) => !current)}
            >
              {mobileNavOpen ? <X size={18} strokeWidth={2} /> : <Menu size={18} strokeWidth={2} />}
            </button>

            <div className={mobileNavOpen ? "cbx-nav__panel is-open" : "cbx-nav__panel"}>
              <nav className="cbx-nav__links" aria-label="Primary">
                {NAV_ITEMS.map((item) => (
                  <a key={item.label} href={`#${item.target}`} className="cbx-nav__link" onClick={(event) => handleAnchorClick(event, `#${item.target}`)}>
                    {item.label}
                  </a>
                ))}
              </nav>

              <button type="button" className="cbx-button cbx-button--primary cbx-nav__cta" onClick={handlePrimaryAction}>
                {navActionLabel}
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="cbx-shell">
        <section className="cbx-hero">
          <div className="cbx-hero__media" aria-hidden="true">
            <div className="cbx-hero__image-panel">
              <div className="cbx-hero__image-badge">{content.heroVisualBadge}</div>
              <div className="cbx-hero__image-plate">
                <div className="cbx-hero__image-plate-core" />
                <div className="cbx-hero__image-ticket cbx-hero__image-ticket--top">
                  <strong>Meal Credits</strong>
                  <span>{content.heroStatA}</span>
                </div>
                <div className="cbx-hero__image-ticket cbx-hero__image-ticket--bottom">
                  <strong>Closed-loop flow</strong>
                  <span>{content.heroStatB}</span>
                </div>
                <img src={logoFull} alt="" className="cbx-hero__image-logo" />
              </div>
              <p className="cbx-hero__image-caption">{content.heroVisualCaption}</p>
            </div>

            <div className="cbx-hero__stat-row">
              <div className="cbx-hero__stat-card">
                <span>Balance logic</span>
                <strong>{content.heroStatA}</strong>
              </div>
              <div className="cbx-hero__stat-card">
                <span>Platform structure</span>
                <strong>{content.heroStatC}</strong>
              </div>
            </div>
          </div>

          <div className="cbx-hero__copy">
            <div className="cbx-hero__kickers">
              <span className="cbx-kicker">{content.eyebrow}</span>
              <span className="cbx-kicker cbx-kicker--soft">{content.reliabilityChip}</span>
            </div>

            <h1>{content.headline}</h1>
            <p>{content.description}</p>

            <div className="cbx-hero__actions">
              <button type="button" className="cbx-button cbx-button--primary" onClick={handlePrimaryAction}>
                {navActionLabel}
                <ArrowRight size={16} strokeWidth={2} />
              </button>
              <button type="button" className="cbx-button cbx-button--secondary" onClick={handleSecondaryAction}>
                {isAuthenticated && variant !== "home" ? "Back Home" : content.secondaryLabel}
              </button>
            </div>

            <div className="cbx-hero__trust">
              <CheckCircle2 size={16} strokeWidth={2} />
              <span>{content.heroTag}</span>
            </div>
          </div>
        </section>

        <section className="cbx-section cbx-section--problem" id="problem">
          <SectionIntro
            eyebrow="The problem"
            title="The campus food system breaks down when the money is unstructured."
            body="Students, vendors, and riders all feel the cost when food access depends on loose spending and unreliable orders."
          />
          <div className="cbx-problem-grid">
            {PROBLEM_ITEMS.map((item) => <ProblemCard key={item.title} {...item} />)}
          </div>
        </section>
        <section className="cbx-section" id="solution">
          <SectionIntro
            eyebrow="The closed loop"
            title="A system built for reliable campus feeding"
            body="ChopBox is a prepaid meal-credit system that keeps student funds dedicated to food, gives vendors guaranteed orders, and creates a more efficient delivery flow on campus."
          />

          <div className="cbx-loop">
            <div className="cbx-loop__tabs" role="tablist" aria-label="Closed-loop views">
              {CLOSED_LOOP_TABS.map((tab) => (
                <button
                  key={tab.role}
                  type="button"
                  className={tab.role === activeLoop.role ? "cbx-loop__tab is-active" : "cbx-loop__tab"}
                  role="tab"
                  aria-selected={tab.role === activeLoop.role}
                  onClick={() => setActiveLoopRole(tab.role)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="cbx-loop__panel">
              <div className="cbx-loop__visual" aria-hidden="true">
                <div className="cbx-loop__visual-main">
                  <span>{activeLoop.visualLabel}</span>
                  <strong>{activeLoop.visualHeadline}</strong>
                  <div className="cbx-loop__visual-sequence">
                    {activeLoop.visualRows.map((row) => (
                      <div key={row.label} className="cbx-loop__visual-row">
                        <p>{row.label}</p>
                        <span>{row.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="cbx-loop__visual-side">
                  <div className="cbx-loop__mini-card">
                    <WalletMinimal size={18} strokeWidth={2} />
                    <strong>Protected balance</strong>
                    <span>Funds stay meal-specific.</span>
                  </div>
                  <div className="cbx-loop__mini-card">
                    <ShieldCheck size={18} strokeWidth={2} />
                    <strong>Guaranteed order</strong>
                    <span>Prepaid before prep.</span>
                  </div>
                </div>
              </div>

              <div className="cbx-loop__copy">
                <p className="cbx-loop__eyebrow">{activeLoop.eyebrow}</p>
                <h3>{activeLoop.title}</h3>
                <p>{activeLoop.description}</p>
                <ul className="cbx-check-list">
                  {activeLoop.bullets.map((bullet) => (
                    <li key={bullet}>
                      <CheckCircle2 size={16} strokeWidth={2} />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
                <button type="button" className="cbx-button cbx-button--secondary" onClick={() => handleRoleAction(activeLoop.role)}>
                  {activeLoop.role === "student"
                    ? "Explore student access"
                    : activeLoop.role === "vendor"
                      ? "Explore vendor access"
                      : "Explore rider access"}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="cbx-section" id="how-it-works">
          <SectionIntro
            eyebrow="How ChopBox works"
            title="Three steps to reliable meals"
            body="The student flow stays simple on the surface while the system behind it keeps vendors and riders in a better operating lane."
          />
          <div className="cbx-process-grid">
            {HOW_IT_WORKS_STEPS.map((step) => <ProcessCard key={step.number} {...step} />)}
          </div>
        </section>

        <section className="cbx-section cbx-section--dark-contrast" id="differentiators">
          <SectionIntro
            eyebrow="Why ChopBox wins"
            title="The advantage is structure, not noise."
            body="ChopBox behaves like an operating system for campus feeding, not a generic delivery storefront."
          />

          <div className="cbx-advantage-grid">
            {ADVANTAGE_FEATURES.map((item) => (
              <article key={item.title} className={`cbx-advantage-banner cbx-advantage-banner--${item.tone}`}>
                <div className="cbx-advantage-banner__overlay" />
                <div className="cbx-advantage-banner__content">
                  <span>Core advantage</span>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              </article>
            ))}
          </div>

          <div className="cbx-advantage-support">
            {ADVANTAGE_SUPPORT.map((item) => (
              <article key={item.title} className="cbx-advantage-support__card">
                <span className="cbx-icon-chip">
                  <item.Icon size={18} strokeWidth={2} />
                </span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="cbx-section" id="role-based">
          <div className="cbx-role-heading">
            <SectionIntro
              eyebrow="Built for everyone on campus"
              title="One platform, designed around every side of the meal flow."
              body="Students, vendors, and riders each get a clearer operating experience inside the same structured system."
              align="left"
            />
            <div className="cbx-role-heading__aside">
              <p>This is where ChopBox stops looking like a generic delivery app. The value is different for each role, but the system stays connected.</p>
            </div>
          </div>

          <div className="cbx-role-layout">
            <RoleCard {...ROLE_DETAILS[0]} active={content.roleHighlight === ROLE_DETAILS[0].role} onAction={() => handleRoleAction(ROLE_DETAILS[0].role)} />

            <div className="cbx-role-visual" aria-hidden="true">
              <div className="cbx-role-visual__panel">
                <span className="cbx-role-visual__eyebrow">Campus network</span>
                <strong>Structured drop-offs, approved vendors, visible meal balance.</strong>
                <div className="cbx-role-visual__routes">
                  <span>Meal Credits</span>
                  <span>Vendor queue</span>
                  <span>Rider batch</span>
                </div>
              </div>
            </div>

            <RoleCard {...ROLE_DETAILS[1]} active={content.roleHighlight === ROLE_DETAILS[1].role} onAction={() => handleRoleAction(ROLE_DETAILS[1].role)} />
            <RoleCard {...ROLE_DETAILS[2]} active={content.roleHighlight === ROLE_DETAILS[2].role} onAction={() => handleRoleAction(ROLE_DETAILS[2].role)} />
          </div>
        </section>
        <section className="cbx-section" id="reliability">
          <SectionIntro
            eyebrow="A system built to last"
            title="Built for reliable campus feeding"
            body="ChopBox creates a structured and accountable system where students always have access to meals, vendors receive consistent demand, and riders operate efficiently."
          />

          <div className="cbx-reliability">
            <div className="cbx-reliability__copy">
              <p className="cbx-reliability__label">How it works</p>
              <h3>Prepaid orders eliminate risk before the delivery flow even starts.</h3>
              <p>Money is committed before a kitchen prepares and before a rider makes the trip. That single rule makes the whole system more dependable.</p>
              <ul className="cbx-check-list">
                {RELIABILITY_SIGNALS.map((item) => (
                  <li key={item}>
                    <CheckCircle2 size={16} strokeWidth={2} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="cbx-reliability__visual" aria-hidden="true">
              <div className="cbx-reliability__hero-card">
                <img src={logoFull} alt="" className="cbx-reliability__logo" />
                <strong>Reliable meal access starts before checkout.</strong>
                <p>Prepaid demand, approved vendors, and cleaner handoff timing all live inside one operating loop.</p>
              </div>
              <div className="cbx-reliability__signal-grid">
                {RELIABILITY_PANELS.map((panel) => (
                  <div key={panel.title} className="cbx-reliability__signal">
                    <span>{panel.title}</span>
                    <strong>{panel.body}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="cbx-final-cta" id="final-cta">
          <div className="cbx-final-cta__overlay" />
          <div className="cbx-final-cta__content">
            <SectionIntro eyebrow="Start eating better today" title="Start eating smarter today" body="Take control of your food budget and never miss a meal again." light />
            <div className="cbx-final-cta__actions">
              <button type="button" className="cbx-button cbx-button--light" onClick={handlePrimaryAction}>
                {navActionLabel}
                <ArrowRight size={16} strokeWidth={2} />
              </button>
              <button type="button" className="cbx-button cbx-button--outline" onClick={handleFinalSecondaryAction}>
                {finalSecondaryLabel}
              </button>
            </div>
          </div>
        </section>

        <footer className="cbx-footer">
          <div className="cbx-footer__main">
            <div className="cbx-footer__brand">
              <img src={logoFull} alt="ChopBox" className="cbx-footer__logo" />
              <p>{content.footerNote}</p>
            </div>

            <div className="cbx-footer__links">
              {FOOTER_COLUMNS.map((column) => <FooterColumn key={column.title} {...column} onLinkClick={() => closeMobileNav()} />)}
            </div>
          </div>

          <div className="cbx-footer__aside">
            <span className="cbx-footer__aside-label">Campus launch</span>
            <h3>Move from interest to access.</h3>
            <p>Start as a student, apply as a vendor, or track an application status without losing the main ChopBox flow.</p>
            <div className="cbx-footer__aside-actions">
              <button type="button" className="cbx-button cbx-button--secondary" onClick={handlePrimaryAction}>
                {navActionLabel}
              </button>
              <button type="button" className="cbx-inline-link" onClick={handleSecondaryAction}>
                {content.secondaryLabel}
                <ChevronRight size={16} strokeWidth={2} />
              </button>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
