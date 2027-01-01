import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Store } from "lucide-react";
import { supabase } from "@/lib/supabase";
import usePageTitle from "@/hooks/usePageTitle";

function vendorName(vendor) {
  return vendor.profiles?.business_name || vendor.profiles?.full_name || "Unnamed kitchen";
}

export default function VendorApprovals() {
  usePageTitle("ChopBox Admin | Vendor Approvals");

  const [vendors, setVendors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  async function loadVendors() {
    setIsLoading(true);

    try {
      const { data, error } = await supabase
        .from("vendors")
        .select("profile_id, is_approved, created_at, profiles:profile_id(id, business_name, full_name, campus, phone)")
        .eq("is_approved", false)
        .order("created_at", { ascending: true });

      if (error) throw error;
      setVendors(data ?? []);
    } catch (error) {
      toast.error(error.message ?? "Unable to load vendor approvals.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadVendors();
  }, []);

  async function approveVendor(profileId) {
    setBusyId(profileId);

    try {
      const { error } = await supabase.rpc("admin_approve_vendor", {
        p_vendor_profile_id: profileId,
      });

      if (error) throw error;

      setVendors((current) => current.filter((vendor) => vendor.profile_id !== profileId));
      toast.success("Vendor approved.");
    } catch (error) {
      toast.error(error.message ?? "Unable to approve vendor.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.22em] text-zinc-500 dark:text-zinc-400">
            Identity queue
          </p>
          <h2 className="mt-2 text-4xl font-black tracking-tight text-zinc-950 dark:text-zinc-50">
            Vendor approvals
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Pending kitchens stay off-market until an admin confirms they are real operators.
          </p>
        </div>
        <button
          type="button"
          onClick={loadVendors}
          className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-black text-zinc-700 shadow-sm transition hover:border-zinc-950 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-white dark:hover:text-white"
        >
          Refresh
        </button>
      </div>

      {isLoading ? (
        <div className="rounded-[2rem] border border-zinc-200 bg-white p-8 text-sm font-semibold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          Loading vendor queue...
        </div>
      ) : vendors.length === 0 ? (
        <div className="rounded-[2rem] border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="grid size-12 place-items-center rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
            <CheckCircle2 className="size-5" />
          </div>
          <h3 className="mt-5 text-2xl font-black tracking-tight">No vendors waiting.</h3>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">The kitchen queue is clean.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {vendors.map((vendor, index) => (
            <article
              key={vendor.profile_id}
              className={[
                "rounded-[1.75rem] border border-zinc-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-2xl hover:shadow-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-900",
                index % 3 === 1 ? "md:translate-y-3" : "",
              ].join(" ")}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="grid size-12 place-items-center rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
                  <Store className="size-5" />
                </div>
                <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-black text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                  Pending
                </span>
              </div>

              <h3 className="mt-6 text-2xl font-black tracking-tight">{vendorName(vendor)}</h3>
              <div className="mt-3 space-y-1 text-sm text-zinc-500 dark:text-zinc-400">
                <p>{vendor.profiles?.campus || "Campus not set"}</p>
                <p>{vendor.profiles?.phone || "No phone on profile"}</p>
              </div>

              <button
                type="button"
                disabled={busyId === vendor.profile_id}
                onClick={() => approveVendor(vendor.profile_id)}
                className="mt-7 inline-flex h-11 w-full items-center justify-center rounded-2xl bg-zinc-950 px-4 text-sm font-black text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-300"
              >
                {busyId === vendor.profile_id ? "Approving..." : "Approve Vendor"}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
