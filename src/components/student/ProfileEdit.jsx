import { ChevronRight, FileText, Mail } from "lucide-react";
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

export default function ProfileEdit() {
  usePageTitle("ChopBox | Edit Profile");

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
                <a
                  href="/terms"
                  className="flex items-center gap-3 px-4 py-4 transition hover:bg-white dark:hover:bg-zinc-900"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white text-zinc-700 shadow-sm dark:bg-zinc-900 dark:text-zinc-300">
                    <FileText className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-zinc-950 dark:text-white">
                      Terms of Use
                    </span>
                    <span className="block truncate text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Review ChopBox platform rules.
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-zinc-400" />
                </a>

                <div className="mx-4 border-t border-zinc-200 dark:border-zinc-800" />

                <a
                  href="mailto:support@chopbox.club"
                  className="flex items-center gap-3 px-4 py-4 transition hover:bg-white dark:hover:bg-zinc-900"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white text-zinc-700 shadow-sm dark:bg-zinc-900 dark:text-zinc-300">
                    <Mail className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-zinc-950 dark:text-white">
                      Contact Us
                    </span>
                    <span className="block truncate text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      support@chopbox.club
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-zinc-400" />
                </a>
              </div>
            </section>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
