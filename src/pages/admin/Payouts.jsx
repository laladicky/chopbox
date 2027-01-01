import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { LivePageHeader, LoadError, StatusBadge } from "@/components/admin/AdminListUI";
import useLiveQuery from "@/hooks/useLiveQuery";
import usePageTitle from "@/hooks/usePageTitle";
import { adminApprovePayout, adminMarkPayoutPaid, adminPayoutAction, adminRejectPayout } from "@/services/api";
import { getAdminPayouts } from "@/services/payouts";

const loadPreview = () => adminPayoutAction("preview");
const CARD = "rounded-[1.75rem] border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900";
const BUTTON = "h-10 whitespace-nowrap rounded-full border border-zinc-300 px-4 text-xs font-black transition hover:border-zinc-950 disabled:opacity-60 dark:border-zinc-700 dark:hover:border-white";
const PRIMARY = "h-10 whitespace-nowrap rounded-full bg-zinc-950 px-4 text-xs font-black text-white transition hover:bg-zinc-700 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-300";
const DECISIONS = { pay: "Would be paid", hold: "Would be held for you", roll_over: "Rolls over" };

const formatMc = (value) => `${Number(value ?? 0).toFixed(2)} MC`;
const formatDate = (value) => (value ? new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "");
const nameOf = (payout) => payout.person?.business_name || payout.person?.full_name || "Unnamed";
const isWithPaystack = (payout) => ["sending", "pending"].includes(payout.transfer_status);

function statusText(payout) {
  if (isWithPaystack(payout)) return "Waiting on Paystack";
  if (payout.transfer_status === "failed" && payout.status === "approved") return "Paystack failed: pay by hand";
  if (payout.status === "approved") return "Approved: pay by hand";
  if (payout.hold_reasons.length > 0) return "Held for you";
  return payout.source === "automatic" ? "Ready to send" : "Requested";
}

const ACTIONS = {
  approve: {
    title: "Approve", button: "Approve", fieldLabel: "Note (optional)",
    copy: "This sends no money. Once approved, pay it by mobile money yourself, then mark it paid.",
    run: (id, text) => adminApprovePayout({ payout_request_id: id, admin_note: text || null }),
    done: "Payout approved. Pay it, then mark it paid.",
  },
  paid: {
    title: "Mark paid", button: "Mark paid", fieldLabel: "Payment reference", required: true,
    copy: "Only do this after the money has been sent. It can't be undone.",
    run: (id, text) => adminMarkPayoutPaid({ payout_request_id: id, payout_reference: text }),
    done: "Payout marked paid.",
  },
  reject: {
    title: "Reject", button: "Reject payout", fieldLabel: "Reason", required: true,
    copy: "The money goes back to their balance and is looked at again in the next payout run.",
    run: (id, text) => adminRejectPayout({ payout_request_id: id, admin_note: text }),
    done: "Payout rejected.",
  },
};

function ActionDialog({ payout, action, onClose, onDone }) {
  const dialogRef = useRef(null);
  const [text, setText] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const config = ACTIONS[action];

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setError("");
    try {
      await config.run(payout.id, text.trim());
      toast.success(config.done);
      onDone();
    } catch (saveError) {
      setError(saveError.message);
      setIsSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="payout-action-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!isSaving) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[1.75rem] border border-zinc-200 bg-white p-6 text-left text-zinc-950 shadow-2xl backdrop:bg-black/60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
    >
      <form onSubmit={handleSubmit}>
        <h3 id="payout-action-title" className="text-2xl font-black tracking-tight">
          {config.title}: {formatMc(payout.total_amount_mc)} to {nameOf(payout)}
        </h3>
        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{config.copy}</p>
        {payout.hold_reasons.length > 0 ? (
          <p className="mt-3 rounded-2xl bg-zinc-100 px-4 py-3 text-sm dark:bg-zinc-800">Held because: {payout.hold_reasons.join(". ")}</p>
        ) : null}
        <label className="mt-5 block text-sm font-black">
          {config.fieldLabel}
          <input
            autoFocus
            required={Boolean(config.required)}
            maxLength={200}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="mt-2 h-12 w-full rounded-2xl border border-zinc-300 bg-white px-4 text-base font-medium outline-none focus:border-zinc-950 focus:ring-4 focus:ring-zinc-950/10 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-white dark:focus:ring-white/10"
          />
        </label>
        {error ? <p role="alert" className="mt-3 text-sm font-semibold text-red-600 dark:text-red-400">{error}</p> : null}
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} disabled={isSaving} className={BUTTON}>Cancel</button>
          <button type="submit" disabled={isSaving || (config.required && !text.trim())} className={PRIMARY}>
            {isSaving ? "Saving..." : config.button}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function PayoutCard({ payout, onAction, onCheck }) {
  const withPaystack = isWithPaystack(payout);
  return (
    <article className={CARD}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-black tracking-tight">{nameOf(payout)}</p>
          <p className="mt-0.5 text-xs capitalize text-zinc-500 dark:text-zinc-400">
            {payout.beneficiary_role} · {payout.source} · {formatDate(payout.requested_at)}
          </p>
        </div>
        <StatusBadge active={!withPaystack}>{statusText(payout)}</StatusBadge>
      </div>
      <p className="mt-4 text-3xl font-black tracking-tight tabular-nums">{formatMc(payout.total_amount_mc)}</p>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
        {payout.person?.momo_number ? `${payout.person.momo_network} ${payout.person.momo_number}` : "No mobile money number saved"}
      </p>
      {payout.hold_reasons.length > 0 ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm font-semibold">
          {payout.hold_reasons.map((reason) => <li key={reason}>{reason}</li>)}
        </ul>
      ) : null}
      {payout.admin_note ? <p className="mt-3 break-words text-sm text-zinc-500 dark:text-zinc-400">{payout.admin_note}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {withPaystack ? <button type="button" onClick={onCheck} className={BUTTON}>Check with Paystack</button> : null}
        {!withPaystack && payout.status === "requested" ? <button type="button" onClick={() => onAction(payout, "approve")} className={PRIMARY}>Approve</button> : null}
        {!withPaystack && payout.status === "approved" ? <button type="button" onClick={() => onAction(payout, "paid")} className={PRIMARY}>Mark paid</button> : null}
        {!withPaystack ? <button type="button" onClick={() => onAction(payout, "reject")} className={BUTTON}>Reject</button> : null}
      </div>
    </article>
  );
}

function PreviewList({ title, rows }) {
  return (
    <div className={CARD}>
      <h4 className="font-black">{title}</h4>
      {rows.length === 0 ? <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">Nobody is due anything.</p> : null}
      <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {rows.map((row) => (
          <li key={row.profile_id} className="flex items-start justify-between gap-4 py-3 text-sm">
            <div>
              <p className="font-black">{row.name}</p>
              <p className="text-zinc-500 dark:text-zinc-400">{[DECISIONS[row.decision], ...row.reasons].join(". ")}</p>
            </div>
            <p className="shrink-0 font-black tabular-nums">{formatMc(row.amount_mc)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Payouts() {
  usePageTitle("ChopBox Admin | Payouts");
  const query = useLiveQuery(getAdminPayouts);
  const preview = useLiveQuery(loadPreview);
  const [dialog, setDialog] = useState(null);

  async function handleCheck() {
    try {
      await adminPayoutAction("check");
      toast.success("Checked with Paystack.");
      query.refresh();
    } catch (error) {
      toast.error(error.message);
    }
  }

  return (
    <div className="mx-auto max-w-7xl">
      <LivePageHeader
        eyebrow="Money"
        title="Payouts"
        copy="Approve, pay and close the payouts that need a person."
        query={query}
      />
      <LoadError query={query} />

      {preview.data ? (
        <p className={`${CARD} mb-6 text-sm font-semibold`}>
          Automatic payouts are {preview.data.enabled ? "on" : "off"}.
          {preview.data.paystack_mode === "test" ? " Paystack is in test mode, so no real money would move." : ""}
          {preview.data.paystack_mode === "missing" ? " Paystack isn't set up." : ""}
        </p>
      ) : null}

      <h3 className="mb-3 text-xl font-black tracking-tight">Needs attention</h3>
      {query.data?.open.length === 0 ? <p className={`${CARD} text-sm text-zinc-500 dark:text-zinc-400`}>No open payouts.</p> : null}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {query.data?.open.map((payout) => (
          <PayoutCard key={payout.id} payout={payout} onCheck={handleCheck} onAction={(item, action) => setDialog({ payout: item, action })} />
        ))}
      </div>

      <h3 className="mb-3 mt-9 text-xl font-black tracking-tight">If a run happened now</h3>
      {preview.error ? <p role="alert" className={`${CARD} text-sm font-semibold`}>Couldn't load the preview. {preview.error}</p> : null}
      {preview.data ? (
        <div className="grid gap-4 md:grid-cols-2">
          <PreviewList title="Vendors, last full week" rows={preview.data.vendor} />
          <PreviewList title="Riders, today" rows={preview.data.rider} />
        </div>
      ) : null}

      <h3 className="mb-3 mt-9 text-xl font-black tracking-tight">Recently paid</h3>
      {query.data?.recent.length === 0 ? <p className={`${CARD} text-sm text-zinc-500 dark:text-zinc-400`}>Nothing has been paid yet.</p> : null}
      {query.data?.recent.length > 0 ? (
        <ul className={`${CARD} divide-y divide-zinc-100 dark:divide-zinc-800`}>
          {query.data.recent.map((payout) => (
            <li key={payout.id} className="flex items-start justify-between gap-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-black">{nameOf(payout)}</p>
                <p className="break-all text-zinc-500 dark:text-zinc-400">{formatDate(payout.paid_at)} · {payout.payout_reference}</p>
              </div>
              <p className="shrink-0 font-black tabular-nums">{formatMc(payout.total_amount_mc)}</p>
            </li>
          ))}
        </ul>
      ) : null}

      {dialog ? (
        <ActionDialog
          {...dialog}
          onClose={() => setDialog(null)}
          onDone={() => {
            setDialog(null);
            query.refresh();
            preview.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
