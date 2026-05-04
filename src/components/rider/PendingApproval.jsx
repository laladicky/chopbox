import { Clock3, LogOut, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { signOut } from "@/services/api";

export default function PendingApproval({ profile }) {
  const handleSignOut = async () => {
    try {
      await signOut();
      window.location.href = "/auth";
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not sign out.");
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 py-10 text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(249,115,22,0.18),transparent_34%),radial-gradient(circle_at_bottom,rgba(16,185,129,0.12),transparent_30%)]" />
      <section className="relative w-full max-w-xl rounded-[2rem] border border-white/10 bg-white/[0.06] p-6 text-center shadow-2xl shadow-black/40 backdrop-blur">
        <div className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-orange-500 text-white shadow-lg shadow-orange-500/25">
          <Clock3 className="size-8" />
        </div>
        <p className="mt-6 text-xs font-black uppercase tracking-[0.28em] text-orange-300">
          Application Under Review
        </p>
        <h1 className="mt-3 text-4xl font-black tracking-tight">
          You are almost in.
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-zinc-400">
          The ChopBox admin team is reviewing your rider profile. Once approved, your live delivery feed will unlock automatically.
        </p>

        <div className="mt-6 rounded-3xl border border-white/10 bg-zinc-950/70 p-4 text-left">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
              <ShieldCheck className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-black">
                {profile?.full_name || profile?.username || "Rider profile"}
              </p>
              <p className="truncate text-xs text-zinc-500">
                {profile?.vehicle_type ? profile.vehicle_type.replace("_", " ") : "Vehicle pending"} · {profile?.primary_campus_zone || profile?.campus || "Campus zone pending"}
              </p>
            </div>
          </div>
        </div>

        {profile?.rejected_at ? (
          <div className="mt-5 rounded-2xl border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm leading-6 text-red-200">
            Your rider application needs attention. {profile.review_note || "Please contact ChopBox support."}
          </div>
        ) : null}

        <button
          type="button"
          onClick={handleSignOut}
          className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-white/10 px-5 text-sm font-black text-zinc-300 transition hover:bg-white/10 hover:text-white"
        >
          <LogOut className="size-4" />
          Sign Out
        </button>
      </section>
    </main>
  );
}
