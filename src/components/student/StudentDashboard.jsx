import { useMemo, useState } from "react";
import { ArrowRight, Search, ShoppingCart, Utensils } from "lucide-react";
import useActiveVendors from "@/hooks/useActiveVendors";
import usePageTitle from "@/hooks/usePageTitle";

const placeholderPalettes = [
  "from-emerald-200 via-lime-100 to-amber-100",
  "from-orange-200 via-rose-100 to-yellow-100",
  "from-sky-200 via-cyan-100 to-emerald-100",
  "from-violet-200 via-fuchsia-100 to-orange-100",
];

function VendorImage({ imageUrl, name, index }) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name}
        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
      />
    );
  }

  return (
    <div
      className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${
        placeholderPalettes[index % placeholderPalettes.length]
      }`}
    >
      <div className="flex size-16 items-center justify-center rounded-3xl bg-white/80 text-zinc-900 shadow-sm backdrop-blur">
        <Utensils className="size-7" strokeWidth={2.2} />
      </div>
    </div>
  );
}

function VendorCard({ vendor, index }) {
  return (
    <a
      href={`/vendors/${vendor.id}`}
      className="group overflow-hidden rounded-[1.75rem] border border-zinc-100 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-zinc-200 hover:shadow-xl"
    >
      <div className="aspect-[4/3] overflow-hidden bg-zinc-100">
        <VendorImage imageUrl={vendor.imageUrl} name={vendor.businessName} index={index} />
      </div>

      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-bold tracking-tight text-zinc-950">
              {vendor.businessName}
            </h3>
            <p className="mt-1 line-clamp-2 text-sm leading-6 text-zinc-500">
              {vendor.description}
            </p>
          </div>
          <span className="mt-1 shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            Open
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="max-w-[70%] truncate rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-600">
            {vendor.campusZone}
          </span>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-zinc-950">
            View Menu
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </a>
  );
}

function VendorSkeleton() {
  return (
    <div className="overflow-hidden rounded-[1.75rem] border border-zinc-100 bg-white shadow-sm">
      <div className="aspect-[4/3] animate-pulse bg-zinc-100" />
      <div className="space-y-4 p-4">
        <div className="h-5 w-2/3 animate-pulse rounded-full bg-zinc-100" />
        <div className="space-y-2">
          <div className="h-3 w-full animate-pulse rounded-full bg-zinc-100" />
          <div className="h-3 w-3/4 animate-pulse rounded-full bg-zinc-100" />
        </div>
        <div className="flex justify-between">
          <div className="h-7 w-24 animate-pulse rounded-full bg-zinc-100" />
          <div className="h-7 w-20 animate-pulse rounded-full bg-zinc-100" />
        </div>
      </div>
    </div>
  );
}

export default function StudentDashboard() {
  usePageTitle("ChopBox | Campus Food Delivery");

  const { vendors, isLoading, error, refetch } = useActiveVendors();
  const [searchQuery, setSearchQuery] = useState("");

  const filteredVendors = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) return vendors;

    return vendors.filter((vendor) =>
      [vendor.businessName, vendor.campusZone, vendor.description]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [searchQuery, vendors]);

  return (
    <div className="min-h-screen bg-[#fafafa] text-zinc-950">
      <header className="sticky top-0 z-40 border-b border-zinc-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <a href="/" className="text-xl font-black tracking-tight">
            ChopBox
          </a>
          <button
            type="button"
            aria-label="Open cart"
            className="flex size-11 items-center justify-center rounded-full bg-zinc-950 text-white shadow-sm transition hover:bg-zinc-800"
          >
            <ShoppingCart className="size-5" />
          </button>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-7 px-4 pb-12 pt-5 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-lime-100 via-emerald-50 to-orange-50 px-5 py-7 shadow-sm sm:px-8 sm:py-10">
          <div className="flex max-w-2xl flex-col gap-5">
            <div className="space-y-2">
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-emerald-800/70">
                Student marketplace
              </p>
              <h1 className="text-3xl font-black tracking-tight text-zinc-950 sm:text-5xl">
                What are you craving on campus?
              </h1>
              <p className="max-w-xl text-sm leading-6 text-zinc-600 sm:text-base">
                Browse approved kitchens, find nearby campus meals, and spend Meal Credits where food money stays food money.
              </p>
            </div>

            <label className="relative block">
              <span className="sr-only">Search vendors</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search jollof, waakye, snacks..."
                className="h-14 w-full rounded-2xl border border-white/80 bg-white px-12 text-base font-medium text-zinc-950 shadow-sm outline-none transition placeholder:text-zinc-400 focus:border-emerald-300 focus:ring-4 focus:ring-emerald-200/60"
              />
            </label>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-black tracking-tight">Available kitchens</h2>
              <p className="mt-1 text-sm text-zinc-500">
                Approved vendors ready for campus orders.
              </p>
            </div>
            <span className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-zinc-500 shadow-sm">
              {filteredVendors.length} live
            </span>
          </div>

          {error ? (
            <div className="rounded-3xl border border-red-100 bg-red-50 px-5 py-5 text-sm text-red-700">
              <p className="font-semibold">Unable to load vendors.</p>
              <p className="mt-1 text-red-600">{error}</p>
              <button
                type="button"
                onClick={refetch}
                className="mt-4 rounded-full bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700"
              >
                Try Again
              </button>
            </div>
          ) : null}

          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <VendorSkeleton key={index} />
              ))}
            </div>
          ) : null}

          {!isLoading && !error && filteredVendors.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredVendors.map((vendor, index) => (
                <VendorCard key={vendor.id} vendor={vendor} index={index} />
              ))}
            </div>
          ) : null}

          {!isLoading && !error && filteredVendors.length === 0 ? (
            <div className="rounded-[1.75rem] border border-dashed border-zinc-200 bg-white px-5 py-10 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-500">
                <Utensils className="size-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold tracking-tight">
                No kitchens found
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-zinc-500">
                Try another craving or check back when more campus kitchens are open.
              </p>
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}
