import { Bike, Clock3, MapPin, PackageSearch, Power, RefreshCw, Route, Wallet } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SoundToggle from "@/components/SoundToggle";
import DeliveryCelebration, { deliveriesLabel } from "@/components/rider/DeliveryCelebration";
import RiderThemeToggle from "@/components/rider/RiderThemeToggle";
import ActiveRoute from "@/components/rider/ActiveRoute";
import useAvailableDeliveries from "@/hooks/useAvailableDeliveries";
import SuspendedNotice from "@/components/SuspendedNotice";
import useMySuspension from "@/hooks/useMySuspension";
import usePageTitle from "@/hooks/usePageTitle";
import { playChaChing } from "@/lib/sounds";
import { getMyRiderEarnings } from "@/services/api";

// Ghana is on UTC all year, so the day is the UTC day.
const utcDay = (value) => new Date(value).toISOString().slice(0, 10);
const countToday = (earnings) => earnings.filter((earning) => (
  earning.settlement_status !== "reversed" && utcDay(earning.created_at) === utcDay(Date.now())
)).length;

function vendorName(job) {
  return job?.vendor_profile?.business_name
    || job?.vendor_profile?.full_name
    || "Campus kitchen";
}

function orderCode(job) {
  return job?.order_code || `CBX-${String(job?.id ?? "").slice(0, 8).toUpperCase()}`;
}

function itemSummary(job) {
  const items = Array.isArray(job?.order_items) ? job.order_items : [];

  if (items.length === 0) {
    return "Order items loading";
  }

  return items
    .map((item) => `${Number(item.quantity ?? 1)}x ${item.item_name}`)
    .join(" • ");
}

function dropoffLabel(job) {
  return job?.dropoff_location_name
    || job?.dropoff_display_address
    || job?.delivery_location
    || "Campus drop-off";
}

function readyLabel(job) {
  const readyAt = new Date(job?.ready_at ?? job?.placed_at ?? 0);

  if (Number.isNaN(readyAt.getTime())) {
    return "Ready now";
  }

  return readyAt.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function JobCard({ job, isClaiming, isSuspended, onAccept }) {
  return (
    <article className="group rounded-[2rem] border border-zinc-200 bg-white p-4 shadow-sm shadow-zinc-950/5 transition duration-300 hover:-translate-y-1 hover:border-orange-200 hover:shadow-xl hover:shadow-orange-500/10 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/20 dark:hover:border-orange-500/30">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-orange-500">
            #{orderCode(job)}
          </p>
          <h3 className="mt-2 truncate text-xl font-black tracking-tight text-zinc-950 dark:text-white">
            {vendorName(job)}
          </h3>
          <p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            {itemSummary(job)}
          </p>
        </div>
        <div className="rounded-2xl bg-zinc-950 px-3 py-2 text-right text-white dark:bg-white dark:text-zinc-950">
          <p className="text-[0.65rem] font-black uppercase tracking-[0.16em] opacity-60">Earn</p>
          <p className="text-sm font-black">{Number(job?.delivery_fee_mc ?? 0).toFixed(2)} MC</p>
        </div>
      </div>

      <div className="mt-5 grid gap-2 sm:grid-cols-3">
        <div className="rounded-2xl bg-zinc-50 px-3 py-3 dark:bg-zinc-950/60">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-500 dark:text-zinc-400">
            <MapPin className="size-3.5" />
            Drop-off
          </div>
          <p className="mt-1 truncate text-sm font-black text-zinc-900 dark:text-white">{dropoffLabel(job)}</p>
        </div>
        <div className="rounded-2xl bg-zinc-50 px-3 py-3 dark:bg-zinc-950/60">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-500 dark:text-zinc-400">
            <Route className="size-3.5" />
            Distance
          </div>
          <p className="mt-1 text-sm font-black text-zinc-900 dark:text-white">{Number(job?.distance_km ?? 0).toFixed(1)} km</p>
        </div>
        <div className="rounded-2xl bg-zinc-50 px-3 py-3 dark:bg-zinc-950/60">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-500 dark:text-zinc-400">
            <Clock3 className="size-3.5" />
            Ready
          </div>
          <p className="mt-1 text-sm font-black text-zinc-900 dark:text-white">{readyLabel(job)}</p>
        </div>
      </div>

      {job?.batch_mode === "add_to_run" ? (
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200">
          Batch-compatible with {job.batched_with_order_code ? `#${job.batched_with_order_code}` : "your current run"}.
        </div>
      ) : null}

      <button
        type="button"
        disabled={isClaiming || isSuspended}
        onClick={() => onAccept(job.id)}
        className="mt-5 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-black uppercase tracking-[0.16em] text-white transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500 dark:disabled:bg-zinc-800"
      >
        {isClaiming ? <RefreshCw className="size-4 animate-spin" /> : <Bike className="size-4" />}
        {isClaiming ? "Claiming" : "Accept Delivery"}
      </button>
    </article>
  );
}

function OnlineSwitch({ isOnline, isChanging, onChange }) {
  const isKnown = isOnline !== null;

  return (
    <div
      className={`flex items-center justify-between gap-4 rounded-[2rem] border p-4 sm:px-5 ${
        isOnline
          ? "border-emerald-200 bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-950/30"
          : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      }`}
    >
      <div className="min-w-0">
        <p className="text-lg font-black">
          {isKnown ? (isOnline ? "You're online" : "You're offline") : "Checking your status"}
        </p>
        <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
          {isOnline
            ? "You can see and accept pickups."
            : "Go online to see and accept pickups."}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(isOnline)}
        aria-label="Online for pickups"
        disabled={!isKnown || isChanging}
        onClick={() => onChange(!isOnline)}
        className={`relative h-10 w-18 shrink-0 rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 disabled:cursor-not-allowed disabled:opacity-60 ${
          isOnline ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-700"
        }`}
      >
        <span
          className={`absolute left-1 top-1 flex size-8 items-center justify-center rounded-full bg-white text-zinc-700 shadow transition-transform ${
            isOnline ? "translate-x-8" : ""
          }`}
        >
          {isChanging ? <RefreshCw className="size-4 animate-spin" /> : <Power className="size-4" />}
        </span>
      </button>
    </div>
  );
}

export default function DeliveryFeed() {
  usePageTitle("ChopBox Rider | Dispatch");

  const {
    jobs,
    activeOrder,
    isLoading,
    isRefreshing,
    error,
    claimingOrderId,
    refresh,
    acceptDelivery,
    isOnline,
    isChangingOnline,
    changeOnlineState,
  } = useAvailableDeliveries();

  const isSuspended = useMySuspension();
  const [deliveriesToday, setDeliveriesToday] = useState(0);
  const [celebration, setCelebration] = useState(null);
  const endCelebration = useCallback(() => setCelebration(null), []);

  useEffect(() => {
    let isMounted = true;
    getMyRiderEarnings()
      .then((earnings) => {
        if (isMounted) setDeliveriesToday(countToday(earnings));
      })
      // The count is a bonus, so the jobs page works without it.
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const handleCompleted = async (order) => {
    playChaChing();
    const [earnings] = await Promise.all([
      getMyRiderEarnings().catch(() => []),
      refresh({ quiet: true }),
    ]);
    const earning = earnings.find((row) => row.order_id === order.id);
    const count = countToday(earnings);
    if (count > 0) setDeliveriesToday(count);
    setCelebration({ id: order.id, earnedMc: earning ? Number(earning.net_amount_mc) : null, deliveriesToday: count });
  };

  const celebrationView = celebration ? (
    <DeliveryCelebration
      key={celebration.id}
      earnedMc={celebration.earnedMc}
      deliveriesToday={celebration.deliveriesToday}
      onDone={endCelebration}
    />
  ) : null;

  if (activeOrder) {
    return (
      <>
        <ActiveRoute key={activeOrder.id} order={activeOrder} onRefresh={refresh} onCompleted={handleCompleted} />
        {celebrationView}
      </>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-white">
      <section className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-5 sm:px-6 lg:px-8">
        <header className="rounded-[2rem] bg-zinc-950 p-5 text-white shadow-2xl shadow-zinc-950/20 dark:border dark:border-zinc-800">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="flex items-center justify-between gap-4 md:justify-start">
                <p className="text-xs font-black uppercase tracking-[0.28em] text-orange-300">
                  ChopBox Rider
                </p>
                <div className="flex items-center gap-2">
                  <SoundToggle onDark />
                  <RiderThemeToggle onDark />
                </div>
              </div>
              <h1 className="mt-3 text-4xl font-black tracking-tight md:text-6xl">
                Available Jobs
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400 md:text-base">
                Pick up ready orders from campus kitchens and keep the full delivery fee.
              </p>
              {deliveriesToday > 0 ? (
                <p className="mt-4 inline-flex rounded-full bg-white px-4 py-1.5 text-sm font-black text-zinc-950">
                  {deliveriesLabel(deliveriesToday)}
                </p>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Link
                to="/wallet"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 px-5 text-sm font-black text-white transition hover:bg-white/10"
              >
                <Wallet className="size-4" />
                Earnings
              </Link>
              <button
                type="button"
                onClick={() => refresh({ quiet: true })}
                disabled={isRefreshing}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-white px-5 text-sm font-black text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw className={`size-4 ${isRefreshing ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>
          </div>
        </header>

        <OnlineSwitch
          isOnline={isOnline}
          isChanging={isChangingOnline}
          onChange={changeOnlineState}
        />

        {isOnline && !isLoading && jobs.length > 0 ? (
          <h2 className="text-lg font-black">
            {jobs.length} {jobs.length === 1 ? "pickup" : "pickups"} ready
          </h2>
        ) : null}

        {isSuspended ? <SuspendedNotice>You can't claim new deliveries.</SuspendedNotice> : null}

        {error ? (
          <div className="rounded-3xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-200">
            {error}
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {isLoading ? (
            Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-72 animate-pulse rounded-[2rem] bg-zinc-200 dark:bg-zinc-900" />
            ))
          ) : null}

          {!isLoading && jobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              isClaiming={claimingOrderId === job.id}
              isSuspended={isSuspended}
              onAccept={acceptDelivery}
            />
          ))}
        </div>

        {!isLoading && jobs.length === 0 ? (
          <div className="flex min-h-80 flex-col items-center justify-center rounded-[2rem] border border-dashed border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex size-16 items-center justify-center rounded-3xl bg-zinc-100 text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
              <PackageSearch className="size-8" />
            </div>
            <h2 className="mt-5 text-2xl font-black tracking-tight">
              {isOnline === false ? "Go online to see pickups" : "No pickups ready yet"}
            </h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              {isOnline === false
                ? "You're offline, so pickups are hidden. Turn on the switch above when you're ready to deliver."
                : "New pickups show up here on their own as soon as a kitchen marks an order ready."}
            </p>
          </div>
        ) : null}
      </section>
      {celebrationView}
    </main>
  );
}
