import { useState } from "react";

export default function AuthScreen({ onSignIn, pending, error }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    await onSignIn({ email, password });
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <p className="eyebrow">ChopBox Phase 8</p>
        <h1>Minimal end-to-end flow</h1>
        <p className="muted">
          Sign in with an existing student, vendor, or rider account to exercise the backend flow.
        </p>

        <form className="stack" onSubmit={handleSubmit}>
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
            />
          </label>

          <button type="submit" disabled={pending}>
            {pending ? "Signing in..." : "Sign in"}
          </button>
        </form>

        {error ? <p className="message error">{error}</p> : null}
      </section>
    </main>
  );
}
