import { useEffect, useState } from "react";
import { ArrowLeft, Eye, EyeOff, LockKeyhole } from "lucide-react";
import brandIcon from "../assets/branding/chopbox-icon-64.png";
import { getSession } from "../lib/api.js";
import { passwordValidationMessage } from "../lib/passwords.js";

function readResetLinkState() {
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const errorDescription = searchParams.get("error_description") ?? hashParams.get("error_description");
  const errorCode = searchParams.get("error_code") ?? hashParams.get("error_code");
  const type = searchParams.get("type") ?? hashParams.get("type");
  const hasRecoveryParams = type === "recovery"
    || searchParams.has("code")
    || hashParams.has("access_token")
    || hashParams.has("refresh_token");

  if (errorDescription) {
    return {
      status: "error",
      message: decodeURIComponent(errorDescription.replace(/\+/g, " ")),
    };
  }

  if (errorCode) {
    return {
      status: "error",
      message: errorCode.includes("expired")
        ? "This reset link has expired. Request a new one to continue."
        : "This password reset link is invalid.",
    };
  }

  if (!hasRecoveryParams) {
    return {
      status: "error",
      message: "Open this page from the password reset email sent to you.",
    };
  }

  return {
    status: "checking",
    message: "",
  };
}

export default function ResetPasswordPage({ pending, onResetPassword, onReturnToSignIn }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const [linkState, setLinkState] = useState(() => readResetLinkState());
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (linkState.status !== "checking") {
      return undefined;
    }

    let cancelled = false;

    async function resolveRecoverySession() {
      try {
        for (let attempt = 0; attempt < 12; attempt += 1) {
          const session = await getSession();

          if (session) {
            if (cancelled) return;
            window.history.replaceState({}, "", "/reset-password");
            setLinkState({
              status: "ready",
              message: "",
            });
            return;
          }

          await new Promise((resolve) => setTimeout(resolve, 350));
        }

        throw new Error("This reset link is invalid or expired. Request a new one to continue.");
      } catch (error) {
        if (!cancelled) {
          setLinkState({
            status: "error",
            message: error instanceof Error ? error.message : "Could not verify this reset link.",
          });
        }
      }
    }

    resolveRecoverySession();

    return () => {
      cancelled = true;
    };
  }, [linkState.status]);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    const passwordError = passwordValidationMessage(password);
    if (passwordError) {
      setFormError(passwordError);
      return;
    }

    if (password !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    const saved = await onResetPassword(password);
    if (saved) {
      setCompleted(true);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card reset-password-card">
        <div className="auth-brand auth-logo-block">
          <div className="auth-brand-mark">
            <img src={brandIcon} alt="" className="auth-brand-icon-image" />
            <span className="auth-brand-name">ChopBox</span>
          </div>
          <div className="auth-brand-copy">
            <h1>{completed ? "Password updated" : "Reset password"}</h1>
          </div>
        </div>

        {completed ? (
          <>
            <p className="message success">Your password has been updated. Sign in with your new password to continue.</p>
            <div className="actions">
              <button type="button" onClick={onReturnToSignIn}>
                Return to sign in
              </button>
            </div>
          </>
        ) : linkState.status === "checking" ? (
          <>
            <p className="muted">Checking your reset link and preparing a secure password update session.</p>
            <p className="message info">Please wait a moment...</p>
          </>
        ) : linkState.status === "error" ? (
          <>
            <p className="muted">We could not prepare a password reset session from this link.</p>
            <p className="message error">{linkState.message}</p>
            <div className="actions">
              <button type="button" className="secondary" onClick={onReturnToSignIn}>
                <ArrowLeft size={16} strokeWidth={1.9} />
                Return to sign in
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="muted">Choose a new password for your ChopBox account.</p>

            <form className="stack" onSubmit={handleSubmit}>
              <label>
                <span>New password</span>
                <div className="input-with-action">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="New password"
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    className="secondary field-action"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} strokeWidth={1.9} /> : <Eye size={16} strokeWidth={1.9} />}
                  </button>
                </div>
              </label>

              <label>
                <span>Confirm password</span>
                <div className="input-with-action">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Repeat your new password"
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    className="secondary field-action"
                    onClick={() => setShowConfirmPassword((current) => !current)}
                    aria-label={showConfirmPassword ? "Hide confirmation password" : "Show confirmation password"}
                  >
                    {showConfirmPassword ? <EyeOff size={16} strokeWidth={1.9} /> : <Eye size={16} strokeWidth={1.9} />}
                  </button>
                </div>
              </label>

              <p className="muted reset-password-note">
                Use at least 8 characters, including one number and one symbol.
              </p>

              <button type="submit" aria-busy={pending} disabled={pending}>
                <LockKeyhole size={16} strokeWidth={1.9} />
                {pending ? "Saving..." : "Save new password"}
              </button>
            </form>

            {formError ? <p className="message error">{formError}</p> : null}
            <div className="auth-helper-row">
              <button type="button" className="link-button" onClick={onReturnToSignIn}>
                Back to sign in
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
