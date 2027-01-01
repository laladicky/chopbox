import { AdminList, CountCell, LivePageHeader, LoadError, NameCell } from "@/components/admin/AdminListUI";
import useLiveQuery from "@/hooks/useLiveQuery";
import usePageTitle from "@/hooks/usePageTitle";
import { getAdminStudentList } from "@/services/adminOverview";

const SUSPEND_EFFECT =
  "They can't place new orders. They can still sign in, see their wallet, and get refunds. Orders already placed carry on.";

const columns = [
  { label: "Student", render: (row) => <NameCell row={row} /> },
  { label: "Joined", render: (row) => <p className="font-semibold">{row.joined}</p> },
  { label: "Orders in progress", render: (row) => <CountCell value={row.ordersInProgress} /> },
  { label: "Open complaints they raised", render: (row) => <CountCell value={row.openComplaints} /> },
];

export default function StudentList() {
  usePageTitle("ChopBox Admin | Students");
  const query = useLiveQuery(getAdminStudentList);

  return (
    <div className="mx-auto max-w-7xl">
      <LivePageHeader
        eyebrow="Community"
        title="Students"
        copy="Every student on ChopBox. Suspending one stops new orders but never locks their Meal Credits."
        query={query}
      />
      <LoadError query={query} />
      <AdminList query={query} columns={columns} emptyText="No students have signed up yet." suspendEffect={SUSPEND_EFFECT} />
    </div>
  );
}
