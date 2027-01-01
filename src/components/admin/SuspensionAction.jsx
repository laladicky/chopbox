import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { liftSuspension, suspendAccount } from "@/services/suspensions";

const MIN_REASON = 3;
const MAX_REASON = 500;

function SuspensionDialog({ row, effect, onClose, onDone }) {
  const dialogRef = useRef(null);
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const isLifting = Boolean(row.suspension);
  const trimmed = reason.trim();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving || trimmed.length < MIN_REASON) return;
    setIsSaving(true);
    setError("");

    try {
      await (isLifting ? liftSuspension : suspendAccount)(row.id, trimmed);
      toast.success(isLifting ? `${row.name} is active again.` : `${row.name} is suspended.`);
      onDone();
    } catch (saveError) {
      setError(saveError.message);
      setIsSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="suspension-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!isSaving) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[1.75rem] border border-zinc-200 bg-white p-6 text-left text-zinc-950 shadow-2xl backdrop:bg-black/60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
    >
      <form onSubmit={handleSubmit}>
        <h3 id="suspension-title" className="text-2xl font-black tracking-tight">
          {isLifting ? "Lift suspension for" : "Suspend"} {row.name}?
        </h3>
        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          {isLifting ? "They can use ChopBox normally again straight away." : effect}
        </p>
        {isLifting ? (
          <p className="mt-3 break-words rounded-2xl bg-zinc-100 px-4 py-3 text-sm dark:bg-zinc-800">
            Suspended for: {row.suspension.reason}
          </p>
        ) : null}
        <label className="mt-5 block text-sm font-black">
          Reason (required)
          <textarea
            autoFocus
            required
            minLength={MIN_REASON}
            maxLength={MAX_REASON}
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="mt-2 w-full resize-none rounded-2xl border border-zinc-300 bg-white px-4 py-3 text-base font-medium outline-none focus:border-zinc-950 focus:ring-4 focus:ring-zinc-950/10 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-white dark:focus:ring-white/10"
          />
        </label>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Only admins see this. It's saved with your name and the time.</p>
        {error ? <p role="alert" className="mt-3 text-sm font-semibold text-red-600 dark:text-red-400">{error}</p> : null}
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="h-11 rounded-full border border-zinc-300 px-5 text-sm font-black transition hover:border-zinc-950 disabled:opacity-60 dark:border-zinc-700 dark:hover:border-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving || trimmed.length < MIN_REASON}
            className="h-11 rounded-full bg-zinc-950 px-5 text-sm font-black text-white transition hover:bg-zinc-700 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-300"
          >
            {isSaving ? "Saving..." : isLifting ? "Lift suspension" : "Suspend"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export default function SuspensionAction({ row, effect, onChanged }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={`${row.suspension ? "Lift suspension for" : "Suspend"} ${row.name}`}
        className="whitespace-nowrap rounded-full border border-zinc-300 px-4 py-2 text-xs font-black text-zinc-700 transition hover:border-zinc-950 hover:text-zinc-950 dark:border-zinc-700 dark:text-zinc-200 dark:hover:border-white dark:hover:text-white"
      >
        {row.suspension ? "Lift suspension" : "Suspend"}
      </button>
      {isOpen ? (
        <SuspensionDialog
          row={row}
          effect={effect}
          onClose={() => setIsOpen(false)}
          onDone={() => {
            setIsOpen(false);
            onChanged();
          }}
        />
      ) : null}
    </>
  );
}
