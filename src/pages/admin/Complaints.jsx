import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import AdminActionDialog, { BUTTON, CARD, PRIMARY } from "@/components/admin/AdminActionDialog";
import { LivePageHeader, LoadError, StatusBadge } from "@/components/admin/AdminListUI";
import ContactLine from "@/components/admin/ContactLine";
import useLiveQuery from "@/hooks/useLiveQuery";
import usePageTitle from "@/hooks/usePageTitle";
import { canRun } from "@/lib/adminActions";
import { adminUpdateOrderIssue } from "@/services/api";
import { getOpenComplaints } from "@/services/adminQueues";

const formatDate = (value) => new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
const readable = (value) => String(value ?? "").replace(/_/g, " ").replace(/^./, (letter) => letter.toUpperCase());

const ACTIONS = {
  in_review: { title: "Start review", button: "Start review", fieldLabel: "Note (optional)", copy: "Shows other admins that someone is looking into it.", done: "Complaint is in review." },
  resolved: { title: "Resolve", button: "Resolve", fieldLabel: "What was done", required: true, copy: "Closes the complaint. This doesn't refund the order.", done: "Complaint resolved." },
  rejected: { title: "Reject", button: "Reject", fieldLabel: "Reason", required: true, copy: "Closes the complaint without action.", done: "Complaint rejected." },
};

export default function Complaints() {
  usePageTitle("ChopBox Admin | Complaints");
  const { role } = useOutletContext();
  const query = useLiveQuery(getOpenComplaints);
  const [dialog, setDialog] = useState(null);
  const canUpdate = canRun("updateComplaint", role);

  return (
    <div className="mx-auto max-w-7xl">
      <LivePageHeader eyebrow="Needs attention" title="Open complaints" copy="Problems students reported with an order, oldest first." query={query} />
      <LoadError query={query} />
      {!canUpdate ? (
        <p className={`${CARD} mb-6 text-sm font-semibold`}>Super admins can read and follow up complaints here, but can't close them yet.</p>
      ) : null}
      {query.data?.length === 0 ? <p className={`${CARD} text-sm text-zinc-500 dark:text-zinc-400`}>No open complaints.</p> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {query.data?.map((issue) => (
          <article key={issue.id} className={CARD}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-base font-black tracking-tight">{readable(issue.issue_type)}</p>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{formatDate(issue.created_at)}</p>
              </div>
              <StatusBadge active={issue.status === "open"}>{issue.status === "open" ? "New" : "In review"}</StatusBadge>
            </div>
            {issue.description ? <p className="mt-4 break-words text-sm leading-6">{issue.description}</p> : null}
            <dl className="mt-4 space-y-2 text-sm">
              <ContactLine label="Order" text={issue.order ? `${issue.order.order_code} · ${readable(issue.order.status)}` : "Unknown"} />
              <ContactLine label="Reported by" person={issue.reporter} />
              <ContactLine label="Kitchen" person={issue.vendor} />
              <ContactLine label="Rider" person={issue.rider} />
            </dl>
            {issue.resolution_note ? <p className="mt-4 break-words rounded-2xl bg-zinc-100 px-4 py-3 text-sm dark:bg-zinc-800">{issue.resolution_note}</p> : null}
            {canUpdate ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => setDialog({ issue, status: "resolved" })} className={PRIMARY}>Resolve</button>
                {issue.status === "open" ? <button type="button" onClick={() => setDialog({ issue, status: "in_review" })} className={BUTTON}>Start review</button> : null}
                <button type="button" onClick={() => setDialog({ issue, status: "rejected" })} className={BUTTON}>Reject</button>
              </div>
            ) : null}
          </article>
        ))}
      </div>

      <p className="mt-8 text-sm"><Link to="/admin/dashboard" className="font-black underline underline-offset-4">Back to dashboard</Link></p>

      {dialog ? (
        <AdminActionDialog
          {...ACTIONS[dialog.status]}
          maxLength={500}
          run={(text) => adminUpdateOrderIssue({ issue_id: dialog.issue.id, status: dialog.status, resolution_note: text || null })}
          onClose={() => setDialog(null)}
          onDone={() => {
            setDialog(null);
            query.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
