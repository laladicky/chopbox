import { useEffect, useState } from "react";
import brandIcon from "../assets/branding/chopbox-icon-64.png";
import { getMyProfile, getSession } from "../lib/api.js";

export default function AuthCallback({ onResolved }) {
  const [error, setError] = useState("");
  const [timedOutWithoutSession, setTimedOutWithoutSession] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function resolveCallback() {
      try {
        let sawSession = false;

        for (let attempt = 0; attempt < 10; attempt += 1) {
          const session = await getSession();

          if (session) {
            sawSession = true;
            try {
              await getMyProfile();
              if (cancelled) return;
              window.history.replaceState({}, "", "/");
              onResolved?.();
              return;
            } catch {
              // Profile may still be finalizing; continue retries below.
            }
          }

          await new Promise((resolve) => setTimeout(resolve, 400));
        }

        if (!sawSession) {
          setTimedOutWithoutSession(true);
          throw new Error("We could not finish email verification.");
        }

        throw new Error("Your account is still being prepared. Try signing in again.");
      } catch (nextError) {
        if (!cancelled) {
          setError(nextError instanceof Error ? nextError.message : "Verification failed");
        }
      }
    }

    resolveCallback();

    return () => {
      cancelled = true;
    };
  }, [onResolved]);

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="auth-brand auth-logo-block">
          <div className="auth-brand-mark">
            <img src={brandIcon} alt="" className="auth-brand-icon-image" />
            <span className="auth-brand-name">ChopBox</span>
          </div>
          <div className="auth-brand-copy">
            <h1>Finishing sign in</h1>
          </div>
        </div>

        <p className="muted">
          {error
            ? timedOutWithoutSession
              ? "The verification link may need to be opened in the same browser or device used for signup."
              : "Verifying your email and preparing your account."
            : "Verifying your email and preparing your account."}
        </p>
        {error ? <p className="message error">{error}</p> : null}
        {error ? (
          <div className="actions">
            <button
              type="button"
              onClick={() => {
                window.history.replaceState({}, "", "/");
                onResolved?.();
              }}
            >
              Return to sign in
            </button>
          </div>
        ) : null}
      </section>
    </main>
  );
}
