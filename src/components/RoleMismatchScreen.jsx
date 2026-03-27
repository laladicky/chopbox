import { ArrowRight, LogOut, ShieldAlert } from "lucide-react";

export default function RoleMismatchScreen({
  expectedRoleLabel,
  expectedRoleUrl,
  onSignOut,
}) {
  return (
    <main className="auth-shell">
      <section className="auth-card mismatch-card">
        <div className="brand-lockup auth-brand">
          <div className="brand-mark">
            <ShieldAlert size={18} strokeWidth={2} />
          </div>
          <div>
            <p className="eyebrow">Account</p>
            <h1>Wrong app for this account</h1>
          </div>
        </div>

        <p className="muted">You're signed in, but this app isn't for your account.</p>
        <p className="muted">Your account is set up for the {expectedRoleLabel.toLowerCase()} app.</p>

        <div className="gateway-guidance-card">
          <div className="gateway-guidance-heading">
            <ShieldAlert size={16} strokeWidth={1.9} />
            <strong>Next step</strong>
          </div>
          <p>Open the right app to keep going.</p>
        </div>

        <div className="actions">
          {expectedRoleUrl ? (
            <button type="button" onClick={() => window.location.assign(expectedRoleUrl)}>
              <ArrowRight size={16} strokeWidth={1.9} />
              Go to {expectedRoleLabel} App
            </button>
          ) : null}
          <button type="button" className="secondary" onClick={onSignOut}>
            <LogOut size={16} strokeWidth={1.9} />
            Sign out
          </button>
        </div>
      </section>
    </main>
  );
}
