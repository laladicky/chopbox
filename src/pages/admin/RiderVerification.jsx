import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bike, CheckCircle2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import usePageTitle from "@/hooks/usePageTitle";

function riderName(rider) {
  return rider.profiles?.full_name || rider.profiles?.username || "Unnamed rider";
}

function riderPhone(rider) {
  return rider.profiles?.phone_number || rider.profiles?.phone || "No phone on profile";
}

export default function RiderVerification() {
  usePageTitle("ChopBox Admin | Rider Verification");

  const [riders, setRiders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  async function loadRiders() {
    setIsLoading(true);

    try {
      const { data, error } = await supabase
        .from("riders")
        .select("profile_id, is_verified, created_at, profiles:profile_id(id, full_name, username, phone_number, phone)")
        .eq("is_verified", false)
        .order("created_at", { ascending: true });

      if (error) throw error;
      setRiders(data ?? []);
    } catch (error) {
      toast.error(error.message ?? "Unable to load rider verification queue.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadRiders();
  }, []);

  async function verifyRider(profileId) {
    setBusyId(profileId);

    try {
      const { error } = await supabase.rpc("admin_verify_rider", {
        p_rider_profile_id: profileId,
      });

      if (error) throw error;

      setRiders((current) => current.filter((rider) => rider.profile_id !== profileId));
      toast.success("Rider verified.");
    } catch (error) {
      toast.error(error.message ?? "Unable to verify rider.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.22em] text-zinc-500 dark:text-zinc-400">
            Fleet trust
          </p>
          <h2 className="mt-2 text-4xl font-black tracking-tight text-zinc-950 dark:text-zinc-50">
            Rider verification
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Riders only enter live logistics after identity and readiness checks pass.
          </p>
        </div>
        <button
          type="button"
          onClick={loadRiders}
          className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-black text-zinc-700 shadow-sm transition hover:border-zinc-950 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-white dark:hover:text-white"
        >
          Refresh
        </button>
      </div>

      {isLoading ? (
        <div className="rounded-[2rem] border border-zinc-200 bg-white p-8 text-sm font-semibold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          Loading rider queue...
        </div>
      ) : riders.length === 0 ? (
        <div className="rounded-[2rem] border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="grid size-12 place-items-center rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
            <CheckCircle2 className="size-5" />
          </div>
          <h3 className="mt-5 text-2xl font-black tracking-tight">No riders waiting.</h3>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">The fleet queue is clear.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {riders.map((rider, index) => (
            <article
              key={rider.profile_id}
              className={[
                "rounded-[1.75rem] border border-zinc-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-2xl hover:shadow-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-900",
                index % 3 === 2 ? "md:translate-y-4" : "",
              ].join(" ")}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="grid size-12 place-items-center rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
                  <Bike className="size-5" />
                </div>
                <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-black text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                  Unverified
                </span>
              </div>

              <h3 className="mt-6 text-2xl font-black tracking-tight">{riderName(rider)}</h3>
              <div className="mt-3 space-y-1 text-sm text-zinc-500 dark:text-zinc-400">
                <p>{riderPhone(rider)}</p>
              </div>

              <button
                type="button"
                disabled={busyId === rider.profile_id}
                onClick={() => verifyRider(rider.profile_id)}
                className="mt-7 inline-flex h-11 w-full items-center justify-center rounded-2xl bg-zinc-950 px-4 text-sm font-black text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-300"
              >
                {busyId === rider.profile_id ? "Verifying..." : "Verify Rider"}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
