import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bike,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CreditCard,
  Image,
  Mail,
  Menu,
  ReceiptText,
  ShieldCheck,
  Store,
  Users,
  WalletMinimal,
  X,
} from "lucide-react";
import logoWordmark from "../assets/branding/chopbox-wordmark.png";
import HeroIllustration from "../assets/illustrations/HeroIllustration.jsx";
import StepIllustrationOne from "../assets/illustrations/StepIllustrationOne.jsx";
import StepIllustrationTwo from "../assets/illustrations/StepIllustrationTwo.jsx";
import StepIllustrationThree from "../assets/illustrations/StepIllustrationThree.jsx";
import sceneOne from "../assets/illustrations/onboarding/scene-1.svg";
import sceneTwo from "../assets/illustrations/onboarding/scene-2.svg";
import sceneThree from "../assets/illustrations/onboarding/scene-3.svg";
import { getRoleAppUrl, isWebAppBuild } from "../lib/appConfig.js";
import "./PublicLandingPage.css";

const WEB_BUILD = isWebAppBuild();

const PUBLIC_PATHS = {
  home: "/",
  why: "/why-chopbox",
  how: "/how-it-works",
  student: "/student",
  vendor: "/vendor",
  rider: "/rider",
  vendorApply: "/vendors/apply",
  vendorStatus: "/vendors/status",
  terms: "/terms",
};

const HERO_CONTENT = {
  home: {
    eyebrow: "Campus meal credits",
    title: "Food money stays food money on campus",
    description:
      "ChopBox keeps meal spending dedicated to food only, connecting students, vendors, and riders through one structured campus system.",
    primaryLabel: "Start",
    secondaryLabel: "Learn more",
    mediaLabel: "Home hero media",
    mediaNote: "Circular lifestyle image placeholder",
  },
  "why-chopbox": {
    eyebrow: "Our story",
    title: "Built on need",
    description:
      "ChopBox exists because campus food access breaks down when the budget, vendor demand, and delivery flow are all disconnected.",
    primaryLabel: "Start",
    secondaryLabel: "Learn more",
  },
  "how-it-works": {
    eyebrow: "Journey",
    title: "How ChopBox works",
    description:
      "A simple system designed to protect student meals, guarantee vendor demand, and improve campus delivery movement.",
    primaryLabel: "Start",
    secondaryLabel: "Why ChopBox",
  },
  student: {
    eyebrow: "Students",
    title: "Eat well, always",
    description: "Keep food money visible, protected, and ready when campus days get busy.",
    primaryLabel: "Start",
    secondaryLabel: "Back home",
  },
  vendor: {
    eyebrow: "Vendors",
    title: "Meet our partners",
    description:
      "Reliable food vendors extend great food to hungry students daily with a demand signal they can actually trust.",
    primaryLabel: "Apply",
    secondaryLabel: "Learn more",
  },
  rider: {
    eyebrow: "Riders",
    title: "Earn more efficiently",
    description:
      "ChopBox structures campus deliveries so you work smarter, not harder, and earn more consistently.",
    primaryLabel: "Start",
    secondaryLabel: "Learn more",
  },
};

const HOME_PROBLEMS = [
  {
    eyebrow: "Hunger",
    title: "Students spend food money on other things",
    body: "Allocated meal cash shifts toward other urgent campus costs and reliable eating gets delayed.",
  },
  {
    eyebrow: "Waste",
    title: "Vendors cook for orders that evaporate",
    body: "Unconfirmed demand leaves kitchens uncertain about what to expect and when to prep it.",
  },
  {
    eyebrow: "Chaos",
    title: "Riders work inefficient routes for thin margins",
    body: "Scattered orders mean longer handoff windows and lower-value campus trips.",
  },
];

const HOME_STEPS = [
  { title: "Fund your meal wallet", body: "Add money into a food-only balance before the day gets expensive.", Icon: WalletMinimal },
  { title: "Choose your vendor", body: "Order from trusted campus kitchens that already fit the ChopBox flow.", Icon: Store },
  { title: "Place your order", body: "Use prepaid credits so the order is guaranteed before prep begins.", Icon: ReceiptText },
  { title: "Get it delivered", body: "Riders move meals through a clearer, tighter handoff system.", Icon: Bike },
];

const HOME_ADVANTAGES = [
  {
    title: "Credits lock into food only",
    body: "Meal money remains visible and protected instead of quietly drifting into unrelated spending.",
  },
  {
    title: "Orders arrive already guaranteed",
    body: "Vendors cook against prepaid demand, not hope, which makes fulfillment cleaner for everyone.",
  },
];

const HOME_ROLE_STORIES = [
  {
    eyebrow: "Students",
    title: "Meals stay visible all week",
    body: "Protected meal balance makes it easier to plan, order, and avoid skipped meals.",
    action: "Explore students",
    path: PUBLIC_PATHS.student,
  },
  {
    eyebrow: "Vendors",
    title: "Kitchen demand becomes more predictable",
    body: "Prepaid orders reduce waste and create cleaner prep flow through campus rushes.",
    action: "Explore vendors",
    path: PUBLIC_PATHS.vendor,
  },
  {
    eyebrow: "Riders",
    title: "Delivery runs make more sense",
    body: "Tighter batching and structured handoffs create better trip value across campus.",
    action: "Explore riders",
    path: PUBLIC_PATHS.rider,
  },
];

const WHY_LOGOS = ["Webflow", "Relume", "Webflow", "Relume"];

const TEAM_MEMBERS = [
  { name: "Marcus Chen", role: "Finance Lead", bio: "Builds the systems that keep campus food access sustainable." },
  { name: "Sarah Ofori", role: "Design Lead", bio: "Shapes the student and operator experience across the product." },
  { name: "James Rodriguez", role: "Operations Lead", bio: "Connects vendors, riders, and campus partners into one delivery flow." },
  { name: "Priya Das", role: "Growth Lead", bio: "Focuses on launch strategy, campus expansion, and trusted adoption." },
];

const WHY_STORIES = [
  {
    brand: "Webflow",
    quote: "ChopBox designs meal access around how students really live, budget, and move through campus.",
    name: "Maria Chen",
    role: "Campus advisor",
  },
  {
    brand: "Relume",
    quote: "The system works because it protects demand before anyone in the chain has to take the risk.",
    name: "James Cole",
    role: "Operations reviewer",
  },
  {
    brand: "Webflow",
    quote: "What makes ChopBox different is how clearly the student, vendor, and rider incentives line up.",
    name: "Maya Patel",
    role: "Product partner",
  },
];

const HOW_WALLET_STEPS = [
  { title: "Browse and order from trusted vendors", body: "Choose from campus food vendors already aligned with the ChopBox flow." },
  { title: "Receive your meal through reliable riders", body: "Structured order timing improves the vendor-to-rider handoff." },
  { title: "Prepaid credits ensure funds go only toward meals", body: "Your balance stays meal-specific instead of getting absorbed into daily spending." },
];

const HOW_OUTCOMES = [
  { title: "Vendors get paid upfront always", body: "Every order enters the kitchen as funded demand, not a risky maybe." },
  { title: "Riders deliver with purpose and efficiency", body: "Grouped campus runs mean better movement and less wasted waiting." },
  { title: "Money stays where it matters most", body: "Protected meal credits help students keep food spending consistent." },
];

const STUDENT_DIFFERENCE = [
  { title: "Trusted campus vendors", body: "Find approved kitchens that fit the student meal flow from the start." },
  { title: "Convenient delivery on campus", body: "Meals arrive through a tighter handoff process built for student schedules." },
  { title: "Meal credits for better budgeting", body: "Food money stays visible before it disappears into everything else." },
];

const STUDENT_BENEFITS = [
  { title: "Your food budget is always here when you need it", body: "Protected balance makes meals easier to plan around classes and deadlines." },
  { title: "Track spending and manage your credits easily", body: "You always know what is left before checkout and before the week slips away." },
  { title: "Meals are guaranteed and delivered reliably", body: "Prepaid demand creates a steadier vendor and rider flow for campus orders." },
];

const STUDENT_STEPS = [
  { title: "Load credits", body: "Fund the wallet that is dedicated only to meals.", Icon: CreditCard },
  { title: "Choose vendor", body: "Browse trusted kitchens already set up for ChopBox.", Icon: Store },
  { title: "Create account", body: "Get into the meal flow quickly and keep your balance visible.", Icon: Users },
  { title: "Order and eat", body: "Place the order knowing the system protects the handoff.", Icon: ReceiptText },
];

const VENDOR_SUCCESS = [
  { eyebrow: "Simple", title: "Get started in minutes", body: "Apply quickly, connect your kitchen, and move through a clear review process." },
  { eyebrow: "Demand", title: "Access hungry students", body: "Reach a campus market that already needs reliable daily food options." },
  { eyebrow: "Guaranteed", title: "Payments you can trust", body: "Prepaid credits mean payment is committed before prep starts." },
];
const VENDOR_STORIES = [
  {
    brand: "Webflow",
    quote: "ChopBox connected us to hundreds of students and new repeat customers almost immediately.",
    name: "Maria Salazar",
    role: "Owner, Santos Kitchen",
  },
  {
    brand: "Relume",
    quote: "The prepaid credit model helped us plan around rushes and cut down on wasted prep.",
    name: "James Chen",
    role: "Owner, Chen University Eats",
  },
  {
    brand: "Webflow",
    quote: "We doubled our lunch orders since joining the platform, and riders made fulfilment smoother.",
    name: "Maya Patel",
    role: "Manager, Route Restaurant",
  },
];

const RIDER_FEATURES = [
  { title: "Consistent demand", body: "The campus generates consistent demand, and ChopBox makes sure you hit the right routes." },
  { title: "Batched deliveries", body: "Prepaid orders mean every campus route already carries purpose and cleaner timing." },
  { title: "Smarter routing", body: "Fewer dead-end trips and tighter pickup windows make short campus runs count." },
];

const RIDER_STORIES = [
  {
    brand: "Webflow",
    quote: "With ChopBox, I spend half my shift making the most food, not waiting between orders.",
    name: "Estyrose Mensah",
    role: "ChopBox delivery rider",
  },
  {
    brand: "Relume",
    quote: "Riding orders changed everything for me. My earnings went up because the runs finally made sense.",
    name: "Abdul Rahman",
    role: "Campus courier",
  },
  {
    brand: "Webflow",
    quote: "The campus keeps me moving, and the vendors keep me busy. I feel like real work, not just random errands.",
    name: "Suleman Badu",
    role: "Campus rider",
  },
];

const HOW_FAQS = [
  { question: "How do I load credits?", answer: "Students fund their ChopBox wallet first, then use those credits only for food orders on campus." },
  { question: "Can prepaid credits absorb other expenses?", answer: "No. The meal wallet is designed to keep those funds visible and committed to campus meals." },
  { question: "What happens if my order is late?", answer: "Orders still move through a tracked vendor-to-rider flow so status stays clear and delivery issues are easier to resolve." },
  { question: "Do all vendors and riders qualify?", answer: "No. Vendors and riders move through approval before they enter the live ChopBox operating loop." },
];

const STUDENT_FAQS = [
  { question: "How do meal credits work?", answer: "You add funds into a protected ChopBox balance and spend them only on food inside the platform." },
  { question: "Can I track my spending?", answer: "Yes. The balance stays visible before checkout, so you always know what remains for meals." },
  { question: "What if I need support?", answer: "ChopBox keeps order, vendor, and delivery flow inside one system so help requests are easier to resolve." },
  { question: "Are there fees?", answer: "Order totals remain visible in the app before checkout so you know the full meal cost ahead of time." },
];

const FOOTER_COLUMNS = [
  {
    title: "Platform",
    links: [
      { label: "Home", path: PUBLIC_PATHS.home },
      { label: "About Us", path: PUBLIC_PATHS.why },
      { label: "How it works", path: PUBLIC_PATHS.how },
      { label: "Vendors", path: PUBLIC_PATHS.vendor },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Students", path: PUBLIC_PATHS.student },
      { label: "Riders", path: PUBLIC_PATHS.rider },
      { label: "Apply as vendor", path: PUBLIC_PATHS.vendorApply },
      { label: "Vendor status", path: PUBLIC_PATHS.vendorStatus },
    ],
  },
  {
    title: "Privacy",
    links: [
      { label: "Terms", path: PUBLIC_PATHS.terms },
      { label: "Cookies", path: PUBLIC_PATHS.terms },
      { label: "Status", path: PUBLIC_PATHS.vendorStatus },
      { label: "Start", path: PUBLIC_PATHS.home, action: "start" },
    ],
  },
];

function openPublicPath(path, fallback) {
  if (typeof window === "undefined") {
    fallback?.();
    return;
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  if (window.location.pathname === normalizedPath) {
    return;
  }

  if (WEB_BUILD) {
    window.location.assign(normalizedPath);
    return;
  }

  const publicUrl = getRoleAppUrl("web", normalizedPath);
  if (publicUrl) {
    window.location.assign(publicUrl);
    return;
  }

  fallback?.();
}

function SectionHeader({ eyebrow, title, body, align = "center" }) {
  return (
    <div className={`cbx-section-header cbx-section-header--${align}`}>
      {eyebrow ? <p className="cbx-section-header__eyebrow">{eyebrow}</p> : null}
      <h2>{title}</h2>
      {body ? <p className="cbx-section-header__body">{body}</p> : null}
    </div>
  );
}

function MediaPlaceholder({
  label,
  note,
  circle = false,
  tall = false,
  compact = false,
  variant = "default",
  chips = [],
  visual = null,
}) {
  const className = [
    "cbx-media-placeholder",
    circle ? "cbx-media-placeholder--circle" : "",
    tall ? "cbx-media-placeholder--tall" : "",
    compact ? "cbx-media-placeholder--compact" : "",
    variant ? `cbx-media-placeholder--${variant}` : "",
  ].filter(Boolean).join(" ");

  return (
    <div className={className} aria-hidden="true">
      {visual ? (
        <div className="cbx-media-placeholder__visual">{visual}</div>
      ) : (
        <span className="cbx-media-placeholder__icon">
          <Image size={compact ? 20 : 28} strokeWidth={1.8} />
        </span>
      )}
      {chips.length ? (
        <div className="cbx-media-placeholder__chips">
          {chips.map((chip) => (
            <span key={`${label}-${chip}`}>{chip}</span>
          ))}
        </div>
      ) : null}
      <strong>{label}</strong>
      {note ? <span>{note}</span> : null}
    </div>
  );
}

function ActionButton({ children, tone = "primary", onClick, icon = null }) {
  return (
    <button type="button" className={`cbx-button cbx-button--${tone}`} onClick={onClick}>
      <span>{children}</span>
      {icon}
    </button>
  );
}

function FeatureCard({ eyebrow, title, body, action, onAction, Icon = null, tone = "default" }) {
  return (
    <article className={tone === "default" ? "cbx-feature-card" : `cbx-feature-card cbx-feature-card--${tone}`}>
      {eyebrow ? <p className="cbx-feature-card__eyebrow">{eyebrow}</p> : null}
      {Icon ? (
        <span className="cbx-feature-card__icon">
          <Icon size={18} strokeWidth={1.8} />
        </span>
      ) : null}
      <h3>{title}</h3>
      <p>{body}</p>
      {action ? (
        <button type="button" className="cbx-inline-link" onClick={onAction}>
          {action}
          <ChevronRight size={16} strokeWidth={2} />
        </button>
      ) : null}
    </article>
  );
}

function TestimonialCard({ brand, quote, name, role }) {
  return (
    <article className="cbx-testimonial-card">
      <div className="cbx-testimonial-card__top">
        <span className="cbx-logo-chip">{brand}</span>
        <div className="cbx-rating" aria-label="5 stars">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>
      <p className="cbx-testimonial-card__quote">"{quote}"</p>
      <div className="cbx-testimonial-card__meta">
        <strong>{name}</strong>
        <span>{role}</span>
      </div>
      <button type="button" className="cbx-inline-link">
        Read case study
        <ChevronRight size={16} strokeWidth={2} />
      </button>
    </article>
  );
}

function FaqList({ items }) {
  return (
    <div className="cbx-faq-list">
      {items.map((item) => (
        <details key={item.question} className="cbx-faq-item">
          <summary>
            <span>{item.question}</span>
            <ChevronRight size={16} strokeWidth={2} />
          </summary>
          <p>{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

function FooterColumn({ title, links, onNavigate, onStart }) {
  return (
    <div className="cbx-footer__column">
      <h3>{title}</h3>
      <ul>
        {links.map((link) => (
          <li key={`${title}-${link.label}`}>
            <button
              type="button"
              onClick={() => {
                if (link.action === "start") {
                  onStart();
                  return;
                }
                onNavigate(link.path);
              }}
            >
              {link.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
function MarketingNav({ currentPage, isAuthenticated, onStart, onNavigate, onOpenVendorApply }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const resourcesRef = useRef(null);

  useEffect(() => {
    setMobileOpen(false);
    setResourcesOpen(false);
  }, [currentPage]);

  useEffect(() => {
    function handlePointerDown(event) {
      if (!resourcesRef.current?.contains(event.target)) {
        setResourcesOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, []);

  const resourceActive = currentPage === "why-chopbox"
    || currentPage === "how-it-works"
    || currentPage === "student"
    || currentPage === "rider";

  const startLabel = isAuthenticated ? "Open app" : "Start";

  function go(path) {
    setMobileOpen(false);
    setResourcesOpen(false);
    onNavigate(path);
  }

  return (
    <header className="cbx-public__nav-shell">
      <div className="cbx-public__nav-bar">
        <button type="button" className="cbx-public__brand" onClick={() => go(PUBLIC_PATHS.home)} aria-label="Open ChopBox home">
          <img src={logoWordmark} alt="ChopBox" />
        </button>

        <button
          type="button"
          className="cbx-public__nav-toggle"
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          onClick={() => setMobileOpen((open) => !open)}
        >
          {mobileOpen ? <X size={18} strokeWidth={2} /> : <Menu size={18} strokeWidth={2} />}
        </button>

        <div className={mobileOpen ? "cbx-public__nav-panel is-open" : "cbx-public__nav-panel"}>
          <nav className="cbx-public__nav-links" aria-label="Primary">
            <button type="button" className={currentPage === "home" ? "cbx-public__nav-link is-active" : "cbx-public__nav-link"} onClick={() => go(PUBLIC_PATHS.home)}>Home</button>
            <button type="button" className={currentPage === "why-chopbox" ? "cbx-public__nav-link is-active" : "cbx-public__nav-link"} onClick={() => go(PUBLIC_PATHS.why)}>About Us</button>
            <button type="button" className={currentPage === "vendor" ? "cbx-public__nav-link is-active" : "cbx-public__nav-link"} onClick={() => go(PUBLIC_PATHS.vendor)}>Vendors</button>
            <div className="cbx-public__resources" ref={resourcesRef}>
              <button type="button" className={resourceActive || resourcesOpen ? "cbx-public__nav-link is-active" : "cbx-public__nav-link"} onClick={() => setResourcesOpen((open) => !open)}>
                <span>Resources</span>
                <ChevronDown size={14} strokeWidth={2} />
              </button>
              <div className={resourcesOpen ? "cbx-public__resources-menu is-open" : "cbx-public__resources-menu"}>
                <button type="button" onClick={() => go(PUBLIC_PATHS.how)}>How ChopBox works</button>
                <button type="button" onClick={() => go(PUBLIC_PATHS.student)}>For students</button>
                <button type="button" onClick={() => go(PUBLIC_PATHS.rider)}>For riders</button>
                <button type="button" onClick={onOpenVendorApply}>Vendor application</button>
              </div>
            </div>
          </nav>

          <div className="cbx-public__nav-actions">
            <button type="button" className="cbx-public__text-action" onClick={onStart}>{isAuthenticated ? "Dashboard" : "Login"}</button>
            <ActionButton tone="primary" onClick={onStart}>{startLabel}</ActionButton>
          </div>
        </div>
      </div>
    </header>
  );
}

function MarketingFooter({ onNavigate, onStart }) {
  return (
    <footer className="cbx-footer">
      <div className="cbx-footer__shell">
        <div className="cbx-footer__main">
          <div className="cbx-footer__brand-block">
            <img src={logoWordmark} alt="ChopBox" className="cbx-footer__brand-image" />
            <p>ChopBox brings students, vendors, and riders into one meal-credit system designed for dependable campus feeding.</p>
          </div>

          <div className="cbx-footer__columns">
            {FOOTER_COLUMNS.map((column) => (
              <FooterColumn key={column.title} title={column.title} links={column.links} onNavigate={onNavigate} onStart={onStart} />
            ))}
          </div>

          <div className="cbx-footer__news">
            <h3>News</h3>
            <p>Get updates on new vendors, features, and ways to make campus dining simpler.</p>
            <button type="button" className="cbx-footer__subscribe" onClick={onStart}>Subscribe</button>
          </div>
        </div>

        <div className="cbx-footer__bottom">
          <span>(c) 2026 ChopBox. All rights reserved.</span>
          <div className="cbx-footer__meta-links">
            <button type="button" onClick={() => onNavigate(PUBLIC_PATHS.terms)}>Privacy Policy</button>
            <button type="button" onClick={() => onNavigate(PUBLIC_PATHS.terms)}>Terms of Service</button>
            <button type="button" onClick={() => onNavigate(PUBLIC_PATHS.terms)}>Cookie Settings</button>
          </div>
          <div className="cbx-footer__social" aria-hidden="true">
            <span>IG</span>
            <span>X</span>
            <span>LI</span>
            <span>YT</span>
            <span><Mail size={12} strokeWidth={2} /></span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function PublicLandingPage({ variant = "home", isAuthenticated = false, onPrimaryAction, onSecondaryAction, onTertiaryAction }) {
  const hero = HERO_CONTENT[variant] ?? HERO_CONTENT.home;

  function handleStart() {
    onPrimaryAction?.();
  }

  function handleVendorApply() {
    if (typeof onSecondaryAction === "function") {
      onSecondaryAction();
      return;
    }
    openPublicPath(PUBLIC_PATHS.vendorApply);
  }

  function handleRiderAction() {
    if (typeof onTertiaryAction === "function") {
      onTertiaryAction();
      return;
    }
    openPublicPath(PUBLIC_PATHS.rider);
  }

  function navigate(path) {
    openPublicPath(path);
  }

  function renderHomePage() {
    return (
      <>
        <section className="cbx-page-section cbx-page-section--hero-home">
          <div className="cbx-hero-home">
            <div className="cbx-hero-home__media">
              <MediaPlaceholder
                label={hero.mediaLabel}
                note="Protected meal credits, trusted vendors, and campus delivery in one operating loop."
                variant="hero"
                chips={["Food wallet", "Vendor demand", "Rider flow"]}
                visual={<HeroIllustration className="cbx-illustration cbx-illustration--hero" />}
              />
            </div>
            <div className="cbx-hero-home__copy">
              <p className="cbx-page-eyebrow">{hero.eyebrow}</p>
              <h1>{hero.title}</h1>
              <p>{hero.description}</p>
              <div className="cbx-actions">
                <ActionButton tone="primary" onClick={handleStart} icon={<ArrowRight size={16} strokeWidth={2} />}>{isAuthenticated ? "Open app" : hero.primaryLabel}</ActionButton>
                <ActionButton tone="ghost" onClick={() => navigate(PUBLIC_PATHS.why)}>{hero.secondaryLabel}</ActionButton>
              </div>
            </div>
          </div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Broken" title="The campus food system fails everyone" body="Students strain thin budgets, vendors cook for uncertain demand, and riders lose value on poor routes." />
          <div className="cbx-grid cbx-grid--3">
            {HOME_PROBLEMS.map((item) => (
              <article key={item.title} className="cbx-problem-card">
                <MediaPlaceholder label={item.eyebrow} compact variant="signal" />
                <div className="cbx-problem-card__body">
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                  <button type="button" className="cbx-inline-link">Learn<ChevronRight size={16} strokeWidth={2} /></button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Framework" title="The closed loop" body="Credits stay committed to food, vendors only receive funded orders, and campus delivery works inside a clearer operating lane." />
          <div className="cbx-split-card">
            <MediaPlaceholder
              label="Closed-loop visual"
              note="A single system ties budgeting, prep, and movement together."
              tall
              variant="scene"
              chips={["Protected credits", "Funded prep", "Smarter routes"]}
              visual={<img src={sceneThree} alt="" />}
            />
            <div className="cbx-split-card__content">
              <article className="cbx-split-card__item"><h3>Money stays locked for food use</h3><p>Meal credits stay visible, protected, and available when students actually need to eat.</p></article>
              <article className="cbx-split-card__item"><h3>Orders arrive already guaranteed</h3><p>Vendors move from guesswork to cleaner prep because each order is funded first.</p></article>
              <article className="cbx-split-card__item"><h3>Riders work clearer routes</h3><p>Structured timing and tighter pickup flow make short campus deliveries more worthwhile.</p></article>
            </div>
          </div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Delivery" title="Three steps to reliable meals" body="The ChopBox flow is simple for students and structured for everyone supporting the meal." />
          <div className="cbx-grid cbx-grid--4">{HOME_STEPS.map((step) => <FeatureCard key={step.title} {...step} />)}</div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Why ChopBox wins" title="Structure beats noise" body="The advantage is not another delivery storefront. It is a system that aligns food money, kitchen demand, and campus movement." />
          <div className="cbx-grid cbx-grid--2 cbx-advantage-grid">
            {HOME_ADVANTAGES.map((item, index) => (
              <article key={item.title} className={`cbx-advantage-card ${index === 0 ? "cbx-advantage-card--light" : "cbx-advantage-card--dark"}`}>
                <p className="cbx-feature-card__eyebrow">Core advantage</p>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Story" title="Every role gains real advantage" body="ChopBox is strongest when each side of the food system becomes easier to trust." />
          <div className="cbx-story-mosaic">
            <article className="cbx-story-mosaic__lead">
              <MediaPlaceholder
                label="Lead case-study visual"
                note="Real campus operations become calmer when every handoff starts funded."
                tall
                variant="scene"
                chips={["Students", "Vendors", "Riders"]}
                visual={<img src={sceneOne} alt="" />}
              />
              <div className="cbx-story-mosaic__lead-copy">
                <h3>The campus food loop becomes dependable</h3>
                <p>Students keep meal money visible, vendors cook against real demand, and riders work from a clearer campus operating rhythm.</p>
                <div className="cbx-actions cbx-actions--compact">
                  <ActionButton tone="primary" onClick={handleStart}>Start</ActionButton>
                  <ActionButton tone="ghost" onClick={handleVendorApply}>Apply</ActionButton>
                </div>
              </div>
            </article>
            <div className="cbx-story-mosaic__stack">
              {HOME_ROLE_STORIES.map((item) => (
                <FeatureCard key={item.title} eyebrow={item.eyebrow} title={item.title} body={item.body} action={item.action} onAction={() => navigate(item.path)} />
              ))}
            </div>
          </div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Longevity" title="A system built to last" body="Prepaid food access makes the full campus chain more accountable before the order even starts moving." />
          <div className="cbx-longevity-panel">
            <div className="cbx-longevity-panel__copy">
              <h3>Prepaid orders eliminate avoidable risk for everyone</h3>
              <p>The biggest shift is simple: money is committed before vendors prep and before riders move. That single rule improves the whole campus system.</p>
              <ul>
                <li><ShieldCheck size={16} strokeWidth={2} /><span>Food-only credits stay intact</span></li>
                <li><ShieldCheck size={16} strokeWidth={2} /><span>Vendor orders stay reliable</span></li>
                <li><ShieldCheck size={16} strokeWidth={2} /><span>Delivery flow becomes cleaner</span></li>
              </ul>
            </div>
            <MediaPlaceholder
              label="Campus team image"
              note="Operational trust grows when the system feels useful to every role."
              circle
              variant="portrait"
              visual={<img src={sceneTwo} alt="" />}
            />
          </div>
        </section>

        <section className="cbx-cta-banner">
          <div className="cbx-cta-banner__content">
            <div>
              <p className="cbx-page-eyebrow cbx-page-eyebrow--light">Join your campus food system</p>
              <h2>Bring reliable meal access to campus</h2>
              <p>Students eat more consistently when the budget, kitchen, and delivery flow are finally aligned.</p>
            </div>
            <div className="cbx-actions">
              <ActionButton tone="light" onClick={handleStart}>Start</ActionButton>
              <ActionButton tone="outline" onClick={handleVendorApply}>Apply</ActionButton>
            </div>
          </div>
        </section>
      </>
    );
  }

  function renderWhyPage() {
    return (
      <>
        <section className="cbx-page-section cbx-page-section--intro">
          <div className="cbx-intro-block">
            <p className="cbx-page-eyebrow">{hero.eyebrow}</p>
            <h1>{hero.title}</h1>
            <p>{hero.description}</p>
            <div className="cbx-actions cbx-actions--centered">
              <ActionButton tone="primary" onClick={handleStart}>{isAuthenticated ? "Open app" : "Start"}</ActionButton>
              <ActionButton tone="ghost" onClick={() => navigate(PUBLIC_PATHS.how)}>Learn more</ActionButton>
            </div>
          </div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Framework" title="Why we started this" body="ChopBox exists because campus food systems fall apart when students, kitchens, and riders are all carrying avoidable risk." />
          <div className="cbx-story-header">
            <p>When food money is loose, people feel it differently. Students skip meals, vendors second-guess demand, and riders waste time on the wrong trips.</p>
            <div className="cbx-logo-row">{WHY_LOGOS.map((logo, index) => <span key={`${logo}-${index}`} className="cbx-logo-chip">{logo}</span>)}</div>
          </div>
          <MediaPlaceholder
            label="Why ChopBox hero media"
            note="A credible system should feel rooted in real campus behavior, not just an abstract platform pitch."
            tall
            variant="scene"
            chips={["Food access", "Local circulation", "Campus trust"]}
            visual={<img src={sceneThree} alt="" />}
          />
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="People" title="Meet the team" body="Built by people who believe campus food systems should work better for everyone." align="left" />
          <div className="cbx-grid cbx-grid--4">
            {TEAM_MEMBERS.map((member) => (
              <article key={member.name} className="cbx-team-card">
                <div className="cbx-team-card__avatar" aria-hidden="true">{member.name.slice(0, 1)}</div>
                <h3>{member.name}</h3>
                <p className="cbx-team-card__role">{member.role}</p>
                <p>{member.bio}</p>
                <div className="cbx-team-card__meta"><span>8 yrs</span><span>Ops + product</span></div>
              </article>
            ))}
          </div>
        </section>

        <section className="cbx-page-section cbx-page-section--tight">
          <div className="cbx-join-copy"><div><p className="cbx-page-eyebrow">Join us</p><h2>We are just getting started.</h2></div><button type="button" className="cbx-inline-link" onClick={handleVendorApply}>Work with us<ChevronRight size={16} strokeWidth={2} /></button></div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Proof" title="Real stories" body="What campus partners keep saying about the ChopBox model." align="left" />
          <div className="cbx-grid cbx-grid--3">
            {WHY_STORIES.map((story) => <TestimonialCard key={`${story.name}-${story.brand}`} {...story} />)}
          </div>
        </section>

        <section className="cbx-cta-banner cbx-cta-banner--split">
          <div className="cbx-cta-banner__content cbx-cta-banner__content--split">
            <div>
              <p className="cbx-page-eyebrow cbx-page-eyebrow--light">Growth</p>
              <h2>Help us reach more students</h2>
              <p>Join the campuses building a more reliable meal system for students, kitchens, and riders.</p>
              <div className="cbx-actions">
                <ActionButton tone="light" onClick={handleStart}>Start</ActionButton>
                <ActionButton tone="outline" onClick={() => navigate(PUBLIC_PATHS.vendor)}>Learn</ActionButton>
              </div>
            </div>
            <MediaPlaceholder
              label="Growth visual"
              note="Designed for campuses where food access should feel dependable."
              variant="poster"
              visual={<img src={sceneOne} alt="" />}
            />
          </div>
        </section>
      </>
    );
  }
  function renderHowPage() {
    return (
      <>
        <section className="cbx-page-section cbx-page-section--intro">
          <div className="cbx-intro-block">
            <p className="cbx-page-eyebrow">{hero.eyebrow}</p>
            <h1>{hero.title}</h1>
            <p>{hero.description}</p>
          </div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Credits" title="Load your meal wallet" body="Everything starts with a protected food-only balance." />
          <div className="cbx-grid cbx-grid--3">
            {HOW_WALLET_STEPS.map((item) => (
              <article key={item.title} className="cbx-process-card">
                <MediaPlaceholder
                  label={item.title}
                  note="Clear, product-led steps that make the meal flow feel secure."
                  tall
                  variant="workflow"
                  chips={["Protected", "Tracked", "Funded"]}
                  visual={
                    item.title === HOW_WALLET_STEPS[0].title
                      ? <StepIllustrationOne className="cbx-illustration cbx-illustration--step" />
                      : item.title === HOW_WALLET_STEPS[1].title
                        ? <StepIllustrationTwo className="cbx-illustration cbx-illustration--step" />
                        : <StepIllustrationThree className="cbx-illustration cbx-illustration--step" />
                  }
                />
                <div className="cbx-process-card__content"><h3>{item.title}</h3><p>{item.body}</p></div>
              </article>
            ))}
          </div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Guarantees" title="Students always have food when they need it" body="Meal credits make campus food easier to trust from start to delivery." />
          <div className="cbx-grid cbx-grid--3">{HOW_OUTCOMES.map((item) => <FeatureCard key={item.title} eyebrow="Outcome" title={item.title} body={item.body} />)}</div>
          <div className="cbx-pager-dots" aria-hidden="true"><span className="is-active" /><span /><span /></div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Questions" title="Questions" body="Find answers about funding, spending, vendors, and how ChopBox keeps meals reliable." />
          <FaqList items={HOW_FAQS} />
        </section>

        <section className="cbx-page-section cbx-page-section--tight">
          <div className="cbx-help-card"><span className="cbx-help-card__icon"><CircleHelp size={18} strokeWidth={2} /></span><div><p className="cbx-page-eyebrow">Need more help?</p><h2>Reach out or head to start.</h2><p>ChopBox works best when the whole food journey stays understandable.</p></div><ActionButton tone="primary" onClick={handleStart}>Start</ActionButton></div>
        </section>
      </>
    );
  }

  function renderStudentPage() {
    return (
      <>
        <section className="cbx-page-section cbx-page-section--intro">
          <div className="cbx-intro-block"><p className="cbx-page-eyebrow">{hero.eyebrow}</p><h1>{hero.title}</h1><p>{hero.description}</p></div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="What makes ChopBox different" title="What makes ChopBox different for students" body="Your food budget works better when meals are protected, vendors are trusted, and delivery fits campus life." />
          <div className="cbx-grid cbx-grid--3">{STUDENT_DIFFERENCE.map((item) => <article key={item.title} className="cbx-problem-card"><MediaPlaceholder label={item.title} compact variant="signal" /><div className="cbx-problem-card__body"><h3>{item.title}</h3><p>{item.body}</p></div></article>)}</div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Benefits" title="Real benefits for student life" body="Meal access becomes easier to manage when credits stay visible and reliable." />
          <div className="cbx-grid cbx-grid--3">{STUDENT_BENEFITS.map((item) => <article key={item.title} className="cbx-benefit-card"><MediaPlaceholder label={item.title} compact variant="wallet" /><h3>{item.title}</h3><p>{item.body}</p></article>)}</div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Reliable flow" title="Four steps to reliable meals on campus" body="A simple routine backed by a much stronger system." align="left" />
          <div className="cbx-grid cbx-grid--4">{STUDENT_STEPS.map((step) => <FeatureCard key={step.title} {...step} />)}</div>
        </section>

        <section className="cbx-page-section"><SectionHeader eyebrow="Questions" title="Questions" body="What students usually ask about meal credits, ordering, and support." /><FaqList items={STUDENT_FAQS} /></section>
        <section className="cbx-page-section cbx-page-section--tight"><div className="cbx-help-card"><span className="cbx-help-card__icon"><CircleHelp size={18} strokeWidth={2} /></span><div><p className="cbx-page-eyebrow">Need more help?</p><h2>Everything starts with visible meal money.</h2><p>When students can trust what is left for food, daily eating becomes much easier to plan.</p></div></div></section>
        <section className="cbx-cta-banner"><div className="cbx-cta-banner__content"><div><p className="cbx-page-eyebrow cbx-page-eyebrow--light">Students</p><h2>Start eating better today</h2><p>Put your food budget where it can actually support your week.</p></div><div className="cbx-actions"><ActionButton tone="light" onClick={handleStart}>{isAuthenticated ? "Open app" : "Start"}</ActionButton></div></div></section>
      </>
    );
  }

  function renderVendorPage() {
    return (
      <>
        <section className="cbx-page-section cbx-page-section--intro">
          <div className="cbx-intro-block"><p className="cbx-page-eyebrow">{hero.eyebrow}</p><h1>{hero.title}</h1><p>{hero.description}</p><div className="cbx-actions cbx-actions--centered"><ActionButton tone="primary" onClick={handleVendorApply}>{hero.primaryLabel}</ActionButton><ActionButton tone="ghost" onClick={() => navigate(PUBLIC_PATHS.why)}>{hero.secondaryLabel}</ActionButton></div></div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Why" title="Built for vendor success" body="Everything your kitchen needs to reach hungry students on campus." />
          <div className="cbx-vendor-mosaic">
            <FeatureCard eyebrow={VENDOR_SUCCESS[0].eyebrow} title={VENDOR_SUCCESS[0].title} body={VENDOR_SUCCESS[0].body} action="Apply" onAction={handleVendorApply} />
            <MediaPlaceholder
              label="Vendor kitchen visual"
              note="Operational confidence comes from real demand and predictable payment."
              tall
              variant="scene"
              chips={["Trusted demand", "Clear prep", "Reliable payout"]}
              visual={<img src={sceneTwo} alt="" />}
            />
            <FeatureCard eyebrow={VENDOR_SUCCESS[1].eyebrow} title={VENDOR_SUCCESS[1].title} body={VENDOR_SUCCESS[1].body} action="Explore" onAction={() => navigate(PUBLIC_PATHS.why)} tone="data" />
            <FeatureCard eyebrow={VENDOR_SUCCESS[2].eyebrow} title={VENDOR_SUCCESS[2].title} body={VENDOR_SUCCESS[2].body} action="Learn" onAction={() => navigate(PUBLIC_PATHS.how)} tone="data" />
          </div>
        </section>

        <section className="cbx-page-section"><SectionHeader eyebrow="Stories" title="Real stories" body="Vendor earning more, students eating better." align="left" /><div className="cbx-grid cbx-grid--3">{VENDOR_STORIES.map((story) => <TestimonialCard key={`${story.name}-${story.brand}`} {...story} />)}</div></section>
        <section className="cbx-cta-banner cbx-cta-banner--split"><div className="cbx-cta-banner__content cbx-cta-banner__content--split"><div><p className="cbx-page-eyebrow cbx-page-eyebrow--light">Growth</p><h2>Ready to grow your business</h2><p>Join hundreds of vendors building their customer base with ChopBox today.</p><div className="cbx-actions"><ActionButton tone="light" onClick={handleVendorApply}>Apply</ActionButton><ActionButton tone="outline" onClick={() => navigate(PUBLIC_PATHS.why)}>Learn</ActionButton></div></div><MediaPlaceholder label="Vendor growth media" note="A polished campus partner story should feel concrete, not generic." variant="poster" visual={<img src={sceneThree} alt="" />} /></div></section>
      </>
    );
  }

  function renderRiderPage() {
    return (
      <>
        <section className="cbx-page-section cbx-page-section--intro">
          <div className="cbx-intro-block"><p className="cbx-page-eyebrow">{hero.eyebrow}</p><h1>{hero.title}</h1><p>{hero.description}</p><div className="cbx-actions cbx-actions--centered"><ActionButton tone="primary" onClick={handleStart}>{isAuthenticated ? "Open app" : hero.primaryLabel}</ActionButton><ActionButton tone="ghost" onClick={() => navigate(PUBLIC_PATHS.how)}>{hero.secondaryLabel}</ActionButton></div></div>
        </section>

        <section className="cbx-page-section">
          <SectionHeader eyebrow="Opportunity" title="Work that pays and makes sense" body="ChopBox connects you to steady campus demand without random detours, so every route works harder." />
          <div className="cbx-rider-layout"><MediaPlaceholder label="Rider route visual" note="Campus delivery should feel purposeful, not random." tall variant="route" chips={["Campus lanes", "Batching", "Better runs"]} visual={<img src={sceneOne} alt="" />} /><div className="cbx-rider-layout__stack">{RIDER_FEATURES.map((item) => <article key={item.title} className="cbx-rider-detail"><h3>{item.title}</h3><p>{item.body}</p></article>)}</div></div>
        </section>

        <section className="cbx-page-section"><SectionHeader eyebrow="Real riders" title="Real riders" body="What they are saying now." /><div className="cbx-grid cbx-grid--3">{RIDER_STORIES.map((story) => <TestimonialCard key={`${story.name}-${story.brand}`} {...story} />)}</div></section>
        <section className="cbx-cta-banner"><div className="cbx-cta-banner__content"><div><p className="cbx-page-eyebrow cbx-page-eyebrow--light">Network</p><h2>Join the ChopBox network</h2><p>Ready to make real, repeatable runs across campus.</p></div><div className="cbx-actions"><ActionButton tone="light" onClick={handleStart}>{isAuthenticated ? "Open app" : "Apply"}</ActionButton><ActionButton tone="outline" onClick={handleRiderAction}>Learn more</ActionButton></div></div></section>
      </>
    );
  }

  function renderContent() {
    if (variant === "why-chopbox") return renderWhyPage();
    if (variant === "how-it-works") return renderHowPage();
    if (variant === "student") return renderStudentPage();
    if (variant === "vendor") return renderVendorPage();
    if (variant === "rider") return renderRiderPage();
    return renderHomePage();
  }

  return (
    <main className={`cbx-public cbx-public--${variant}`}>
      <MarketingNav currentPage={variant} isAuthenticated={isAuthenticated} onStart={handleStart} onNavigate={navigate} onOpenVendorApply={handleVendorApply} />
      <div className="cbx-public__page-shell">{renderContent()}</div>
      <MarketingFooter onNavigate={navigate} onStart={handleStart} />
    </main>
  );
}

