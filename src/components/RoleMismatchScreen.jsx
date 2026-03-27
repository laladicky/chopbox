import { ArrowRight, LogOut, ShieldAlert } from "lucide-react";

export default function RoleMismatchScreen({
  currentAppLabel,
  currentAppUrl,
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
            <p className="eyebrow">Role mismatch</p>
            <h1>This is the wrong ChopBox app for your account</h1>
          </div>
        </div>

        <p className="muted">
          You are signed in, but this build is locked to the {currentAppLabel.toLowerCase()} role. Backend authorization
          still controls access, so this app will not open the wrong role surface.
        </p>

        <div className="gateway-guidance-card">
          <div className="gateway-guidance-heading">
            <ShieldAlert size={16} strokeWidth={1.9} />
            <strong>Expected role</strong>
          </div>
          <p>Use the {expectedRoleLabel.toLowerCase()} app to continue with this account.</p>
        </div>

        {currentAppUrl ? <p className="message info">Current app: {currentAppUrl}</p> : null}

        <div className="actions">
          {expectedRoleUrl ? (
            <button type="button" onClick={() => window.location.assign(expectedRoleUrl)}>
              <ArrowRight size={16} strokeWidth={1.9} />
              Open {expectedRoleLabel.toLowerCase()} app
            </button>
          ) : null}
          <button type="button" className="secondary" onClick={onSignOut}>
            <LogOut size={16} strokeWidth={1.9} />
            Sign out here
          </button>
        </div>
      </section>
    </main>
  );
}
