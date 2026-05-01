import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import usePageTitle from "@/hooks/usePageTitle";

export default function RiderLanding() {
  usePageTitle("ChopBox Rider | Dispatch");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <section className="mx-auto max-w-7xl px-4 py-12 md:px-8 md:py-24">
        <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-5">
              <h1 className="max-w-4xl text-left text-5xl font-semibold tracking-tight md:text-7xl lg:text-8xl">
                Deliver in batches. Earn in record time.
              </h1>
              <p className="max-w-2xl text-left text-lg leading-8 text-muted-foreground md:text-xl">
                Stop chasing single tickets. Pick up bulk orders from one
                kitchen and drop them at targeted campus zones.
              </p>
            </div>

            <div>
              <Button size="lg" className="h-12 px-7">
                Apply as a Rider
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
                    <span className="text-sm font-medium">Active Route</span>
                    <span className="text-xs text-muted-foreground">
                      Campus batch delivery
                    </span>
                  </div>
                  <span className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">
                    In Progress
                  </span>
                </div>

                <div className="flex flex-col gap-3">
                  <div className="rounded-2xl bg-primary p-4 text-primary-foreground">
                    <div className="text-sm opacity-80">Load</div>
                    <div className="mt-2 text-4xl font-semibold">
                      12 Orders
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl border bg-card p-4">
                      <div className="text-xs text-muted-foreground">
                        Pickup
                      </div>
                      <div className="mt-2 text-sm font-medium">
                        Kitchen 1
                      </div>
                    </div>
                    <div className="rounded-2xl border bg-card p-4">
                      <div className="text-xs text-muted-foreground">
                        Dropoff
                      </div>
                      <div className="mt-2 text-sm font-medium">
                        Ayensu Zone
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border bg-card p-4">
                    <div className="mb-3 flex items-center justify-between text-sm">
                      <span className="font-medium">Route progress</span>
                      <span className="text-muted-foreground">
                        2 stops left
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-muted">
                      <div className="h-2 w-2/3 rounded-full bg-primary" />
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
              <CardTitle>Bulk Kitchen Pickups</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              Collect grouped orders from one kitchen at a time to reduce idle
              minutes and maximize hourly earnings.
            </CardContent>
          </Card>

          <Card className="cursor-pointer transition-transform hover:-translate-y-1">
            <CardHeader>
              <CardTitle>Predictable Zone Drops</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              Drop at specific campus nodes like Ayensu instead of chasing
              scattered door-to-door deliveries.
            </CardContent>
          </Card>

          <Card className="cursor-pointer transition-transform hover:-translate-y-1">
            <CardHeader>
              <CardTitle>Transparent Payouts + Tips</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              Track batch earnings in real time and keep 100% of every customer
              tip on top of your delivery payout.
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
