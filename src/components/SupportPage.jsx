import { ArrowLeft, BellRing, LifeBuoy, ReceiptText, ShieldQuestion, Store, WalletMinimal } from "lucide-react";

function FaqList({ items }) {
  return (
    <div className="support-faq-list">
      {items.map((item) => (
        <article className="support-faq-item" key={item.question}>
          <strong>{item.question}</strong>
          <p className="muted">{item.answer}</p>
        </article>
      ))}
    </div>
  );
}

export default function SupportPage({ onBack, onOpenTerms }) {
  return (
    <section className="support-page">
      <div className="support-page-header">
        <button type="button" className="ghost support-page-back" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={1.9} />
          Back
        </button>
        <div>
          <p className="eyebrow">Support</p>
          <h2>Help & quick answers</h2>
          <p className="muted">Short, practical guidance for the questions people usually have while using ChopBox.</p>
        </div>
      </div>

      <div className="support-page-grid">
        <article className="card support-section support-hero-card">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">How ChopBox works</p>
              <h3>From order to delivery</h3>
            </div>
            <Store size={18} strokeWidth={1.9} />
          </div>
          <div className="support-steps">
            <div className="support-step">
              <span className="support-step-number">1</span>
              <div>
                <strong>Choose items and place an order</strong>
                <p className="muted">Your checkout total is reserved in your ChopBox wallet once the order is placed.</p>
              </div>
            </div>
            <div className="support-step">
              <span className="support-step-number">2</span>
              <div>
                <strong>The vendor accepts and prepares it</strong>
                <p className="muted">You will see the order move from waiting to accepted, preparing, and ready for pickup.</p>
              </div>
            </div>
            <div className="support-step">
              <span className="support-step-number">3</span>
              <div>
                <strong>A rider handles delivery when needed</strong>
                <p className="muted">Delivery updates continue in-app until the order is handed over and confirmed.</p>
              </div>
            </div>
          </div>
        </article>

        <article className="card support-section">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">Wallet & reservations</p>
              <h3>Why balances move the way they do</h3>
            </div>
            <WalletMinimal size={18} strokeWidth={1.9} />
          </div>
          <FaqList
            items={[
              {
                question: "Why is my wallet balance reserved?",
                answer: "ChopBox temporarily reserves the amount for active orders so the vendor and delivery flow can proceed without payment uncertainty.",
              },
              {
                question: "Why can't I withdraw wallet money as cash?",
                answer: "ChopBox wallet balances are meal-use credits inside the platform, not general cash withdrawal balances.",
              },
              {
                question: "What happens if my order is cancelled?",
                answer: "If an order is cancelled or reversed, the reserved value is typically released back to your ChopBox wallet.",
              },
            ]}
          />
        </article>

        <article className="card support-section">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">Orders & delivery</p>
              <h3>Status and availability</h3>
            </div>
            <ReceiptText size={18} strokeWidth={1.9} />
          </div>
          <FaqList
            items={[
              {
                question: "What does 'waiting for vendor' mean?",
                answer: "It means your order is placed and the vendor has not accepted it yet.",
              },
              {
                question: "Why is a vendor unavailable or at capacity?",
                answer: "A vendor may be paused, not approved for ordering yet, or already handling the maximum number of active orders allowed right now.",
              },
              {
                question: "What happens after pickup?",
                answer: "Once a rider picks up the order, the delivery flow continues until handoff is confirmed in-app.",
              },
            ]}
          />
        </article>

        <article className="card support-section">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">Issues & disputes</p>
              <h3>When something goes wrong</h3>
            </div>
            <BellRing size={18} strokeWidth={1.9} />
          </div>
          <FaqList
            items={[
              {
                question: "How do I report a wrong or missing order?",
                answer: "Open the affected order and use the existing Report issue action so ChopBox admin can review the specific case.",
              },
              {
                question: "What happens after I report an issue?",
                answer: "The issue stays tied to that order for review, follow-up, and any approved correction or refund decision.",
              },
              {
                question: "How are approved refunds usually handled?",
                answer: "Approved reversals or corrections are typically returned as ChopBox wallet credits, in line with platform policy.",
              },
            ]}
          />
        </article>

        <article className="card support-section">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">Account & settings</p>
              <h3>Managing your account</h3>
            </div>
            <ShieldQuestion size={18} strokeWidth={1.9} />
          </div>
          <FaqList
            items={[
              {
                question: "Where do I update my profile or username?",
                answer: "Open Settings, then use Edit profile to update your photo or username.",
              },
              {
                question: "Where do I change my password?",
                answer: "Use the Change password section inside Settings.",
              },
              {
                question: "Can I control notifications?",
                answer: "Yes. Settings includes saved notification preferences for order updates, promos, and support updates.",
              },
            ]}
          />
        </article>

        <article className="card support-section support-contact-card">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">Need more help?</p>
              <h3>General support path</h3>
            </div>
            <LifeBuoy size={18} strokeWidth={1.9} />
          </div>

          <div className="support-contact-stack">
            <div className="settings-help-note">
              <strong>For a live order problem</strong>
              <p className="muted">Open that order and use Report issue so the support trail stays connected to the exact order.</p>
            </div>

            <div className="settings-help-note">
              <strong>For general questions</strong>
              <p className="muted">
                Use this help page first, then contact the official ChopBox support or operations channel shared by your campus or rollout team.
              </p>
            </div>

            <div className="settings-help-note wallet">
              <strong>Need policy details?</strong>
              <p className="muted">Terms & Conditions remains the source of truth for platform rules, wallet use, and account responsibilities.</p>
            </div>

            <button type="button" className="secondary" onClick={onOpenTerms}>
              <ReceiptText size={16} strokeWidth={1.9} />
              Open Terms & Conditions
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
