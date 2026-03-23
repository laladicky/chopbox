export default function TermsAcceptanceGate({
  checked,
  pending,
  onCheckedChange,
  onAccept,
  onOpenTerms,
}) {
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <p className="eyebrow">Terms update</p>
        <h1>Accept the current ChopBox terms</h1>
        <p className="muted">
          Before you continue using ChopBox, review the platform terms, including how the closed-loop wallet works
          and how order issues are handled.
        </p>

        <div className="stack">
          <button type="button" className="secondary" onClick={onOpenTerms}>
            Read Terms & Conditions
          </button>

          <label className="terms-checkbox">
            <input
              type="checkbox"
              checked={checked}
              onChange={(event) => onCheckedChange(event.target.checked)}
            />
            <span>I have read and accept the current ChopBox Terms & Conditions.</span>
          </label>

          <button type="button" onClick={onAccept} disabled={pending || !checked}>
            {pending ? "Saving..." : "Accept and continue"}
          </button>
        </div>
      </section>
    </main>
  );
}
