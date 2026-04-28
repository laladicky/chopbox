import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AuthPage() {
  const [mode, setMode] = useState("login");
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

  function handleSubmit(event) {
    event.preventDefault();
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
              Sign up/Sign in with your credentials to manage your Meal Credits.
            </p>
          </div>
        </CardHeader>

        <CardContent>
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
              onClick={() => setMode(isLogin ? "register" : "login")}
            >
              {isLogin
                ? "New to ChopBox? Register instead"
                : "Already have an account? Sign in"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
