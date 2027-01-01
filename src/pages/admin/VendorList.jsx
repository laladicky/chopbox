import { AdminList, CountCell, LivePageHeader, LoadError, NameCell, StatusBadge } from "@/components/admin/AdminListUI";
import useLiveQuery from "@/hooks/useLiveQuery";
import usePageTitle from "@/hooks/usePageTitle";
import { getAdminVendorList } from "@/services/adminOverview";

const SUSPEND_EFFECT =
  "Students will see them greyed out and can't order from them. Orders already in their kitchen can still be finished.";

const columns = [
  { label: "Vendor", render: (row) => <NameCell row={row} /> },
  { label: "Approval", render: (row) => <StatusBadge active={row.isApproved}>{row.approval}</StatusBadge> },
  { label: "Kitchen", render: (row) => <StatusBadge active={row.isOpen}>{row.isOpen ? "Open" : "Closed"}</StatusBadge> },
  { label: "Orders in progress", render: (row) => <CountCell value={row.ordersInProgress} /> },
  {
    label: "Capacity used",
    render: (row) => (
      <div>
        <p className="font-semibold tabular-nums">{row.load} of {row.capacity}</p>
        {row.ownLimit > row.capacity ? (
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Set to {row.ownLimit}, but the platform limit is {row.capacity}
          </p>
        ) : null}
      </div>
    ),
  },
  { label: "Open complaints", render: (row) => <CountCell value={row.openComplaints} /> },
  {
    label: "Payouts waiting",
    render: (row) => (
      <CountCell
        value={row.payoutsWaiting}
        note={row.payoutsWaiting ? `${row.payoutsWaitingMc.toLocaleString()} MC` : null}
      />
    ),
  },
];

export default function VendorList() {
  usePageTitle("ChopBox Admin | Vendors");
  const query = useLiveQuery(getAdminVendorList);

  return (
    <div className="mx-auto max-w-7xl">
      <LivePageHeader
        eyebrow="Marketplace"
        title="Vendors"
        copy="Every kitchen on ChopBox. Capacity counts orders still at the kitchen, not ones already out for delivery."
        query={query}
      />
      <LoadError query={query} />
      <AdminList query={query} columns={columns} emptyText="No vendors have signed up yet." suspendEffect={SUSPEND_EFFECT} />
    </div>
  );
}
