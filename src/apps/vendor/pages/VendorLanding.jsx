import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import usePageTitle from "@/hooks/usePageTitle";

export default function VendorLanding() {
  usePageTitle("ChopBox Vendor | Kitchen Portal");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <section className="mx-auto max-w-7xl px-4 py-12 md:px-8 md:py-24">
        <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-5">
              <h1 className="max-w-4xl text-left text-5xl font-semibold tracking-tight md:text-7xl lg:text-8xl">
                Stop cooking blind. Run your campus kitchen with precision.
              </h1>
              <p className="max-w-2xl text-left text-lg leading-8 text-muted-foreground md:text-xl">
                Zero ghost orders. Smart order batching. Guaranteed payouts.
              </p>
            </div>

            <div>
              <Button asChild size="lg" className="h-12 px-7">
                <a href="/auth">Start Vendor Onboarding</a>
              </Button>
            </div>
          </div>

          <div className="relative flex justify-center lg:justify-end">
            <div
              aria-hidden="true"
              className="absolute top-12 right-10 size-72 rounded-full bg-primary/10 blur-3xl"
            />
            <div className="-rotate-3 rounded-[2rem] border bg-gradient-to-br from-zinc-200 to-zinc-100 p-4 shadow-2xl transition-transform duration-300 hover:-translate-y-2 hover:-rotate-2 dark:from-zinc-900 dark:to-zinc-800">
              <div className="w-[min(78vw,24rem)] rounded-[1.5rem] border bg-background/85 p-5 shadow-inner backdrop-blur">
                <div className="mb-6 flex items-center justify-between">
                  <div className="flex flex-col gap-1">
                    <span className="text-sm font-medium">Batch Summary</span>
                    <span className="text-xs text-muted-foreground">
                      Lunch rush window
                    </span>
                  </div>
                  <span className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">
                    Fully Funded
                  </span>
                </div>

                <div className="flex flex-col gap-3">
                  <div className="rounded-2xl bg-primary p-4 text-primary-foreground">
                    <div className="text-sm opacity-80">To Prep</div>
                    <div className="mt-2 text-4xl font-semibold">
                      45x Jollof
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl border bg-card p-4">
                      <div className="text-xs text-muted-foreground">
                        Pickup Batch
                      </div>
                      <div className="mt-2 text-sm font-medium">
                        3 riders assigned
                      </div>
                    </div>
                    <div className="rounded-2xl border bg-card p-4">
                      <div className="text-xs text-muted-foreground">
                        Payout
                      </div>
                      <div className="mt-2 text-sm font-medium">
                        Reserved in MC
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border bg-card p-4">
                    <div className="mb-3 flex items-center justify-between text-sm">
                      <span className="font-medium">Status</span>
                      <span className="text-muted-foreground">
                        Prep in progress
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-muted">
                      <div className="h-2 w-3/4 rounded-full bg-primary" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-20 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
          <Card className="cursor-pointer transition-transform hover:-translate-y-1">
            <CardHeader>
              <CardTitle>Pre-verified Meal Credits</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              Every order is funded before it reaches your kitchen, ending ghost
              orders and wasted prep cycles.
            </CardContent>
          </Card>

          <Card className="cursor-pointer transition-transform hover:-translate-y-1">
            <CardHeader>
              <CardTitle>Algorithmic Batching</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              Prep in smart bulk windows instead of reacting to scattered
              single tickets during campus rush.
            </CardContent>
          </Card>

          <Card className="cursor-pointer transition-transform hover:-translate-y-1">
            <CardHeader>
              <CardTitle>Single-Trip Zone Drops</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              Hand off grouped orders to riders for cleaner campus delivery
              routes and fewer pickup interruptions.
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
