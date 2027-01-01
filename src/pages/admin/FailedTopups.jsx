import { Link } from "react-router-dom";
import { CARD } from "@/components/admin/AdminActionDialog";
import { LivePageHeader, LoadError } from "@/components/admin/AdminListUI";
import ContactLine from "@/components/admin/ContactLine";
import useLiveQuery from "@/hooks/useLiveQuery";
import usePageTitle from "@/hooks/usePageTitle";
import { getFailedTopups } from "@/services/adminQueues";

const formatDate = (value) => new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

function reasonFor({ metadata }) {
  if (metadata?.expired_reason) return metadata.expired_reason;
  if (metadata?.rejected_by_profile_id) return `Rejected by an admin${metadata.admin_note ? `: ${metadata.admin_note}` : "."}`;
  return metadata?.paystack_verification_status ? `Paystack says: ${metadata.paystack_verification_status}` : "No reason recorded.";
}

export default function FailedTopups() {
  usePageTitle("ChopBox Admin | Failed top-ups");
  const query = useLiveQuery(getFailedTopups);

  return (
    <div className="mx-auto max-w-7xl">
      <LivePageHeader
        eyebrow="Money"
        title="Failed top-ups"
        copy="No Meal Credits were added for these. If a student says they paid, look up the reference in Paystack."
        query={query}
      />
      <LoadError query={query} />
      {query.data?.length === 0 ? <p className={`${CARD} text-sm text-zinc-500 dark:text-zinc-400`}>No failed top-ups.</p> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {query.data?.map((topup) => (
          <article key={topup.id} className={CARD}>
            <p className="text-3xl font-black tracking-tight tabular-nums">GHS {Number(topup.gross_amount_ghs).toFixed(2)}</p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{formatDate(topup.created_at)}</p>
            <p className="mt-3 break-words text-sm font-semibold">{reasonFor(topup)}</p>
            <dl className="mt-4 space-y-2 text-sm">
              <ContactLine label="Student" person={topup.person} />
              <ContactLine label="Reference" text={<span className="break-all">{topup.external_reference ?? "None"}</span>} />
            </dl>
          </article>
        ))}
      </div>

      <p className="mt-8 text-sm"><Link to="/admin/dashboard" className="font-black underline underline-offset-4">Back to dashboard</Link></p>
    </div>
  );
}
