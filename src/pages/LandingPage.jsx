import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import usePageTitle from "@/hooks/usePageTitle";

export default function LandingPage() {
  usePageTitle("ChopBox | Campus Food Delivery");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <section className="mx-auto max-w-7xl px-4 py-12 md:px-8 md:py-24">
        <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-5">
              <h1 className="max-w-4xl text-left text-5xl font-semibold tracking-tight md:text-7xl lg:text-8xl">
                Campus food circulation, completely rewired.
              </h1>
              <p className="max-w-2xl text-left text-lg leading-8 text-muted-foreground md:text-xl">
                Meal credits, vendor prep, and campus drop-offs move through one
                controlled food-first network built for daily student life.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="h-12 px-7">
                <a href="/auth">Order Now</a>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-12 px-7">
                <a href="/about">Our Story</a>
              </Button>
            </div>
          </div>

          <div className="relative flex justify-center lg:justify-end">
            <div
              aria-hidden="true"
              className="absolute top-10 right-8 size-72 rounded-full bg-primary/10 blur-3xl"
            />
            <div className="-rotate-3 rounded-[2rem] border bg-gradient-to-br from-zinc-200 to-zinc-100 p-4 shadow-2xl transition-transform duration-300 hover:-translate-y-2 hover:-rotate-2 dark:from-zinc-900 dark:to-zinc-800">
              <div className="w-[min(78vw,22rem)] rounded-[1.5rem] border bg-background/85 p-4 shadow-inner backdrop-blur">
                <div className="mb-6 flex items-center justify-between">
                  <div className="flex flex-col gap-1">
                    <span className="text-sm font-medium">ChopBox</span>
                    <span className="text-xs text-muted-foreground">
                      Live campus flow
                    </span>
                  </div>
                  <div className="size-3 rounded-full bg-primary" />
                </div>

                <div className="flex flex-col gap-3">
                  <div className="rounded-2xl bg-primary p-4 text-primary-foreground">
                    <div className="text-sm opacity-80">Available MC</div>
                    <div className="mt-2 text-4xl font-semibold">248.00</div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl border bg-card p-4">
                      <div className="text-xs text-muted-foreground">
                        Vendor
                      </div>
                      <div className="mt-2 text-sm font-medium">
                        Kitchen matched
                      </div>
                    </div>
                    <div className="rounded-2xl border bg-card p-4">
                      <div className="text-xs text-muted-foreground">
                        Rider
                      </div>
                      <div className="mt-2 text-sm font-medium">
                        4 min away
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border bg-card p-4">
                    <div className="mb-3 flex items-center justify-between text-sm">
                      <span className="font-medium">Order state</span>
                      <span className="text-muted-foreground">Preparing</span>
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
          <Card className="cursor-pointer transition-transform hover:-translate-y-1 md:col-span-2">
            <CardHeader>
              <CardTitle>Lightning-fast vendor matching</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              Route student demand to available kitchens with capacity-aware
              matching designed for campus rush periods.
            </CardContent>
          </Card>

          <Card className="cursor-pointer transition-transform hover:-translate-y-1 md:row-span-2">
            <CardHeader>
              <CardTitle>Real-time order state tracking</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              Follow every step from order placement to vendor readiness, rider
              pickup, and student confirmation.
            </CardContent>
          </Card>

          <Card className="cursor-pointer transition-transform hover:-translate-y-1 md:col-span-2">
            <CardHeader>
              <CardTitle>Seamless campus drop-offs</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">
              Structured delivery points keep movement predictable across
              Ayensu, halls, lecture areas, and other key campus zones.
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
