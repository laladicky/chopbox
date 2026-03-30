import { useEffect, useState } from "react";
import { Bike, Eye, EyeOff, GraduationCap, Shield, Store } from "lucide-react";
import { passwordValidationMessage } from "../lib/passwords.js";

const ROLE_OPTIONS = [
  { id: "student", label: "Student", icon: GraduationCap },
  { id: "vendor", label: "Vendor", icon: Store },
  { id: "rider", label: "Rider", icon: Bike },
  { id: "admin", label: "Admin", icon: Shield },
];
const SIGNUP_ROLE_OPTIONS = ROLE_OPTIONS.filter((option) => option.id !== "admin");

function roleGatewaySummary(role) {
  if (role === "vendor") {
    return "Manage your store, incoming orders, and payouts.";
  }

  if (role === "rider") {
    return "Pick up jobs, deliver orders, and track payouts.";
  }

  if (role === "admin") {
    return "Review activity and keep ChopBox running smoothly.";
  }

  return "Order food, manage your balance, and track deliveries.";
}

function authHeading(mode) {
  if (mode === "signup") {
    return "Create your account";
  }

  if (mode === "forgot") {
    return "Reset your password";
  }

  return "Welcome back";
}

function lockedRoleMessage(mode, roleLabel) {
  const roleName = roleLabel.toLowerCase();

  if (mode === "signup") {
    return `Create your ${roleName} account to continue`;
  }

  if (mode === "forgot") {
    return `Reset the password for your ${roleName} account`;
  }

  return `Sign in to your ${roleName} account to continue`;
}

export default function AuthScreen({
  onSignIn,
  onSignUp,
  onRequestPasswordReset,
  onResendVerification,
  onOpenTerms,
  pending,
  verificationPending,
  error,
  message,
  verificationEmail,
  preferredRole,
  lockedRole = null,
  showRoleGateway = false,
  allowSignup = true,
  authContextLabel = "",
}) {
  const resolvedPreferredRole = ROLE_OPTIONS.some((option) => option.id === lockedRole)
    ? lockedRole
    : ROLE_OPTIONS.some((option) => option.id === preferredRole)
      ? preferredRole
      : null;
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState(resolvedPreferredRole ?? SIGNUP_ROLE_OPTIONS[0].id);
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [formError, setFormError] = useState("");
  const selectedRole = ROLE_OPTIONS.find((option) => option.id === role) ?? ROLE_OPTIONS[0];

  useEffect(() => {
    if (resolvedPreferredRole) {
      setRole(resolvedPreferredRole);
    }
  }, [resolvedPreferredRole]);

  useEffect(() => {
    if (!allowSignup && mode === "signup") {
      setMode("signin");
    }
  }, [allowSignup, mode]);

  function switchMode(nextMode) {
    setMode(nextMode);
    setFormError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    if (mode === "forgot") {
      const normalizedEmail = String(email ?? "").trim().toLowerCase();

      if (!normalizedEmail) {
        setFormError("Email is required.");
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        setFormError("Enter a valid email address.");
        return;
      }

      const sent = await onRequestPasswordReset?.(normalizedEmail, role);
      if (sent) {
        switchMode("signin");
      }
      return;
    }

    if (mode === "signup") {
      const passwordError = passwordValidationMessage(password);
      if (passwordError) {
        setFormError(passwordError);
        return;
      }

      if (!acceptedTerms) {
        setFormError("Accept the ChopBox Terms & Conditions before creating an account.");
        return;
      }

      await onSignUp({
        email,
        password,
        role,
        full_name: role === "vendor" ? "" : name,
        business_name: role === "vendor" ? name : "",
      });
      return;
    }

    await onSignIn({ email, password });
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="flex flex-col items-center mb-10 text-center selection:bg-[#3A4D39] selection:text-white">
          <div className="w-12 h-12 bg-[#3A4D39] rounded-xl flex items-center justify-center text-white font-black text-sm shadow-md mb-6 cursor-pointer" onClick={() => window.location.assign("/")}>CB</div>
          <h1 className="font-display text-[2rem] font-black uppercase italic tracking-tighter text-[#1A2E22] leading-none mb-3">
            {authHeading(mode)}
          </h1>
          {authContextLabel ? <p className="text-sm font-medium text-gray-500 max-w-xs">{authContextLabel}</p> : null}
        </div>

        {mode !== "forgot" && allowSignup ? (
          <div className="auth-switch">
            <button
              type="button"
              className={mode === "signin" ? "filter-chip active" : "filter-chip"}
              onClick={() => switchMode("signin")}
            >
              Sign in
            </button>
            <button
              type="button"
              className={mode === "signup" ? "filter-chip active" : "filter-chip"}
              onClick={() => switchMode("signup")}
            >
              Create account
            </button>
          </div>
        ) : mode !== "forgot" ? (
          <p className="muted auth-mode-note">
            {lockedRole
              ? "Use your email and password below."
              : "Sign in to continue."}
          </p>
        ) : (
          <p className="muted auth-mode-note">Enter your email and we will send you a secure password reset link.</p>
        )}

        {showRoleGateway ? (
          <div className="auth-role-gateway">
            <div className="gateway-inline-heading">
              <p className="eyebrow">Choose your account</p>
              <p className="muted">{roleGatewaySummary(role)}</p>
            </div>
            <div className="role-picker">
              {SIGNUP_ROLE_OPTIONS.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={role === option.id ? "role-choice active" : "role-choice"}
                    onClick={() => setRole(option.id)}
                  >
                    <Icon size={18} strokeWidth={1.9} />
                    {option.label}
                  </button>
                );
              })}
            </div>
            <p className="message info">
              You're setting up a {selectedRole.label.toLowerCase()} account. Existing users can sign in as usual.
            </p>
          </div>
        ) : lockedRole ? (
          <p className="message info">{lockedRoleMessage(mode, selectedRole.label)}</p>
        ) : null}

        <form className="stack" onSubmit={handleSubmit}>
          {mode === "signup" && allowSignup ? (
            <>
              {!showRoleGateway ? (
                <div className="role-picker">
                  {SIGNUP_ROLE_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        className={role === option.id ? "role-choice active" : "role-choice"}
                        onClick={() => setRole(option.id)}
                      >
                        <Icon size={18} strokeWidth={1.9} />
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <label>
                <span>{role === "vendor" ? "Business name" : "Full name"}</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={role === "vendor" ? "Mama T's Kitchen" : "Jefferson Manu"}
                  required
                />
              </label>
            </>
          ) : null}

          <label>
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="user@example.com"
              required
            />
          </label>

          {mode !== "forgot" ? (
            <label>
              <span>Password</span>
              <div className="input-with-action">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Password"
                  required
                  minLength={8}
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
          ) : null}

          {mode === "signup" ? <p className="muted">Use 8+ characters, one number, and one symbol.</p> : null}
          {mode === "forgot" ? <p className="muted">Use the same email address linked to your ChopBox account.</p> : null}

          {mode === "signup" ? (
            <label className="terms-checkbox auth-terms-note">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(event) => setAcceptedTerms(event.target.checked)}
              />
              <span>
                I agree to the ChopBox Terms & Conditions.
                {" "}
                <button type="button" className="link-button" onClick={onOpenTerms}>
                  Read terms
                </button>
              </span>
            </label>
          ) : null}

          <button type="submit" disabled={pending}>
            {pending
              ? mode === "signin"
                ? "Signing in..."
                : mode === "signup"
                  ? "Creating..."
                  : "Sending link..."
              : mode === "signin"
                ? "Sign in"
                : mode === "signup"
                  ? "Continue"
                  : "Send reset link"}
          </button>
        </form>

        {mode === "signin" ? (
          <div className="auth-helper-row">
            <button type="button" className="link-button" onClick={() => switchMode("forgot")}>
              Forgot password?
            </button>
          </div>
        ) : null}

        {mode === "forgot" ? (
          <div className="auth-helper-row">
            <button type="button" className="link-button" onClick={() => switchMode("signin")}>
              Back to sign in
            </button>
          </div>
        ) : null}

        {formError ? <p className="message error">{formError}</p> : null}
        {message ? <p className="message info">{message}</p> : null}
        {error ? <p className="message error">{error}</p> : null}
        {verificationEmail ? (
          <div className="auth-verification-actions">
            <p className="muted">Verification email: {verificationEmail}</p>
            <button
              type="button"
              className="secondary"
              onClick={() => onResendVerification?.(verificationEmail, role)}
              disabled={pending || verificationPending}
            >
              {verificationPending ? "Sending..." : "Resend verification email"}
            </button>
          </div>
        ) : null}
      </section>
    </main>
  );
}
