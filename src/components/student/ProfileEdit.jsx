import { Bell, ChevronRight, FileText, LogOut } from "lucide-react";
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

export default function ProfileEdit() {
  usePageTitle("ChopBox | Edit Profile");

  const navigate = useNavigate();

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

  return (
    <div className="min-h-screen bg-[#fafafa] px-4 py-6 dark:bg-zinc-950">
      <div className="mx-auto max-w-md space-y-5">
        <header className="space-y-2">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-500">
            Student Profile
          </p>
          <h1 className="text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
            Edit your details
          </h1>
          <p className="text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            Keep your contact and campus information current for smoother order handoffs.
          </p>
        </header>

        <Card className="rounded-3xl border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-zinc-950 dark:text-white">
              Personal information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="fullName">Name</Label>
                <Input
                  id="fullName"
                  name="fullName"
                  placeholder="Your full name"
                  className="h-12 rounded-2xl"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="024 000 0000"
                  className="h-12 rounded-2xl"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="campus">Campus</Label>
                <Input
                  id="campus"
                  name="campus"
                  placeholder="University of Cape Coast"
                  className="h-12 rounded-2xl"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="hallResidence">Hall / Residence</Label>
                <Input
                  id="hallResidence"
                  name="hallResidence"
                  placeholder="Kwame Nkrumah Hall"
                  className="h-12 rounded-2xl"
                />
              </div>

              <Button type="button" className="h-12 w-full rounded-2xl">
                Save Changes
              </Button>
            </form>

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
