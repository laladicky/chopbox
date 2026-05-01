import { ArrowRight, Bike, CreditCard, Store, Timer, Utensils } from "lucide-react";
import usePageTitle from "@/hooks/usePageTitle";

function getPortalUrl(subdomain) {
  const { hostname, protocol, port } = window.location;
  const isLocal = hostname === "localhost" || hostname.endsWith(".localhost");

  if (isLocal) {
    return `http://${subdomain}.localhost${port ? `:${port}` : ""}`;
  }

  return `${protocol}//${subdomain}.chopbox.club`;
}

const valueProps = [
  {
    title: "Fast Delivery",
    description: "Batch-aware campus routing keeps meals moving through high-demand windows.",
    icon: Timer,
  },
  {
    title: "Best Campus Food",
    description: "Verified kitchens serving meals students already know, trust, and crave.",
    icon: Utensils,
  },
  {
    title: "Easy Payments",
    description: "Meal Credits keep food money ring-fenced for meals, not random spending.",
    icon: CreditCard,
  },
];

const portalCards = [
  {
    title: "Student Portal",
    description: "Browse approved campus kitchens, order meals, and spend Meal Credits.",
    subdomain: "student",
    icon: Utensils,
  },
  {
    title: "Vendor Portal",
    description: "Receive verified orders, plan kitchen batches, and manage campus demand.",
    subdomain: "vendor",
    icon: Store,
  },
  {
    title: "Rider Portal",
    description: "Claim batch deliveries, run predictable zone drops, and track earnings.",
    subdomain: "rider",
    icon: Bike,
  },
];

export default function LandingPage() {
  usePageTitle("ChopBox | Campus Food Infrastructure");

  const studentUrl = getPortalUrl("student");
  const studentAuthUrl = `${studentUrl}/auth`;
  const vendorUrl = getPortalUrl("vendor");

  return (
    <div className="min-h-screen bg-[#fafafa] text-zinc-950">
      <header className="sticky top-0 z-50 border-b border-zinc-200/70 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-8">
          <a href="/" className="text-xl font-black tracking-tight">
            ChopBox
          </a>

          <nav className="flex items-center gap-2">
            <a
              href={studentUrl}
              className="hidden rounded-full px-4 py-2 text-sm font-semibold text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950 sm:inline-flex"
            >
              Student Login
            </a>
            <a
              href={vendorUrl}
              className="rounded-full bg-zinc-950 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-zinc-800"
            >
              Vendor Login
            </a>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-7xl items-center gap-12 px-4 py-12 md:grid-cols-[1.05fr_0.95fr] md:px-8 md:py-20">
          <div className="flex max-w-3xl flex-col gap-8">
            <div className="flex flex-col gap-5">
              <p className="w-fit rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-800">
                Campus meals, structured end to end
              </p>
              <h1 className="text-5xl font-black tracking-tight text-zinc-950 md:text-7xl">
                Campus Food, Delivered Fast.
              </h1>
              <p className="max-w-2xl text-lg leading-8 text-zinc-600 md:text-xl">
                ChopBox connects students, verified kitchens, and riders through a food-first marketplace powered by Meal Credits.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <a
                href={studentAuthUrl}
                className="inline-flex h-13 items-center justify-center gap-2 rounded-full bg-zinc-950 px-7 text-sm font-bold text-white shadow-lg shadow-zinc-950/10 transition hover:-translate-y-0.5 hover:bg-zinc-800"
              >
                Order Now
                <ArrowRight className="size-4" />
              </a>
              <a
                href="#vendors"
                className="inline-flex h-13 items-center justify-center rounded-full border border-zinc-300 bg-white px-7 text-sm font-bold text-zinc-950 transition hover:-translate-y-0.5 hover:border-zinc-950"
              >
                Partner with Us
              </a>
            </div>
          </div>

          <div className="relative">
            <div className="absolute inset-6 rounded-[3rem] bg-emerald-200/60 blur-3xl" />
            <div className="relative overflow-hidden rounded-[2.5rem] border border-white bg-white p-4 shadow-2xl shadow-zinc-950/10">
              <div className="rounded-[2rem] bg-zinc-950 p-5 text-white">
                <div className="mb-8 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-zinc-400">Live campus flow</p>
                    <p className="mt-1 text-lg font-bold">Lunch Rush</p>
                  </div>
                  <span className="rounded-full bg-emerald-400 px-3 py-1 text-xs font-black text-zinc-950">
                    Active
                  </span>
                </div>

                <div className="grid gap-3">
                  {["Student order funded", "Kitchen batch confirmed", "Rider zone drop assigned"].map((item, index) => (
                    <div key={item} className="flex items-center gap-3 rounded-2xl bg-white/10 p-4">
                      <div className="flex size-9 items-center justify-center rounded-full bg-white text-sm font-black text-zinc-950">
                        {index + 1}
                      </div>
                      <span className="text-sm font-semibold">{item}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-2xl bg-emerald-400 p-5 text-zinc-950">
                  <p className="text-sm font-semibold opacity-70">Meal Credits reserved</p>
                  <p className="mt-2 text-4xl font-black">248 MC</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-4 px-4 py-10 md:grid-cols-3 md:px-8">
          {valueProps.map((item) => {
            const Icon = item.icon;

            return (
              <div key={item.title} className="rounded-[1.75rem] border border-zinc-200 bg-white p-6 shadow-sm">
                <div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-zinc-950 text-white">
                  <Icon className="size-6" />
                </div>
                <h2 className="text-xl font-black tracking-tight">{item.title}</h2>
                <p className="mt-3 text-sm leading-6 text-zinc-600">{item.description}</p>
              </div>
            );
          })}
        </section>

        <section id="vendors" className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24">
          <div className="mb-8 max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-emerald-700">
              Choose your portal
            </p>
            <h2 className="mt-3 text-4xl font-black tracking-tight md:text-5xl">
              One network, three focused apps.
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {portalCards.map((portal) => {
              const Icon = portal.icon;

              return (
                <a
                  key={portal.title}
                  href={getPortalUrl(portal.subdomain)}
                  className="group rounded-[2rem] border border-zinc-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-zinc-300 hover:shadow-xl"
                >
                  <div className="mb-8 flex items-center justify-between">
                    <div className="flex size-13 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                      <Icon className="size-6" />
                    </div>
                    <ArrowRight className="size-5 text-zinc-400 transition group-hover:translate-x-1 group-hover:text-zinc-950" />
                  </div>
                  <h3 className="text-2xl font-black tracking-tight">{portal.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-zinc-600">{portal.description}</p>
                </a>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
