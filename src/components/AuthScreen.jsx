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
        {/* 1. Brand/Logo */}
        <div className="auth-header">
          <div 
            className="auth-brand-badge" 
            onClick={() => window.location.assign("/")}
            title="Return to home"
          >
            CB
          </div>
          
          {/* 2. Heading & Subheading */}
          <h1 className="selection:bg-[#3A4D39] selection:text-white">
            {authHeading(mode)}
          </h1>
          <p className="auth-subheading">
            {authContextLabel || (mode === "signin" ? "Enter your details to access your ChopBox account." : "Join the campus meal revolution.")}
          </p>
        </div>

        {/* 3. Auth Mode Switch (Segmented Control) */}
        {mode !== "forgot" && allowSignup ? (
          <div className="auth-mode-switch">
            <button
              type="button"
              className={mode === "signin" ? "active" : ""}
              onClick={() => switchMode("signin")}
            >
              Sign in
            </button>
            <button
              type="button"
              className={mode === "signup" ? "active" : ""}
              onClick={() => switchMode("signup")}
            >
              Create account
            </button>
          </div>
        ) : mode !== "forgot" ? (
          <div className="mb-6 text-center">
            <p className="muted">
              {lockedRole
                ? "Use your email and password below."
                : "Sign in to continue."}
            </p>
          </div>
        ) : (
          <div className="mb-6 text-center">
            <p className="muted">Enter your email and we will send you a secure password reset link.</p>
          </div>
        )}

        {/* 4. Role Selector */}
        {showRoleGateway ? (
          <div className="mb-8">
            <div className="flex flex-col items-center text-center mb-4">
              <p className="eyebrow uppercase tracking-widest text-[0.65rem] font-bold text-chop-moss mb-1">Account Type</p>
              <p className="text-xs text-chop-muted">{roleGatewaySummary(role)}</p>
            </div>
            <div className="auth-role-picker">
              {SIGNUP_ROLE_OPTIONS.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={role === option.id ? "role-choice active" : "role-choice"}
                    onClick={() => setRole(option.id)}
                  >
                    <Icon size={20} strokeWidth={2} />
                    <span className="text-[0.7rem] uppercase tracking-wider">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : lockedRole ? (
          <p className="message info text-center mb-6">{lockedRoleMessage(mode, selectedRole.label)}</p>
        ) : null}

        {/* 5. Form Fields */}
        <form onSubmit={handleSubmit}>
          {mode === "signup" && allowSignup ? (
            <>
              {!showRoleGateway && !lockedRole ? (
                <div className="auth-role-picker">
                  {SIGNUP_ROLE_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        className={role === option.id ? "role-choice active" : "role-choice"}
                        onClick={() => setRole(option.id)}
                      >
                        <Icon size={20} strokeWidth={2} />
                        <span className="text-[0.7rem] uppercase tracking-wider">{option.label}</span>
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
                  className="field-action"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
          ) : null}

          {mode === "signup" && (
            <p className="muted text-[0.7rem] px-1">Use 8+ characters, one number, and one symbol.</p>
          )}

          {mode === "signup" && (
            <label className="terms-checkbox">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(event) => setAcceptedTerms(event.target.checked)}
              />
              <span>
                I agree to the ChopBox Terms & Conditions.
                {" "}
                <button type="button" className="text-chop-moss font-bold hover:underline" onClick={onOpenTerms}>
                  Read terms
                </button>
              </span>
            </label>
          )}

          <button 
            type="submit" 
            className="cbx-btn cbx-btn-primary w-full mt-4" 
            disabled={pending}
          >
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

        {/* 6. Support Text/Actions */}
        {mode === "signin" && (
          <div className="auth-helper-row">
            <button type="button" className="link-button" onClick={() => switchMode("forgot")}>
              Forgot password?
            </button>
          </div>
        )}

        {mode === "forgot" && (
          <div className="auth-helper-row">
            <button type="button" className="link-button" onClick={() => switchMode("signin")}>
              Back to sign in
            </button>
          </div>
        )}

        {formError ? <p className="message error">{formError}</p> : null}
        {message ? <p className="message info">{message}</p> : null}
        {error ? <p className="message error">{error}</p> : null}
        
        {verificationEmail && (
          <div className="mt-8 pt-6 border-t border-gray-100 flex flex-col items-center gap-3">
            <p className="muted text-center">Verification email: {verificationEmail}</p>
            <button
              type="button"
              className="cbx-btn cbx-btn-secondary cbx-btn-sm"
              onClick={() => onResendVerification?.(verificationEmail, role)}
              disabled={pending || verificationPending}
            >
              {verificationPending ? "Sending..." : "Resend verification email"}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
