import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { toast } from "sonner";
import { ShieldCheck, UserPlus, UserRoundMinus } from "lucide-react";
import { supabase } from "@/lib/supabase";
import usePageTitle from "@/hooks/usePageTitle";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function displayName(profile) {
  return profile.full_name || profile.business_name || profile.username || profile.id;
}

export default function StaffManagement() {
  usePageTitle("ChopBox Admin | Staff Management");

  const { role } = useOutletContext();
  const [admins, setAdmins] = useState([]);
  const [target, setTarget] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [isPromoting, setIsPromoting] = useState(false);

  const isSuperAdmin = role === "super_admin";
  const targetLooksLikeEmail = useMemo(() => target.includes("@"), [target]);

  async function loadAdmins() {
    setIsLoading(true);

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, role, full_name, business_name, username, created_at")
        .eq("role", "admin")
        .order("created_at", { ascending: true });

      if (error) throw error;
      setAdmins(data ?? []);
    } catch (error) {
      toast.error(error.message ?? "Unable to load admins.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (isSuperAdmin) loadAdmins();
  }, [isSuperAdmin]);

  async function resolveTargetProfileId() {
    const value = target.trim();

    if (uuidPattern.test(value)) return value;

    if (targetLooksLikeEmail) {
      throw new Error("Email lookup is not exposed in public.profiles. Paste the user's profile ID.");
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("id")
      .or(`username.eq.${value},full_name.eq.${value},business_name.eq.${value}`)
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    if (!data?.id) throw new Error("No matching profile found. Use the profile UUID.");

    return data.id;
  }

  async function promoteToAdmin(event) {
    event.preventDefault();
    setIsPromoting(true);

    try {
      const targetProfileId = await resolveTargetProfileId();
      const { error } = await supabase.rpc("promote_to_admin", {
        p_target_profile_id: targetProfileId,
      });

      if (error) throw error;

      toast.success("User promoted to admin.");
      setTarget("");
      loadAdmins();
    } catch (error) {
      toast.error(error.message ?? "Unable to promote user.");
    } finally {
      setIsPromoting(false);
    }
  }

  async function revokeAdmin(profileId) {
    setBusyId(profileId);

    try {
      const { error } = await supabase.rpc("revoke_admin", {
        p_target_profile_id: profileId,
      });

      if (error) throw error;

      setAdmins((current) => current.filter((admin) => admin.id !== profileId));
      toast.success("Admin access revoked.");
    } catch (error) {
      toast.error(error.message ?? "Unable to revoke admin access.");
    } finally {
      setBusyId("");
    }
  }

  if (!isSuperAdmin) {
    return (
      <div className="rounded-[2rem] border border-red-200 bg-white p-8 dark:border-red-900 dark:bg-zinc-900">
        <h2 className="text-2xl font-black tracking-tight">Super admin only.</h2>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          Staff management is hidden from regular admins and blocked here as well.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-7">
        <p className="text-xs font-black uppercase tracking-[0.22em] text-zinc-500 dark:text-zinc-400">
          God level
        </p>
        <h2 className="mt-2 text-4xl font-black tracking-tight text-zinc-950 dark:text-zinc-50">
          Staff management
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Promote trusted operators into admin seats and revoke access when roles change.
        </p>
      </div>

      <form
        onSubmit={promoteToAdmin}
        className="mb-6 rounded-[2rem] border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-center gap-3">
          <div className="grid size-12 place-items-center rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
            <UserPlus className="size-5" />
          </div>
          <div>
            <h3 className="text-xl font-black tracking-tight">Promote to admin</h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">Profile UUID is preferred. Name/username exact match is supported.</p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 md:flex-row">
          <input
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            placeholder="Profile ID, username, or exact name"
            className="h-12 flex-1 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 text-sm font-semibold outline-none transition placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:ring-4 focus:ring-zinc-950/10 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-white dark:focus:bg-zinc-950"
          />
          <button
            type="submit"
            disabled={isPromoting || !target.trim()}
            className="h-12 rounded-2xl bg-zinc-950 px-5 text-sm font-black text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-300"
          >
            {isPromoting ? "Promoting..." : "Promote to Admin"}
          </button>
        </div>
      </form>

      <section className="rounded-[2rem] border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-black tracking-tight">Current admins</h3>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Regular admin accounts only.</p>
          </div>
          <button
            type="button"
            onClick={loadAdmins}
            className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-black text-zinc-600 transition hover:border-zinc-950 hover:text-zinc-950 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-white dark:hover:text-white"
          >
            Refresh
          </button>
        </div>

        <div className="mt-5 divide-y divide-zinc-100 dark:divide-zinc-800">
          {isLoading ? (
            <p className="py-6 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Loading admins...</p>
          ) : admins.length === 0 ? (
            <p className="py-6 text-sm font-semibold text-zinc-500 dark:text-zinc-400">No regular admins found.</p>
          ) : (
            admins.map((admin) => (
              <div key={admin.id} className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid size-11 place-items-center rounded-full bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
                    <ShieldCheck className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-zinc-950 dark:text-zinc-50">{displayName(admin)}</p>
                    <p className="truncate font-mono text-xs text-zinc-400">{admin.id}</p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busyId === admin.id}
                  onClick={() => revokeAdmin(admin.id)}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-red-200 px-4 text-xs font-black text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
                >
                  <UserRoundMinus className="size-4" />
                  {busyId === admin.id ? "Revoking..." : "Revoke"}
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
