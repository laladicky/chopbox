import {
  Bell,
  ChevronRight,
  FileText,
  History,
  LogOut,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import usePageTitle from "@/hooks/usePageTitle";
import useStudentDashboardData from "@/hooks/useStudentDashboardData";
import { supabase } from "@/lib/supabase";

const statusStyles = {
  delivered: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  ready_for_pickup: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  in_transit: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  cancelled: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  pending: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
};

function formatMc(value) {
  return Number(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function formatStatus(status) {
  return String(status ?? "pending").replaceAll("_", " ");
}

function ProfileSkeleton() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-white">
      <div className="mx-auto flex max-w-md flex-col gap-5">
        <div className="h-44 animate-pulse rounded-[2rem] bg-zinc-900 shadow-sm" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-28 animate-pulse rounded-[1.5rem] bg-white shadow-sm dark:bg-zinc-900" />
          <div className="h-28 animate-pulse rounded-[1.5rem] bg-white shadow-sm dark:bg-zinc-900" />
        </div>
        <div className="h-56 animate-pulse rounded-[2rem] bg-white shadow-sm dark:bg-zinc-900" />
      </div>
    </div>
  );
}

function CountCard({ icon: Icon, label, count }) {
  return (
    <button
      type="button"
      className="rounded-[1.5rem] border border-zinc-100 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="mb-4 flex items-center justify-between">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          <Icon className="size-5" />
        </span>
        <span className="min-w-8 rounded-full bg-zinc-950 px-2.5 py-1 text-center text-xs font-black text-white dark:bg-white dark:text-zinc-950">
          {count}
        </span>
      </div>
      <p className="text-sm font-black tracking-tight text-zinc-950 dark:text-white">{label}</p>
      <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">Needs attention</p>
    </button>
  );
}

function SettingsItem({ icon: Icon, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between rounded-2xl px-1 py-3 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-800"
    >
      <span className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          <Icon className="size-5" />
        </span>
        <span className="text-sm font-bold text-zinc-900 dark:text-white">{label}</span>
      </span>
      <ChevronRight className="size-5 text-zinc-300 dark:text-zinc-600" />
    </button>
  );
}

export default function StudentProfile() {
  usePageTitle("ChopBox | Student Profile");

  const navigate = useNavigate();
  const { wallet, orders, actionItems, isLoading, error, refetch } =
    useStudentDashboardData();

  async function handleLogOut() {
    await supabase.auth.signOut();
    navigate("/auth", { replace: true });
  }

  if (isLoading) {
    return <ProfileSkeleton />;
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 text-zinc-950 dark:bg-zinc-950 dark:text-white">
        <div className="w-full max-w-sm rounded-[2rem] border border-red-100 bg-white p-6 text-center shadow-sm dark:border-red-900/50 dark:bg-zinc-900">
          <p className="text-lg font-black">Profile unavailable</p>
          <p className="mt-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">{error}</p>
          <button
            type="button"
            onClick={refetch}
            className="mt-5 h-11 rounded-full bg-zinc-950 px-6 text-sm font-black text-white dark:bg-white dark:text-zinc-950"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-white">
      <main className="mx-auto flex max-w-md flex-col gap-5 pb-10">
        <section className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-zinc-900 p-5 text-white shadow-xl shadow-indigo-950/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-white/60">Meal Credits (MC)</p>
              <p className="mt-3 text-5xl font-black tracking-tight">
                {formatMc(wallet.available_balance_mc)}
              </p>
            </div>
            <span className="flex size-12 items-center justify-center rounded-2xl bg-white/10">
              <Wallet className="size-6" />
            </span>
          </div>

          <div className="mt-5 flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3">
            <span className="text-sm text-white/65">Reserved balance</span>
            <span className="text-sm font-black">{formatMc(wallet.reserved_balance_mc)} MC</span>
          </div>

          <button
            type="button"
            className="mt-5 h-12 w-full rounded-full bg-white text-sm font-black text-zinc-950 transition hover:bg-zinc-100"
          >
            Top Up Wallet
          </button>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <CountCard
            icon={Bell}
            label="Notifications"
            count={actionItems.unreadNotificationsCount}
          />
          <CountCard
            icon={FileText}
            label="Support Tickets"
            count={actionItems.openIssuesCount}
          />
        </section>

        <section className="rounded-[2rem] border border-transparent bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-lg font-black tracking-tight text-zinc-950 dark:text-white">Recent Orders</p>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Latest marketplace activity</p>
            </div>
            <History className="size-5 text-zinc-400" />
          </div>

          <div className="flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
            {orders.length > 0 ? (
              orders.map((order) => (
                <div key={order.id} className="flex items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-zinc-950 dark:text-white">
                      {order.order_code ?? "ChopBox Order"}
                    </p>
                    <span
                      className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-black capitalize ${
                        statusStyles[order.status] ?? "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                      }`}
                    >
                      {formatStatus(order.status)}
                    </span>
                  </div>
                  <p className="shrink-0 text-sm font-black text-zinc-950 dark:text-white">
                    {formatMc(order.total_amount_mc)} MC
                  </p>
                </div>
              ))
            ) : (
              <div className="py-8 text-center">
                <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">No orders yet</p>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Your first ChopBox meal will appear here.</p>
              </div>
            )}
          </div>

          <button
            type="button"
            className="mt-2 w-full rounded-full py-3 text-sm font-black text-zinc-950 transition hover:bg-zinc-50 dark:text-white dark:hover:bg-zinc-800"
          >
            View All History
          </button>
        </section>

        <section className="rounded-[2rem] border border-transparent bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <p className="mb-2 text-lg font-black tracking-tight text-zinc-950 dark:text-white">Settings</p>
          <SettingsItem icon={Bell} label="Notification Preferences" />
          <SettingsItem icon={ShieldCheck} label="Terms & Conditions" />
          <SettingsItem icon={LogOut} label="Log Out" onClick={handleLogOut} />
        </section>
      </main>
    </div>
  );
}
