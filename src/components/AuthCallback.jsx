import { useEffect, useState } from "react";
import { Store } from "lucide-react";
import { getMyProfile, getSession } from "../lib/api.js";

export default function AuthCallback({ onResolved }) {
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function resolveCallback() {
      try {
        for (let attempt = 0; attempt < 10; attempt += 1) {
          const session = await getSession();

          if (session) {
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

        throw new Error("We could not finish email verification. Try signing in again.");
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
        <div className="brand-lockup auth-brand">
          <div className="brand-mark">
            <Store size={18} strokeWidth={2} />
          </div>
          <div>
            <p className="eyebrow">ChopBox</p>
            <h1>Finishing sign in</h1>
          </div>
        </div>

        <p className="muted">Verifying your email and preparing your account.</p>
        {error ? <p className="message error">{error}</p> : null}
      </section>
    </main>
  );
}
