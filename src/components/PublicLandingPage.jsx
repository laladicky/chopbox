import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Compass,
  GraduationCap,
  Lock,
  ShieldCheck,
  Store,
  Wallet,
  Flame,
  UtensilsCrossed,
  Sparkles,
} from "lucide-react";

import heroImg from "../assets/images/cbx-hero.png";
import walletImg from "../assets/images/cbx-wallet.png";
import deliveryImg from "../assets/images/cbx-delivery.png";

const ROLE_CARDS = [
  {
    id: "student",
    title: "Students",
    summary: "Convert allowance to protected Meal Credits and order from trusted campus kitchens.",
    cta: "Open student portal",
    path: "/start?role=student",
    icon: GraduationCap,
    tone: "is-student",
  },
  {
    id: "vendor",
    title: "Vendors",
    summary: "Receive pre-funded meal orders, manage prep flow, and settle with confidence.",
    cta: "Apply as vendor",
    path: "/vendors/apply",
    icon: Store,
    tone: "is-vendor",
  },
  {
    id: "rider",
    title: "Riders",
    summary: "Claim structured delivery jobs, complete handoffs, and track verified earnings.",
    cta: "Join rider fleet",
    path: "/start?role=rider",
    icon: Bike,
    tone: "is-rider",
  },
];

const PROOF_STRIP = [
  "Food-only protected credits",
  "Trusted campus kitchens",
  "Structured delivery handoffs",
  "No ghost orders",
];

const FEATURE_CARDS = [
  {
    title: "Locked Meal Wallet",
    body: "Meal Credits can only be spent on approved food orders inside ChopBox.",
    icon: Lock,
  },
  {
    title: "Smart Campus Routing",
    body: "Orders move through kitchen and rider workflows with clear status transitions.",
    icon: Compass,
  },
  {
    title: "Safety + Trust Layer",
    body: "Every flow is designed with auditable actions and transparent support checkpoints.",
    icon: ShieldCheck,
  },
];

const PublicLandingPage = ({ isAuthenticated = false, onPrimaryAction, onNavigate }) => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    const handler = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handlePrimaryClick = async () => {
    if (deferredPrompt && isAuthenticated) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      return;
    }

    if (typeof onPrimaryAction === "function") {
      onPrimaryAction();
    }
  };

  const navigateTo = (path) => {
    if (typeof onNavigate === "function") {
      onNavigate(path);
      return;
    }

    window.location.assign(path);
  };

  return (
    <div className="cbx-landing">
      <div className="cbx-landing__ambient cbx-landing__ambient--left" aria-hidden="true" />
      <div className="cbx-landing__ambient cbx-landing__ambient--right" aria-hidden="true" />

      <main className="cbx-landing__main">
        <section className="cbx-landing-hero cbx-container cbx-container-xl">
          <div className="cbx-landing-hero__grid">
            <motion.div
              className="cbx-landing-hero__copy"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
            >
              <span className="cbx-landing-pill">
                <span className="dot" />
                Live across UCC food corridors
              </span>

              <h1>
                Campus meals,
                <br />
                <span>budget protected.</span>
              </h1>

              <p>
                ChopBox turns your meal budget into locked credits for food only.
                Less leakage, cleaner ordering, better daily meal control.
              </p>

              <div className="cbx-landing-hero__actions">
                <button type="button" className="cbx-btn cbx-btn-primary cbx-btn-lg" onClick={handlePrimaryClick}>
                  {isAuthenticated ? "Open dashboard" : "Start with ChopBox"}
                  <ArrowRight size={16} strokeWidth={2} />
                </button>
                <button
                  type="button"
                  className="cbx-btn cbx-btn-secondary cbx-btn-lg"
                  onClick={() => navigateTo("/how-it-works")}
                >
                  See how it works
                </button>
              </div>

              <div className="cbx-landing-metrics">
                <div className="cbx-landing-metric">
                  <Wallet size={16} strokeWidth={1.9} />
                  <div>
                    <strong>1 MC = 1 GHS</strong>
                    <span>Stable, transparent conversion</span>
                  </div>
                </div>
                <div className="cbx-landing-metric">
                  <ShieldCheck size={16} strokeWidth={1.9} />
                  <div>
                    <strong>Backend-verified flow</strong>
                    <span>Order and settlement integrity preserved</span>
                  </div>
                </div>
              </div>
            </motion.div>

            <motion.div
              className="cbx-landing-hero__visual"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.08 }}
            >
              <div className="cbx-landing-image-wrapper" style={{ position: 'relative', width: '100%', maxWidth: '420px', margin: '0 auto' }}>
                <img 
                  src={heroImg} 
                  alt="Students eating on campus" 
                  style={{
                    width: '100%',
                    borderRadius: '2.5rem',
                    boxShadow: '0 24px 60px rgba(255, 118, 0, 0.15)',
                    border: '8px solid white',
                    transform: 'rotate(-2deg)',
                    transition: 'transform 0.4s ease'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.transform = 'rotate(0deg) scale(1.02)'}
                  onMouseOut={(e) => e.currentTarget.style.transform = 'rotate(-2deg) scale(1)'}
                />
              </div>
            </motion.div>
          </div>
        </section>

        <section className="cbx-landing-proof">
          <div className="cbx-container cbx-container-xl cbx-landing-proof__row">
            {PROOF_STRIP.map((item) => (
              <span key={item}>
                <CheckCircle2 size={16} strokeWidth={1.9} />
                {item}
              </span>
            ))}
          </div>
        </section>

        <section className="cbx-landing-features cbx-container cbx-container-xl">
          <div className="cbx-landing-heading">
            <h2>Built as campus food infrastructure</h2>
            <p>Not another generic wallet app. ChopBox is tuned for student food reality and campus operations.</p>
          </div>

          <div className="cbx-landing-feature-grid">
            {FEATURE_CARDS.map(({ title, body, icon: Icon }, index) => (
              <motion.article
                className="cbx-landing-feature-card"
                key={title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.5, delay: index * 0.08 }}
              >
                {index === 0 && (
                  <img src={walletImg} alt="" style={{ width: '100%', height: '180px', objectFit: 'cover', borderRadius: '1.25rem', marginBottom: '1.5rem', border: '2px solid rgba(255,123,0,0.1)' }} />
                )}
                {index === 1 && (
                  <img src={deliveryImg} alt="" style={{ width: '100%', height: '180px', objectFit: 'cover', borderRadius: '1.25rem', marginBottom: '1.5rem', border: '2px solid rgba(255,123,0,0.1)' }} />
                )}
                <div className="cbx-landing-feature-card__meta">
                  <div className="icon-wrap" aria-hidden="true">
                    <Icon size={18} strokeWidth={2} />
                  </div>
                  <span className="cbx-landing-feature-chip">
                    {index === 0 && <UtensilsCrossed size={14} strokeWidth={2} />}
                    {index === 1 && <Flame size={14} strokeWidth={2} />}
                    {index === 2 && <Sparkles size={14} strokeWidth={2} />}
                    {index === 0 && "Food wallet"}
                    {index === 1 && "Kitchen flow"}
                    {index === 2 && "Trust layer"}
                  </span>
                </div>
                <h3>{title}</h3>
                <p>{body}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="cbx-landing-roles cbx-container cbx-container-xl">
          <div className="cbx-landing-heading">
            <h2>Choose your portal</h2>
            <p>Each role gets a focused workspace with shared design language and clear action rhythm.</p>
          </div>

          <div className="cbx-landing-role-grid">
            {ROLE_CARDS.map(({ id, title, summary, cta, path, icon: Icon, tone }) => (
              <article className={`cbx-landing-role-card ${tone}`} key={id}>
                <div className="cbx-landing-role-card__icon">
                  <Icon size={20} strokeWidth={2} />
                </div>
                <h3>{title}</h3>
                <p>{summary}</p>
                <button type="button" onClick={() => navigateTo(path)}>
                  {cta}
                  <ArrowRight size={14} strokeWidth={2} />
                </button>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="cbx-landing-footer">
        <div className="cbx-container cbx-container-md">
          <ShieldCheck size={34} strokeWidth={1.8} />
          <h2>Secure your food budget for the semester</h2>
          <p>Open your ChopBox portal and keep every cedi aligned with actual meals.</p>
          <button type="button" className="cbx-btn cbx-btn-secondary cbx-btn-lg" onClick={handlePrimaryClick}>
            {isAuthenticated ? "Enter dashboard" : "Get started"}
          </button>
        </div>
      </footer>
    </div>
  );
};

export default PublicLandingPage;
