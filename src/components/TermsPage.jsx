import { ArrowLeft } from "lucide-react";
import { CURRENT_TERMS_VERSION, TERMS_SECTIONS } from "../lib/terms.js";

export default function TermsPage({
  isAuthenticated,
  canAccept,
  accepted,
  pending,
  acceptanceChecked,
  onAcceptanceCheckedChange,
  onAccept,
  onBack,
}) {
  return (
    <main className="auth-shell terms-shell">
      <section className="auth-card terms-card">
        <div className="section-title-row">
          <div>
            <p className="eyebrow">ChopBox</p>
            <h1>Terms & Conditions</h1>
            <p className="muted">Version {CURRENT_TERMS_VERSION}</p>
          </div>
          <button type="button" className="secondary compact-button back-button" onClick={onBack}>
            <ArrowLeft size={15} strokeWidth={1.9} />
            Back
          </button>
        </div>

        <div className="terms-sections">
          {TERMS_SECTIONS.map((section) => (
            <section className="terms-section" key={section.id}>
              <h2>{section.title}</h2>
              <div className="stack">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>

        {isAuthenticated && canAccept ? (
          <div className="terms-acceptance-card">
            <label className="terms-checkbox">
              <input
                type="checkbox"
                checked={acceptanceChecked}
                onChange={(event) => onAcceptanceCheckedChange(event.target.checked)}
              />
              <span>I have read and accept the current ChopBox Terms & Conditions.</span>
            </label>
            <button type="button" onClick={onAccept} disabled={pending || !acceptanceChecked}>
              {pending ? "Saving..." : "Accept terms"}
            </button>
          </div>
        ) : null}

        {isAuthenticated && accepted ? <p className="message success">You have already accepted the current terms.</p> : null}
      </section>
    </main>
  );
}
