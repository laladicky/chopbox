import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, Bike, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import usePageTitle from "@/hooks/usePageTitle";
import { getRiderProfile, signInWithPassword, signUpWithPassword } from "@/services/api";
import { syncSessionToInstallScope } from "@/lib/supabase";

export default function RiderAuth() {
  usePageTitle("ChopBox Rider | Secure Access");

  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
  });
  const isLogin = mode === "login";

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const email = form.email.trim().toLowerCase();
      const password = form.password;
      const data = isLogin
        ? await signInWithPassword(email, password)
        : await signUpWithPassword({
            email,
            password,
            role: "rider",
            authRole: "rider",
            full_name: form.full_name.trim(),
          });

      if (!isLogin && !data.session) {
        setVerificationSent(true);
        toast.success("Verification link sent. Check your email.");
        return;
      }

      if (data.session) {
        syncSessionToInstallScope(data.session);
      }

      if (isLogin) {
        try {
          const profile = await getRiderProfile();
          const needsOnboarding = !profile.onboarding_completed_at
            || !profile.phone
            || !profile.vehicle_type
            || !profile.primary_campus_zone;

          navigate(needsOnboarding ? "/onboarding" : "/", { replace: true });
        } catch {
          navigate("/", { replace: true });
        }
        return;
      }

      navigate("/onboarding", { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Authentication failed.";
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 py-10 text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(249,115,22,0.2),transparent_34%),radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.16),transparent_32%)]" />
      <Card className="relative w-full max-w-md rounded-[2rem] border-white/10 bg-white/[0.06] text-white shadow-2xl shadow-black/40 backdrop-blur">
        <CardHeader className="space-y-5 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/30">
            <Bike className="size-7" />
          </div>
          <div>
            <p className="text-3xl font-black tracking-tight text-orange-400">ChopBox</p>
            <CardTitle className="mt-4 text-2xl font-black tracking-tight">
              {isLogin ? "Rider Fleet Access" : "Join the ChopBox Fleet"}
            </CardTitle>
            <p className="mt-2 text-sm leading-6 text-zinc-400">
              {isLogin
                ? "Sign in to claim verified campus delivery runs."
                : "Create your rider account, complete onboarding, and wait for admin approval."}
            </p>
          </div>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="mb-5 rounded-2xl border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm font-semibold text-red-200">
              {error}
            </div>
          ) : null}

          {verificationSent ? (
            <div className="space-y-4 text-center">
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-4 text-sm leading-6 text-emerald-200">
                Verification link sent. Please check your email, then return here to sign in.
              </div>
              <Button
                type="button"
                className="h-12 w-full rounded-2xl"
                onClick={() => {
                  setMode("login");
                  setVerificationSent(false);
                }}
              >
                Back to Sign In
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {!isLogin ? (
                <div className="space-y-2">
                  <Label htmlFor="full_name" className="text-zinc-200">Full Name</Label>
                  <Input
                    id="full_name"
                    name="full_name"
                    value={form.full_name}
                    onChange={updateField}
                    placeholder="Your legal name"
                    required
                    className="h-12 rounded-2xl border-white/10 bg-zinc-950/70 text-white placeholder:text-zinc-600"
                  />
                </div>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="email" className="text-zinc-200">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={updateField}
                  placeholder="rider@email.com"
                  autoComplete="email"
                  required
                  className="h-12 rounded-2xl border-white/10 bg-zinc-950/70 text-white placeholder:text-zinc-600"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-zinc-200">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={updateField}
                    placeholder="Enter your password"
                    autoComplete={isLogin ? "current-password" : "new-password"}
                    required
                    className="h-12 rounded-2xl border-white/10 bg-zinc-950/70 pr-12 text-white placeholder:text-zinc-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute right-3 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-12 w-full rounded-2xl bg-orange-500 font-black text-white hover:bg-orange-400"
              >
                {isSubmitting ? "Please wait..." : isLogin ? "Sign In" : "Create Rider Account"}
                {!isSubmitting ? <ArrowRight className="ml-2 size-4" /> : null}
              </Button>

              <button
                type="button"
                onClick={() => {
                  setMode((current) => (current === "login" ? "signup" : "login"));
                  setError(null);
                  setShowPassword(false);
                }}
                className="w-full text-center text-sm font-bold text-zinc-400 transition hover:text-orange-300"
              >
                {isLogin ? "New rider? Apply to join the fleet" : "Already approved? Sign in"}
              </button>

              <p className="text-center text-xs leading-5 text-zinc-500">
                By continuing, you agree to ChopBox operational review and rider safety checks.{" "}
                <Link to="/landing" className="underline underline-offset-4 hover:text-orange-300">
                  Learn more
                </Link>
              </p>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
