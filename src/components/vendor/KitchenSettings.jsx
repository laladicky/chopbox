import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { toast } from "sonner";
import { RefreshCw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import KitchenLocationCard from "@/components/vendor/KitchenLocationCard";
import usePageTitle from "@/hooks/usePageTitle";
import { getVendorProfile, updateVendorCapacity } from "@/services/api";

const capacityOptions = [
  { label: "5 active orders", value: "5" },
  { label: "6 active orders", value: "6" },
  { label: "10 active orders", value: "10" },
  { label: "15 active orders", value: "15" },
  { label: "20 active orders", value: "20" },
  { label: "Unlimited", value: "unlimited" },
];

const VENDOR_CAPACITY_MAX = 25;

function normalizeCapacity(value) {
  const numericValue = Number(value ?? 6);
  return numericValue >= VENDOR_CAPACITY_MAX ? "unlimited" : String(numericValue);
}

export default function KitchenSettings() {
  usePageTitle("ChopBox Vendor | Kitchen Settings");

  const outletContext = useOutletContext();
  const initialVendor = outletContext?.vendor;
  const setVendorProfile = outletContext?.setVendorProfile;
  const [vendor, setVendor] = useState(initialVendor ?? null);
  const [capacity, setCapacity] = useState(() => normalizeCapacity(initialVendor?.max_active_orders));
  const [savedCapacity, setSavedCapacity] = useState(() => normalizeCapacity(initialVendor?.max_active_orders));
  const [isLoading, setIsLoading] = useState(!initialVendor);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  const hasChanges = capacity !== savedCapacity;
  const capacitySummary = useMemo(() => {
    if (capacity === "unlimited") {
      return "The kitchen will accept as many active orders as platform rules allow.";
    }

    return `The kitchen will accept up to ${capacity} active orders before capacity rules apply.`;
  }, [capacity]);

  useEffect(() => {
    if (initialVendor) {
      setVendor(initialVendor);
      setCapacity(normalizeCapacity(initialVendor.max_active_orders));
      setSavedCapacity(normalizeCapacity(initialVendor.max_active_orders));
      setIsLoading(false);
      return undefined;
    }

    let isMounted = true;

    async function loadVendor() {
      try {
        setError(null);
        const profile = await getVendorProfile();

        if (!isMounted) return;

        setVendor(profile);
        setCapacity(normalizeCapacity(profile.max_active_orders));
        setSavedCapacity(normalizeCapacity(profile.max_active_orders));
      } catch (err) {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : "Unable to load kitchen settings.");
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadVendor();

    return () => {
      isMounted = false;
    };
  }, [initialVendor]);

  const handleSave = async () => {
    if (!hasChanges || isSaving) return;

    const nextLimit = capacity === "unlimited" ? VENDOR_CAPACITY_MAX : Number(capacity);

    setIsSaving(true);

    try {
      const result = await updateVendorCapacity(nextLimit);
      const savedLimit = Number(result?.data?.max_active_orders ?? result?.max_active_orders ?? nextLimit);
      const nextProfile = {
        ...vendor,
        max_active_orders: savedLimit,
      };

      setVendor(nextProfile);
      setVendorProfile?.((current) => current ? { ...current, max_active_orders: savedLimit } : current);
      setCapacity(normalizeCapacity(savedLimit));
      setSavedCapacity(normalizeCapacity(savedLimit));
      toast.success("Kitchen capacity updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update kitchen capacity.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-col gap-2 border-b border-zinc-200 pb-5 dark:border-zinc-800">
        <p className="text-xs font-black uppercase tracking-[0.28em] text-zinc-500">
          Kitchen Settings
        </p>
        <h1 className="text-3xl font-black tracking-tight text-zinc-950 dark:text-white md:text-5xl">
          Operational controls
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Tune your kitchen capacity without crowding the live order board.
        </p>
      </div>

      {error ? (
        <div className="mb-5 rounded-3xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-950/20 dark:text-red-200">
          {error}
        </div>
      ) : null}

      <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-2xl shadow-zinc-950/5 dark:border-zinc-800 dark:bg-zinc-900/70 dark:shadow-black/20 md:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
          <div className="flex gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-zinc-950 text-white dark:bg-lime-300 dark:text-zinc-950">
              <SlidersHorizontal className="size-5" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-tight text-zinc-950 dark:text-white">
                Order Capacity
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                Set the maximum number of active orders your kitchen should handle at once.
              </p>
            </div>
          </div>

          {vendor?.business_name ? (
            <span className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-black uppercase tracking-[0.16em] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
              {vendor.business_name}
            </span>
          ) : null}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <label className="block">
            <span className="mb-2 block text-xs font-black uppercase tracking-[0.2em] text-zinc-500">
              Max Active Orders
            </span>
            <select
              value={capacity}
              disabled={isLoading || isSaving}
              onChange={(event) => setCapacity(event.target.value)}
              className="h-12 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 text-sm font-bold text-zinc-950 outline-none transition-colors focus:border-orange-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-lime-300"
            >
              {capacityOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <Button
            type="button"
            disabled={!hasChanges || isLoading || isSaving}
            onClick={handleSave}
            className="h-12 rounded-2xl px-6 font-black uppercase tracking-[0.14em]"
          >
            {isSaving ? (
              <>
                <RefreshCw className="size-4 animate-spin" />
                Saving
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
        </div>

        <p className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm leading-6 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-400">
          {capacitySummary}
        </p>
      </div>

      <KitchenLocationCard />
    </section>
  );
}
