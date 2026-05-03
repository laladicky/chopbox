import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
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

function isRestrictedProfileError(value) {
  const message = String(value?.message ?? value ?? "").toLowerCase();

  return message.includes("profiles_username_format_check")
    || message.includes("banned")
    || message.includes("profan")
    || message.includes("reserved")
    || message.includes("restricted")
    || message.includes("not allowed");
}

export default function Auth() {
  usePageTitle("ChopBox | Student Access");

  const navigate = useNavigate();
  const [authMode, setAuthMode] = useState("login");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerificationSent, setIsVerificationSent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({
    email: "",
    password: "",
  });
  const isLogin = authMode === "login";
  const isRegister = authMode === "register";
  const isResetPassword = authMode === "reset";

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

    if (isResetPassword) {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/account/settings`,
      });

      setIsSubmitting(false);

      if (resetError) {
        setError(resetError.message);
        return;
      }

      toast.success("Password reset link sent to your email.");
      setAuthMode("login");
      return;
    }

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
      if (isRestrictedProfileError(authError)) {
        toast.error("That name or handle is not allowed. Please choose another.");
        setError("That name or handle is not allowed. Please choose another.");
        return;
      }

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
      <Card className="w-full max-w-md rounded-3xl border-zinc-200 bg-white shadow-xl shadow-zinc-950/5 dark:border-zinc-800 dark:bg-zinc-950">
        <CardHeader className="space-y-5 text-center">
          <a href="/" className="mx-auto text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
            ChopBox
          </a>
          <div className="space-y-2">
            <CardTitle className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
              {isResetPassword ? "Reset your password" : isLogin ? "Welcome back" : "Create student access"}
            </CardTitle>
            <p className="text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              {isResetPassword
                ? "Enter your email and we will send a secure reset link."
                : "Sign in to browse campus kitchens, manage Meal Credits, and track your orders."}
            </p>
          </div>
        </CardHeader>

        <CardContent>
          {error ? (
            <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          ) : null}

          {isVerificationSent ? (
            <div className="space-y-5 text-center">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm leading-6 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                Verification link sent! Please check your student email to activate your account.
              </div>
              <Button
                type="button"
                size="lg"
                className="h-12 w-full rounded-2xl"
                onClick={() => {
                  setAuthMode("login");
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

              {!isResetPassword ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="password">Password</Label>
                    {isLogin ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode("reset");
                          setError(null);
                        }}
                        className="text-xs font-bold text-zinc-500 transition hover:text-orange-500 dark:text-zinc-400"
                      >
                        Forgot Password?
                      </button>
                    ) : null}
                  </div>
                  <div className="relative">
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      value={form.password}
                      onChange={handleInputChange}
                      placeholder="Enter your password"
                      autoComplete={isLogin ? "current-password" : "new-password"}
                      required
                      className="h-12 rounded-2xl pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      className="absolute right-3 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-950 dark:hover:bg-zinc-800 dark:hover:text-white"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>
              ) : null}

              {isRegister ? (
                <p className="text-center text-xs leading-5 text-zinc-500 dark:text-zinc-400">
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
                {isSubmitting
                  ? "Please wait..."
                  : isResetPassword
                    ? "Send Reset Link"
                    : isLogin
                      ? "Sign In"
                      : "Create Account"}
              </Button>

              <Button
                type="button"
                variant="ghost"
                className="h-11 w-full rounded-2xl text-zinc-500"
                onClick={() => {
                  setAuthMode((current) => (current === "login" ? "register" : "login"));
                  setError(null);
                  setShowPassword(false);
                }}
              >
                {isRegister || isResetPassword ? "Back to sign in" : "New to ChopBox? Create an account"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
