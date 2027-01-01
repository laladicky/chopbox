import { AdminList, CountCell, LivePageHeader, LoadError, NameCell, StatusBadge } from "@/components/admin/AdminListUI";
import useLiveQuery from "@/hooks/useLiveQuery";
import usePageTitle from "@/hooks/usePageTitle";
import { getAdminRiderList } from "@/services/adminOverview";

const SUSPEND_EFFECT =
  "They go offline and can't claim new jobs. A delivery they're already carrying can still be finished.";

const columns = [
  { label: "Rider", render: (row) => <NameCell row={row} /> },
  { label: "Verification", render: (row) => <StatusBadge active={row.isVerified}>{row.verification}</StatusBadge> },
  { label: "Status", render: (row) => <StatusBadge active={row.isOnline}>{row.isOnline ? "Online" : "Offline"}</StatusBadge> },
  { label: "Jobs in progress", render: (row) => <CountCell value={row.jobsInProgress} /> },
  {
    label: "Capacity",
    render: (row) => (
      <div>
        <p className="font-semibold tabular-nums">{row.capacity} at once</p>
        {row.ownLimit > row.capacity ? (
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Set to {row.ownLimit}, but the platform limit is {row.capacity}
          </p>
        ) : null}
      </div>
    ),
  },
  { label: "Open complaints", render: (row) => <CountCell value={row.openComplaints} /> },
];

export default function RiderList() {
  usePageTitle("ChopBox Admin | Riders");
  const query = useLiveQuery(getAdminRiderList);

  return (
    <div className="mx-auto max-w-7xl">
      <LivePageHeader
        eyebrow="Fleet"
        title="Riders"
        copy="Every rider on ChopBox, whether they're online, and what they're carrying right now."
        query={query}
      />
      <LoadError query={query} />
      <AdminList query={query} columns={columns} emptyText="No riders have signed up yet." suspendEffect={SUSPEND_EFFECT} />
    </div>
  );
}
