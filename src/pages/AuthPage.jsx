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

export default function AuthPage() {
  usePageTitle("ChopBox | Student Access");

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

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    const email = form.email.trim();
    const password = form.password;

    const { error: authError } = isLogin
      ? await supabase.auth.signInWithPassword({
          email,
          password,
        })
      : await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              role: "student",
            },
          },
        });

    if (authError) {
      setError(authError.message);
      return;
    }

    if (!isLogin) {
      setIsVerificationSent(true);
      return;
    }

    navigate("/");
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-muted/30 px-4 py-16 md:px-8">
      <Card className="w-full max-w-md bg-card shadow-xl">
        <CardHeader className="gap-4 text-center">
          <a href="/" className="mx-auto text-2xl font-bold tracking-tight">
            ChopBox
          </a>
          <div className="flex flex-col gap-2">
            <CardTitle className="text-2xl font-semibold tracking-tight">
              Student Access
            </CardTitle>
            <p className="text-sm leading-6 text-muted-foreground">
              Sign up/Sign in to manage your Meal Credits.
            </p>
          </div>
        </CardHeader>

        <CardContent>
          {error ? (
            <div className="mb-5 rounded-2xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          ) : null}

          {isVerificationSent ? (
            <div className="flex flex-col gap-5 text-center">
              <p className="rounded-2xl border border-primary/10 bg-primary/5 px-4 py-4 text-sm leading-6 text-muted-foreground">
                Verification link sent! Please check your student email to
                activate your account.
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
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleInputChange}
                  placeholder="student@campus.edu"
                  autoComplete="email"
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={handleInputChange}
                  placeholder="Enter your password"
                  autoComplete={isLogin ? "current-password" : "new-password"}
                />
              </div>

              <Button type="submit" size="lg" className="h-12">
                {isLogin ? "Sign In" : "Create Student Account"}
              </Button>

              <Button
                type="button"
                variant="ghost"
                className="text-muted-foreground"
                onClick={() => {
                  setMode(isLogin ? "register" : "login");
                  setError(null);
                }}
              >
                {isLogin
                  ? "New to ChopBox? Register instead"
                  : "Already have an account? Sign in"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
