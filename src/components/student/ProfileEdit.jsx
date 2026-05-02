import { useEffect, useState } from "react";
import { Bell, ChevronRight, FileText, LogOut, Mail } from "lucide-react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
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
import useStudentDashboardData from "@/hooks/useStudentDashboardData";
import { supabase } from "@/lib/supabase";

function SettingsRow({
  children,
  description,
  icon: Icon,
  isDestructive = false,
  label,
  ...props
}) {
  const iconClassName = isDestructive
    ? "bg-red-50 text-red-500 dark:bg-red-500/10 dark:text-red-400"
    : "bg-white text-zinc-700 shadow-sm dark:bg-zinc-900 dark:text-zinc-300";
  const labelClassName = isDestructive
    ? "text-red-500 dark:text-red-400"
    : "text-zinc-950 dark:text-white";

  const content = (
    <>
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${iconClassName}`}>
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-sm font-bold ${labelClassName}`}>
          {label}
        </span>
        <span className="block truncate text-xs font-medium text-zinc-500 dark:text-zinc-400">
          {description}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-zinc-400" />
    </>
  );

  if (children) {
    return children(content);
  }

  return (
    <button
      type="button"
      className="flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-white dark:hover:bg-zinc-900"
      {...props}
    >
      {content}
    </button>
  );
}

function SummaryRow({ label, value }) {
  return (
    <div className="rounded-2xl bg-zinc-50 px-4 py-3 dark:bg-zinc-950/60">
      <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-400">{label}</p>
      <p className="mt-1 break-words text-sm font-bold text-zinc-950 dark:text-white">{value || "Not added"}</p>
    </div>
  );
}

export default function ProfileEdit() {
  usePageTitle("ChopBox | Settings");

  const navigate = useNavigate();
  const { refreshLayoutData } = useOutletContext() ?? {};
  const { profile, isLoading, error, refetch } = useStudentDashboardData();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    email: "",
  });

  useEffect(() => {
    if (!profile) {
      return;
    }

    setForm({
      full_name: profile.full_name ?? "",
      phone: profile.phone ?? "",
      email: profile.email ?? "",
    });
  }, [profile]);

  async function handleNotificationPreferences() {
    if (!("Notification" in window)) {
      toast.error("Push notifications are not supported on this device.");
      return;
    }

    const permission = await Notification.requestPermission();

    if (permission === "granted") {
      toast.success("Push notifications enabled for live order updates!");
      return;
    }

    if (permission === "denied") {
      toast.error("Notification permission denied by your device.");
      return;
    }

    toast("Notification permission was not changed.");
  }

  async function handleLogOut() {
    await supabase.auth.signOut();
    navigate("/auth", { replace: true });
  }

  function handleInputChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!profile?.id || isSaving) {
      return;
    }

    const nextEmail = form.email.trim().toLowerCase();
    const currentEmail = String(profile.email ?? "").trim().toLowerCase();

    setIsSaving(true);

    try {
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: form.full_name.trim() || null,
          phone: form.phone.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", profile.id);

      if (profileError) {
        throw profileError;
      }

      if (nextEmail && nextEmail !== currentEmail) {
        const { error: emailError } = await supabase.auth.updateUser({
          email: nextEmail,
        });

        if (emailError) {
          throw emailError;
        }

        toast.success("Profile saved. Check your inbox to confirm the new email address.");
      } else {
        toast.success("Profile details saved.");
      }

      await refetch();
      await refreshLayoutData?.();
      setIsEditing(false);
    } catch (saveError) {
      toast.error(saveError.message ?? "Could not save profile details.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#fafafa] px-4 py-6 dark:bg-zinc-950">
      <div className="mx-auto max-w-md space-y-5">
        <header className="space-y-2">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-500">
            Student Settings
          </p>
          <h1 className="text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
            Profile & preferences
          </h1>
          <p className="text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            Manage your account details, notifications, support, and legal access.
          </p>
        </header>

        <Card className="rounded-3xl border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
            <div>
              <CardTitle className="text-lg font-bold text-zinc-950 dark:text-white">
                Personal information
              </CardTitle>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                {isEditing ? "Update the details students and operations teams use." : "Your current student profile details."}
              </p>
            </div>
            {!isEditing ? (
              <Button
                type="button"
                variant="outline"
                className="h-10 shrink-0 rounded-2xl"
                onClick={() => setIsEditing(true)}
              >
                Edit Details
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                <div className="h-16 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
                <div className="h-16 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
                <div className="h-16 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                <p className="font-bold">Profile unavailable</p>
                <p className="mt-1 text-xs leading-5">{error}</p>
                <Button type="button" className="mt-3 h-10 rounded-2xl" onClick={refetch}>
                  Try Again
                </Button>
              </div>
            ) : isEditing ? (
              <form onSubmit={handleSave} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="full_name">Full Name</Label>
                  <Input
                    id="full_name"
                    name="full_name"
                    value={form.full_name}
                    onChange={handleInputChange}
                    placeholder="Your full name"
                    className="h-12 rounded-2xl"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    value={form.phone}
                    onChange={handleInputChange}
                    placeholder="024 000 0000"
                    className="h-12 rounded-2xl"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleInputChange}
                    placeholder="student@campus.edu"
                    className="h-12 rounded-2xl"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-12 rounded-2xl"
                    disabled={isSaving}
                    onClick={() => {
                      setIsEditing(false);
                      setForm({
                        full_name: profile?.full_name ?? "",
                        phone: profile?.phone ?? "",
                        email: profile?.email ?? "",
                      });
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSaving} className="h-12 rounded-2xl">
                    {isSaving ? "Saving..." : "Save"}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                <SummaryRow label="Full Name" value={profile?.full_name} />
                <SummaryRow label="Phone Number" value={profile?.phone} />
                <SummaryRow label="Email" value={profile?.email} />
                <SummaryRow label="Handle" value={profile?.username ? `@${profile.username}` : null} />
                <SummaryRow label="Campus / Hall" value={[profile?.campus, profile?.hall_residence].filter(Boolean).join(" / ")} />
              </div>
            )}

            <div className="my-6 border-t border-zinc-200 dark:border-zinc-800" />

            <section className="space-y-3">
              <div>
                <h2 className="text-sm font-black uppercase tracking-[0.16em] text-zinc-400">
                  Support & Legal
                </h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Quick access for help, policies, and account support.
                </p>
              </div>

              <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950/60">
                <SettingsRow
                  icon={Bell}
                  label="Notification Preferences"
                  description="Enable live order update prompts."
                  onClick={handleNotificationPreferences}
                />

                <div className="mx-4 border-t border-zinc-200 dark:border-zinc-800" />

                <SettingsRow
                  icon={FileText}
                  label="Terms of Use"
                  description="Review ChopBox platform rules."
                >
                  {(content) => (
                    <Link
                      to="/terms"
                      className="flex items-center gap-3 px-4 py-4 transition hover:bg-white dark:hover:bg-zinc-900"
                    >
                      {content}
                    </Link>
                  )}
                </SettingsRow>

                <div className="mx-4 border-t border-zinc-200 dark:border-zinc-800" />

                <SettingsRow
                  icon={Mail}
                  label="Contact Us"
                  description="support@chopbox.club"
                >
                  {(content) => (
                    <a
                      href="mailto:support@chopbox.club"
                      className="flex items-center gap-3 px-4 py-4 transition hover:bg-white dark:hover:bg-zinc-900"
                    >
                      {content}
                    </a>
                  )}
                </SettingsRow>

                <div className="mx-4 border-t border-zinc-200 dark:border-zinc-800" />

                <SettingsRow
                  icon={LogOut}
                  label="Log Out"
                  description="Sign out of this student account."
                  isDestructive
                  onClick={handleLogOut}
                />
              </div>
            </section>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
