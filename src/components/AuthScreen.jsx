import { useState } from "react";
import { Bike, GraduationCap, Store } from "lucide-react";

const ROLE_OPTIONS = [
  { id: "student", label: "Student", icon: GraduationCap },
  { id: "vendor", label: "Vendor", icon: Store },
  { id: "rider", label: "Rider", icon: Bike },
];

export default function AuthScreen({ onSignIn, onSignUp, pending, error, message }) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [name, setName] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    if (mode === "signup") {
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
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Password"
              required
              minLength={6}
            />
          </label>

          <button type="submit" disabled={pending}>
            {pending
              ? mode === "signin" ? "Signing in..." : "Creating..."
              : mode === "signin" ? "Sign in" : "Continue"}
          </button>
        </form>

        {message ? <p className="message info">{message}</p> : null}
        {error ? <p className="message error">{error}</p> : null}
      </section>
    </main>
  );
}
