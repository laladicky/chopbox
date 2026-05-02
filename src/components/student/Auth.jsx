import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
import { supabase, syncSessionToInstallScope } from "@/lib/supabase";

export default function Auth() {
  usePageTitle("ChopBox | Student Access");

  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerificationSent, setIsVerificationSent] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const handleInputChange = (event) => {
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

    const email = form.email.trim();
    const password = form.password;

    const { data, error: authError } = isLogin
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              role: "student",
            },
          },
        });

    setIsSubmitting(false);

    if (authError) {
      setError(authError.message);
      return;
    }

    if (!isLogin && !data.session) {
      setIsVerificationSent(true);
      return;
    }

    if (data.session) {
      syncSessionToInstallScope(data.session);
    }

    navigate("/account", { replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fafafa] px-4 py-10">
      <Card className="w-full max-w-md rounded-3xl border-zinc-200 bg-white shadow-xl shadow-zinc-950/5">
        <CardHeader className="space-y-5 text-center">
          <a href="/" className="mx-auto text-3xl font-black tracking-tight text-zinc-950">
            ChopBox
          </a>
          <div className="space-y-2">
            <CardTitle className="text-2xl font-bold tracking-tight text-zinc-950">
              {isLogin ? "Welcome back" : "Create student access"}
            </CardTitle>
            <p className="text-sm leading-6 text-zinc-500">
              Sign in to browse campus kitchens, manage Meal Credits, and track your orders.
            </p>
          </div>
        </CardHeader>

        <CardContent>
          {error ? (
            <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          {isVerificationSent ? (
            <div className="space-y-5 text-center">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm leading-6 text-emerald-800">
                Verification link sent! Please check your student email to activate your account.
              </div>
              <Button
                type="button"
                size="lg"
                className="h-12 w-full rounded-2xl"
                onClick={() => {
                  setIsLogin(true);
                  setError(null);
                  setIsVerificationSent(false);
                }}
              >
                Back to Login
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleInputChange}
                  placeholder="student@campus.edu"
                  autoComplete="email"
                  required
                  className="h-12 rounded-2xl"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={handleInputChange}
                  placeholder="Enter your password"
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  required
                  className="h-12 rounded-2xl"
                />
              </div>

              {!isLogin ? (
                <p className="text-center text-xs leading-5 text-zinc-500">
                  By continuing, you agree to our{" "}
                  <Link to="/terms" className="underline underline-offset-4 transition hover:text-orange-500">
                    Terms of Use
                  </Link>
                  .
                </p>
              ) : null}

              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting}
                className="h-12 w-full rounded-2xl"
              >
                {isSubmitting ? "Please wait..." : isLogin ? "Sign In" : "Create Account"}
              </Button>

              <Button
                type="button"
                variant="ghost"
                className="h-11 w-full rounded-2xl text-zinc-500"
                onClick={() => {
                  setIsLogin((current) => !current);
                  setError(null);
                }}
              >
                {isLogin ? "New to ChopBox? Create an account" : "Already have an account? Sign in"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
