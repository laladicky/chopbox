import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export const CARD = "rounded-[1.75rem] border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900";
export const BUTTON = "h-10 whitespace-nowrap rounded-full border border-zinc-300 px-4 text-xs font-black transition hover:border-zinc-950 disabled:opacity-60 dark:border-zinc-700 dark:hover:border-white";
export const PRIMARY = "h-10 whitespace-nowrap rounded-full bg-zinc-950 px-4 text-xs font-black text-white transition hover:bg-zinc-700 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-300";

// Confirms one admin action, with a note field. `run(text)` does the work and throws on failure.
export default function AdminActionDialog({ title, copy, extra, button, fieldLabel, required, maxLength = 200, run, done, onClose, onDone }) {
  const dialogRef = useRef(null);
  const [text, setText] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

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
      await run(text.trim());
      toast.success(done);
      onDone();
    } catch (saveError) {
      setError(saveError.message);
      setIsSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="admin-action-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!isSaving) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[1.75rem] border border-zinc-200 bg-white p-6 text-left text-zinc-950 shadow-2xl backdrop:bg-black/60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
    >
      <form onSubmit={handleSubmit}>
        <h3 id="admin-action-title" className="text-2xl font-black tracking-tight">{title}</h3>
        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{copy}</p>
        {extra ? <p className="mt-3 rounded-2xl bg-zinc-100 px-4 py-3 text-sm dark:bg-zinc-800">{extra}</p> : null}
        <label className="mt-5 block text-sm font-black">
          {fieldLabel}
          <input
            autoFocus
            required={Boolean(required)}
            maxLength={maxLength}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="mt-2 h-12 w-full rounded-2xl border border-zinc-300 bg-white px-4 text-base font-medium outline-none focus:border-zinc-950 focus:ring-4 focus:ring-zinc-950/10 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-white dark:focus:ring-white/10"
          />
        </label>
        {error ? <p role="alert" className="mt-3 text-sm font-semibold text-red-600 dark:text-red-400">{error}</p> : null}
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} disabled={isSaving} className={BUTTON}>Go back</button>
          <button type="submit" disabled={isSaving || (required && !text.trim())} className={PRIMARY}>
            {isSaving ? "Saving..." : button}
          </button>
        </div>
      </form>
    </dialog>
  );
}
