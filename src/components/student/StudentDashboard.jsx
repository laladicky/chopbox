import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Search, Sparkles, Utensils } from "lucide-react";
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

function formatPrice(value) {
  const price = Number(value);

  if (!Number.isFinite(price)) {
    return "Menu soon";
  }

  return `${price % 1 === 0 ? price.toFixed(0) : price.toFixed(2)} MC`;
}

function heroBackgroundStyle(image) {
  if (!image) return {};

  if (image.startsWith("linear-gradient") || image.startsWith("radial-gradient")) {
    return { backgroundImage: image };
  }

  return { backgroundImage: `url("${image}")` };
}

function HeroSlideshow({ images }) {
  const slides = images?.length ? images.slice(0, 4) : [];
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return undefined;

    const intervalId = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, 5200);

    return () => window.clearInterval(intervalId);
  }, [slides.length]);

  return (
    <div className="absolute inset-0">
      {slides.map((slide, index) => (
        <div
          key={`${slide}-${index}`}
          className={`absolute inset-0 bg-cover bg-center transition-opacity duration-[1600ms] ${
            index === activeIndex ? "opacity-100" : "opacity-0"
          }`}
          style={heroBackgroundStyle(slide)}
        />
      ))}
      <div className="absolute inset-0 bg-black/40" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(34,197,94,0.28),transparent_34%),radial-gradient(circle_at_80%_0%,rgba(251,146,60,0.22),transparent_30%)]" />
    </div>
  );
}

function VendorCard({ vendor, index }) {
  const isSuspended = vendor.isSuspended;
  const Card = isSuspended ? "div" : "a";

  return (
    <Card
      {...(isSuspended ? { "aria-disabled": true } : { href: `/checkout/${vendor.id}` })}
      className={`overflow-hidden rounded-[1.75rem] border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 ${
        isSuspended
          ? "cursor-not-allowed opacity-50 grayscale"
          : "group transition duration-300 hover:-translate-y-1 hover:border-zinc-300 hover:shadow-2xl hover:shadow-zinc-950/10 dark:hover:border-zinc-700 dark:hover:shadow-black/30"
      }`}
    >
      <div className="relative aspect-video overflow-hidden bg-zinc-100 dark:bg-zinc-800">
        <VendorImage imageUrl={vendor.imageUrl} name={vendor.businessName} index={index} />
        <span className="absolute left-3 top-3 max-w-[80%] truncate rounded-full border border-white/40 bg-white/75 px-3 py-1.5 text-xs font-bold text-zinc-800 shadow-sm backdrop-blur-md">
          {vendor.campusZone}
        </span>
        <span
          className={`absolute right-3 top-3 rounded-full px-3 py-1.5 text-xs font-black shadow-sm backdrop-blur-md ${
            vendor.isOpen && !isSuspended
              ? "bg-emerald-400 text-zinc-950"
              : "bg-zinc-950/75 text-white"
          }`}
        >
          {isSuspended ? "Unavailable" : vendor.isOpen ? "Open" : "Closed"}
        </span>
      </div>

      <div className="flex flex-col gap-5 p-5">
        <div className="min-w-0">
          <h3 className="truncate text-xl font-black tracking-tight text-zinc-950 dark:text-white">
            {vendor.businessName}
          </h3>
          <p className="mt-1 line-clamp-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            {vendor.description}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">Starting from</p>
            <p className="mt-1 text-sm font-black text-zinc-950 dark:text-white">
              {formatPrice(vendor.startingFromMc)}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-zinc-950 dark:text-white">
            {isSuspended ? "Not taking orders" : "View Menu"}
            {isSuspended ? null : <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />}
          </span>
        </div>
      </div>
    </Card>
  );
}

function VendorSkeleton() {
  return (
    <div className="overflow-hidden rounded-[1.75rem] border border-zinc-100 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="aspect-video animate-pulse bg-zinc-100 dark:bg-zinc-800" />
      <div className="space-y-4 p-4">
        <div className="h-5 w-2/3 animate-pulse rounded-full bg-zinc-100 dark:bg-zinc-800" />
        <div className="space-y-2">
          <div className="h-3 w-full animate-pulse rounded-full bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-3 w-3/4 animate-pulse rounded-full bg-zinc-100 dark:bg-zinc-800" />
        </div>
        <div className="flex justify-between">
          <div className="h-7 w-24 animate-pulse rounded-full bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-7 w-20 animate-pulse rounded-full bg-zinc-100 dark:bg-zinc-800" />
        </div>
      </div>
    </div>
  );
}

export default function StudentDashboard() {
  usePageTitle("ChopBox | Campus Food Delivery");

  const { vendors, heroImages, isLoading, error, refetch } = useActiveVendors();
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
    <div className="flex flex-col gap-8 text-zinc-950 dark:text-white">
      <section className="relative overflow-hidden rounded-[2rem] bg-zinc-950 px-5 py-8 text-white shadow-2xl shadow-zinc-950/10 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
        <HeroSlideshow images={heroImages} />
        <div className="relative grid gap-8 lg:grid-cols-[1fr_0.75fr] lg:items-end">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-bold text-white/80 backdrop-blur">
              <Sparkles className="size-4 text-orange-300" />
              Student marketplace
            </div>
            <div className="space-y-3">
              <h1 className="text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl">
                Chale, you chop?
              </h1>
              <p className="max-w-2xl text-base leading-7 text-zinc-300 sm:text-lg">
                Browse verified kitchens, spend Meal Credits, and get campus-ready meals routed through ChopBox.
              </p>
            </div>
          </div>

          <label className="relative block">
            <span className="sr-only">Search vendors</span>
            <Search className="pointer-events-none absolute left-5 top-1/2 size-5 -translate-y-1/2 text-white/50" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search kitchens, dishes, or cravings..."
              className="h-16 w-full rounded-3xl border border-white/15 bg-white/10 px-14 text-base font-semibold text-white shadow-2xl shadow-black/10 outline-none backdrop-blur-xl transition placeholder:text-white/45 focus:border-white/40 focus:bg-white/15 focus:ring-4 focus:ring-white/10"
            />
          </label>
        </div>
      </section>

      <section className="flex flex-col gap-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Available kitchens</h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Approved vendors ready for campus orders.
            </p>
          </div>
          <span className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-zinc-500 shadow-sm dark:bg-zinc-900 dark:text-zinc-400">
            {filteredVendors.filter((vendor) => !vendor.isSuspended).length} live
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
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <VendorSkeleton key={index} />
            ))}
          </div>
        ) : null}

        {!isLoading && !error && filteredVendors.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredVendors.map((vendor, index) => (
              <VendorCard key={vendor.id} vendor={vendor} index={index} />
            ))}
          </div>
        ) : null}

        {!isLoading && !error && filteredVendors.length === 0 ? (
          <div className="rounded-[1.75rem] border border-dashed border-zinc-200 bg-white px-5 py-10 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
              <Utensils className="size-6" />
            </div>
            <h3 className="mt-4 text-lg font-bold tracking-tight">
              No kitchens found
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              Try another craving or check back when more campus kitchens are open.
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
