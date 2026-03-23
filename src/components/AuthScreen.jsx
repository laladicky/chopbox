import { useState } from "react";
import { Bike, Eye, EyeOff, GraduationCap, Store } from "lucide-react";

const ROLE_OPTIONS = [
  { id: "student", label: "Student", icon: GraduationCap },
  { id: "vendor", label: "Vendor", icon: Store },
  { id: "rider", label: "Rider", icon: Bike },
];

export default function AuthScreen({ onSignIn, onSignUp, onOpenTerms, pending, error, message }) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [formError, setFormError] = useState("");

  function passwordValidationMessage(value) {
    if (value.length < 8) return "Password must be at least 8 characters.";
    if (!/\d/.test(value)) return "Password must include at least one number.";
    if (!/[^A-Za-z0-9]/.test(value)) return "Password must include at least one symbol.";
    return "";
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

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
        <div className="brand-lockup auth-brand">
          <div className="brand-mark">
            <Store size={18} strokeWidth={2} />
          </div>
          <div>
            <p className="eyebrow">ChopBox</p>
            <h1>{mode === "signin" ? "Sign in" : "Create account"}</h1>
          </div>
        </div>

        <div className="auth-switch">
          <button
            type="button"
            className={mode === "signin" ? "filter-chip active" : "filter-chip"}
            onClick={() => setMode("signin")}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === "signup" ? "filter-chip active" : "filter-chip"}
            onClick={() => setMode("signup")}
          >
            Create account
          </button>
        </div>

        <form className="stack" onSubmit={handleSubmit}>
          {mode === "signup" ? (
            <>
              <div className="role-picker">
                {ROLE_OPTIONS.map((option) => {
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

          {mode === "signup" ? <p className="muted">Use 8+ characters, one number, and one symbol.</p> : null}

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
              ? mode === "signin" ? "Signing in..." : "Creating..."
              : mode === "signin" ? "Sign in" : "Continue"}
          </button>
        </form>

        {formError ? <p className="message error">{formError}</p> : null}
        {message ? <p className="message info">{message}</p> : null}
        {error ? <p className="message error">{error}</p> : null}
      </section>
    </main>
  );
}
