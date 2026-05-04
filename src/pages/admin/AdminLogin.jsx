import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { supabase } from "@/lib/supabase";
import usePageTitle from "@/hooks/usePageTitle";

export default function AdminLogin() {
  usePageTitle("ChopBox Admin | Secure Login");

  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isClearing, setIsClearing] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function clearSession() {
      await supabase.auth.signOut();
      if (isMounted) setIsClearing(false);
    }

    clearSession();

    return () => {
      isMounted = false;
    };
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: form.email.trim(),
        password: form.password,
      });

      if (error) throw error;

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (!["admin", "super_admin"].includes(profile?.role)) {
        await supabase.auth.signOut();
        throw new Error("This account is not authorized for God Mode.");
      }

      toast.success("Admin access confirmed.");
      navigate(location.state?.from?.pathname || "/admin/dashboard", { replace: true });
    } catch (error) {
      toast.error(error.message ?? "Unable to sign in.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080808] px-4 py-12 text-white">
      <div className="absolute left-[-12rem] top-[-10rem] h-[26rem] w-[26rem] rounded-full bg-orange-500/20 blur-3xl" />
      <div className="absolute bottom-[-10rem] right-[-12rem] h-[28rem] w-[28rem] rounded-full bg-emerald-400/10 blur-3xl" />

      <section className="relative grid w-full max-w-5xl gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="flex min-h-[28rem] flex-col justify-between rounded-[2.4rem] border border-white/10 bg-white/[0.055] p-7 shadow-2xl backdrop-blur-xl sm:p-9">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-300/20 bg-orange-300/10 px-3 py-1 text-xs font-black uppercase tracking-[0.2em] text-orange-200">
              <LockKeyhole className="size-3.5" />
              Restricted
            </div>
            <h1 className="mt-8 max-w-xl text-4xl font-black tracking-tight sm:text-5xl">
              God Mode, but make it calm.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-zinc-400">
              Approve operators, verify riders, and keep ChopBox moving without
              breaking the financial spine underneath it.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-3 gap-3 text-sm">
            {["RBAC", "Payouts", "Ops"].map((item) => (
              <div key={item} className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
                <p className="font-black text-white">{item}</p>
                <p className="mt-1 text-xs text-zinc-500">Locked</p>
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-[2.4rem] border border-white/10 bg-white p-6 text-zinc-950 shadow-2xl sm:p-8"
        >
          <p className="text-sm font-black uppercase tracking-[0.22em] text-orange-600">
            ChopBox Admin
          </p>
          <h2 className="mt-3 text-3xl font-black tracking-tight">Secure login</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-500">
            Use an admin or super admin account to continue.
          </p>

          <div className="mt-8 space-y-5">
            <label className="block">
              <span className="text-sm font-bold text-zinc-700">Email</span>
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                required
                autoComplete="email"
                placeholder="support@chopbox.club"
                className="mt-2 h-13 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 text-sm font-semibold outline-none transition placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:ring-4 focus:ring-zinc-950/10"
              />
            </label>

            <label className="block">
              <span className="text-sm font-bold text-zinc-700">Password</span>
              <input
                name="password"
                type="password"
                value={form.password}
                onChange={handleChange}
                required
                autoComplete="current-password"
                placeholder="Enter password"
                className="mt-2 h-13 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 text-sm font-semibold outline-none transition placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:ring-4 focus:ring-zinc-950/10"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || isClearing}
            className="mt-7 inline-flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-zinc-950 px-5 text-sm font-black text-white transition hover:-translate-y-0.5 hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting || isClearing ? "Securing session..." : "Enter God Mode"}
            <ArrowRight className="size-4" />
          </button>
        </form>
      </section>
    </div>
  );
}
