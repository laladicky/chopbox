import { Link, useOutletContext } from "react-router-dom";
import { ArrowRight, BadgeCheck, Store, UsersRound } from "lucide-react";
import { LivePageHeader, LoadError } from "@/components/admin/AdminListUI";
import useLiveQuery from "@/hooks/useLiveQuery";
import usePageTitle from "@/hooks/usePageTitle";
import { getAdminDashboardNumbers } from "@/services/adminOverview";

const stats = [
  { key: "ordersToday", label: "Orders today", note: () => "Since midnight, Ghana time" },
  { key: "ordersInProgress", label: "Orders in progress", note: () => "Placed but not finished" },
  { key: "stuckOrders", label: "Stuck orders", note: () => "Waiting too long, or failed and not refunded", needsAttention: true, to: "/admin/stuck-orders" },
  { key: "openComplaints", label: "Open complaints", note: () => "Not yet resolved or rejected", needsAttention: true, to: "/admin/complaints" },
  {
    key: "payoutsWaiting",
    label: "Payouts waiting",
    note: (data) => `${data.payoutsLate} late. ${data.payoutsApprovedUnpaid} approved but not paid`,
    needsAttention: true,
    to: "/admin/payouts",
  },
  { key: "failedTopups", label: "Failed top-ups", note: () => "All time", to: "/admin/failed-topups" },
  {
    key: "vendorsOpen",
    label: "Vendors open now",
    note: (data) => `Of ${data.vendorsApproved} approved`,
    to: "/admin/vendor-list",
  },
  {
    key: "ridersOnline",
    label: "Riders online now",
    note: (data) => `Of ${data.ridersVerified} verified`,
    to: "/admin/rider-list",
  },
];

const workflows = [
  { title: "Vendor Approvals", copy: "Kitchens waiting to be approved.", to: "/admin/vendors", icon: Store },
  { title: "Rider Verification", copy: "Riders waiting to be verified.", to: "/admin/riders", icon: BadgeCheck },
  { title: "Staff Management", copy: "Who has admin access.", to: "/admin/staff", icon: UsersRound, superAdminOnly: true },
];

function StatCard({ stat, data }) {
  const value = data?.[stat.key];
  const isAlert = stat.needsAttention && value > 0;
  const className = [
    "block rounded-[1.5rem] border p-5 shadow-sm",
    isAlert
      ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
      : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900",
    stat.to ? "transition hover:border-zinc-950 dark:hover:border-white" : "",
  ].join(" ");
  const noteColor = isAlert ? "text-zinc-300 dark:text-zinc-600" : "text-zinc-500 dark:text-zinc-400";

  const content = (
    <>
      <p className="flex items-center justify-between gap-2 text-sm font-bold">
        {stat.label}
        {stat.to ? <ArrowRight className="size-4 shrink-0" /> : null}
      </p>
      <p className="mt-3 text-4xl font-black tracking-tight tabular-nums">{value ?? "–"}</p>
      <p className={`mt-2 text-xs leading-5 ${noteColor}`}>{data ? stat.note(data) : "\u00a0"}</p>
    </>
  );

  return stat.to ? <Link to={stat.to} className={className}>{content}</Link> : <div className={className}>{content}</div>;
}

export default function AdminDashboard() {
  usePageTitle("ChopBox Admin | Mission Control");
  const { role } = useOutletContext();
  const query = useLiveQuery(getAdminDashboardNumbers);

  return (
    <div className="mx-auto max-w-7xl">
      <LivePageHeader
        eyebrow="Right now"
        title="Dashboard"
        copy="Live numbers from across ChopBox. They refresh every 30 seconds."
        query={query}
      />
      <LoadError query={query} />

      <section aria-label="Live numbers" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((stat) => <StatCard key={stat.key} stat={stat} data={query.data} />)}
      </section>

      <section aria-label="Workflows" className="mt-8 grid gap-3 sm:gap-4 md:grid-cols-3">
        {workflows.filter((item) => !item.superAdminOnly || role === "super_admin").map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="flex items-center gap-4 rounded-[1.5rem] border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-white"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
                <Icon className="size-5" />
              </span>
              <span>
                <span className="block font-black tracking-tight">{item.title}</span>
                <span className="mt-0.5 block text-sm text-zinc-500 dark:text-zinc-400">{item.copy}</span>
              </span>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
