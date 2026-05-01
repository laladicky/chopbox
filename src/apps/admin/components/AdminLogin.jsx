import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";

async function getAdminProfile(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export default function AdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({
    email: "",
    password: "",
  });
  const [error, setError] = useState(location.state?.reason ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  const destination = location.state?.from?.pathname ?? "/admin";

  useEffect(() => {
    let isMounted = true;

    async function redirectExistingAdmin() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!isMounted) {
        return;
      }

      if (!user?.id) {
        setIsCheckingSession(false);
        return;
      }

      try {
        const profile = await getAdminProfile(user.id);

        if (!isMounted) {
          return;
        }

        if (profile?.role === "admin") {
          navigate(destination, { replace: true });
          return;
        }

        await supabase.auth.signOut();
        setError("This account does not have admin access.");
      } catch {
        setError("Unable to verify admin access. Please sign in again.");
      } finally {
        if (isMounted) {
          setIsCheckingSession(false);
        }
      }
    }

    redirectExistingAdmin();

    return () => {
      isMounted = false;
    };
  }, [destination, navigate]);

  function handleInputChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    const email = form.email.trim();
    const password = form.password;

    try {
      const {
        data: { user },
        error: signInError,
      } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        throw signInError;
      }

      if (!user?.id) {
        throw new Error("Unable to start an admin session.");
      }

      const profile = await getAdminProfile(user.id);

      if (profile?.role !== "admin") {
        await supabase.auth.signOut();
        throw new Error("This account does not have admin access.");
      }

      navigate(destination, { replace: true });
    } catch (loginError) {
      setError(loginError.message ?? "Unable to sign in.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isCheckingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100">
        <div className="rounded-3xl border border-white/10 bg-white/5 px-6 py-5 text-sm shadow-2xl">
          Checking admin session...
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 text-slate-100">
      <div className="w-full max-w-md rounded-[2rem] border border-white/10 bg-white/[0.06] p-8 shadow-2xl backdrop-blur">
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-400">
            ChopBox Admin
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
            Sign in to operations.
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            Use your admin credentials to review vendors, logistics, and
            platform controls.
          </p>
        </div>

        {error ? (
          <div className="mb-5 rounded-2xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="admin-email" className="text-sm font-medium text-slate-200">
              Email
            </label>
            <input
              id="admin-email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleInputChange}
              placeholder="admin@chopbox.club"
              autoComplete="email"
              required
              className="h-12 rounded-full border border-white/10 bg-slate-900 px-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-white/30 focus:ring-4 focus:ring-white/10"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="admin-password" className="text-sm font-medium text-slate-200">
              Password
            </label>
            <input
              id="admin-password"
              name="password"
              type="password"
              value={form.password}
              onChange={handleInputChange}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              className="h-12 rounded-full border border-white/10 bg-slate-900 px-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-white/30 focus:ring-4 focus:ring-white/10"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 inline-flex h-12 items-center justify-center rounded-full bg-white px-5 text-sm font-semibold text-slate-950 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}
