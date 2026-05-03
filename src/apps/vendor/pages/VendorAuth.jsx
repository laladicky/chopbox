import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import usePageTitle from "@/hooks/usePageTitle";
import { supabase } from "@/lib/supabase";
import { getVendorProfile } from "@/services/api";

function vendorOnboardingRedirectUrl() {
  return new URL("/onboarding/kitchen-details", window.location.origin).toString();
}

export default function VendorAuth() {
  usePageTitle("ChopBox Vendor | Partner Access");

  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [error, setError] = useState(null);
  const [isVerificationSent, setIsVerificationSent] = useState(false);
  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const isLogin = mode === "login";

  function handleInputChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function routeVendorAfterAuth() {
    try {
      const profile = await getVendorProfile();
      navigate(profile.vendor_record_exists ? "/" : "/onboarding/kitchen-details", { replace: true });
    } catch {
      navigate("/onboarding/kitchen-details", { replace: true });
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    const email = form.email.trim();
    const password = form.password;

    const { data, error: authError } = isLogin
      ? await supabase.auth.signInWithPassword({
          email,
          password,
        })
      : await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: vendorOnboardingRedirectUrl(),
            data: {
              role: "vendor",
            },
          },
        });

    if (authError) {
      setError(authError.message);
      return;
    }

    if (!isLogin) {
      if (data.session) {
        await routeVendorAfterAuth();
        return;
      }

      setIsVerificationSent(true);
      return;
    }

    await routeVendorAfterAuth();
  }

  return (
    <div className="dark flex min-h-[calc(100vh-4rem)] items-center justify-center bg-zinc-950 px-4 py-16 text-zinc-50 md:px-8">
      <Card className="w-full max-w-md border-zinc-800 bg-zinc-950/90 text-zinc-50 shadow-2xl">
        <CardHeader className="gap-4 text-center">
          <a href="/" className="mx-auto text-2xl font-bold tracking-tight">
            ChopBox
          </a>
          <div className="flex flex-col gap-2">
            <CardTitle className="text-2xl font-semibold tracking-tight">
              Partner with ChopBox
            </CardTitle>
            <p className="text-sm leading-6 text-zinc-400">
              Register your kitchen to start receiving verified campus orders.
            </p>
          </div>
        </CardHeader>

        <CardContent>
          {error ? (
            <div className="mb-5 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {error}
            </div>
          ) : null}

          {isVerificationSent ? (
            <div className="flex flex-col gap-5 text-center">
              <p className="rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-4 text-sm leading-6 text-zinc-300">
                Verification link sent! Please check your vendor email to
                activate your account and continue kitchen onboarding.
              </p>
              <Button
                type="button"
                size="lg"
                className="h-12"
                onClick={() => {
                  setMode("login");
                  setError(null);
                  setIsVerificationSent(false);
                }}
              >
                Back to Login
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <Label htmlFor="vendor-email" className="text-zinc-200">
                  Email
                </Label>
                <Input
                  id="vendor-email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleInputChange}
                  placeholder="kitchen@campus.com"
                  autoComplete="email"
                  className="border-zinc-800 bg-zinc-900/80 text-zinc-50 placeholder:text-zinc-500"
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="vendor-password" className="text-zinc-200">
                  Password
                </Label>
                <Input
                  id="vendor-password"
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={handleInputChange}
                  placeholder="Enter your password"
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  className="border-zinc-800 bg-zinc-900/80 text-zinc-50 placeholder:text-zinc-500"
                />
              </div>

              <Button type="submit" size="lg" className="h-12">
                {isLogin ? "Sign In" : "Start Vendor Onboarding"}
              </Button>

              <Button
                type="button"
                variant="ghost"
                className="text-zinc-400 hover:text-zinc-50"
                onClick={() => {
                  setMode(isLogin ? "register" : "login");
                  setError(null);
                }}
              >
                {isLogin
                  ? "New kitchen partner? Register instead"
                  : "Already registered? Sign in"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
