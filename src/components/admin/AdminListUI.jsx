import { RefreshCw } from "lucide-react";
import SuspensionAction from "@/components/admin/SuspensionAction";

const GREYED = "opacity-50 grayscale";

export function LivePageHeader({ eyebrow, title, copy, query }) {
  return (
    <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.22em] text-zinc-500 dark:text-zinc-400">{eyebrow}</p>
        <h2 className="mt-2 text-4xl font-black tracking-tight">{title}</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">{copy}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          {query.updatedAt ? `Updated ${query.updatedAt.toLocaleTimeString()}` : "Loading..."}
        </p>
        <button
          type="button"
          onClick={query.refresh}
          disabled={query.isLoading}
          className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-black text-zinc-700 shadow-sm transition hover:border-zinc-950 hover:text-zinc-950 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-white dark:hover:text-white"
        >
          <RefreshCw className={`size-3.5 ${query.isLoading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>
    </div>
  );
}

export function LoadError({ query }) {
  if (!query.error) return null;

  return (
    <div
      role="alert"
      className="mb-5 rounded-2xl border-2 border-zinc-950 bg-white px-5 py-4 text-sm font-semibold dark:border-white dark:bg-zinc-900"
    >
      {query.data ? "Couldn't refresh, so these figures may be out of date. " : "Couldn't load this page. "}
      {query.error}
    </div>
  );
}

export function StatusBadge({ active, children }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full border px-3 py-1 text-xs font-black ${
        active
          ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
          : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
      }`}
    >
      {children}
    </span>
  );
}

export function CountCell({ value, note }) {
  return (
    <div>
      <p className={`tabular-nums ${value ? "font-black" : "font-semibold text-zinc-500 dark:text-zinc-400"}`}>{value}</p>
      {note ? <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{note}</p> : null}
    </div>
  );
}

// Table on wide screens, stacked cards on phones. The first column is the name.
// Suspended rows are greyed out, except for the button that lifts the suspension.
export function AdminList({ query, columns, emptyText, suspendEffect }) {
  const rows = query.data;

  if (!rows) {
    if (query.error) return null;
    return (
      <div className="rounded-[2rem] border border-zinc-200 bg-white p-8 text-sm font-semibold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        Loading...
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-[2rem] border border-zinc-200 bg-white p-8 text-sm font-semibold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        {emptyText}
      </div>
    );
  }

  const [nameColumn, ...detailColumns] = columns;

  return (
    <>
      <div className="hidden overflow-x-auto rounded-[1.75rem] border border-zinc-200 bg-white shadow-sm xl:block dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-200 dark:border-zinc-800">
              {columns.map((column) => (
                <th key={column.label} scope="col" className="px-5 py-4 text-xs font-black text-zinc-500 dark:text-zinc-400">
                  {column.label}
                </th>
              ))}
              <th scope="col" className="px-5 py-4"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {rows.map((row) => (
              <tr key={row.id}>
                {columns.map((column) => (
                  <td key={column.label} className={`px-5 py-4 align-top ${row.suspension ? GREYED : ""}`}>{column.render(row)}</td>
                ))}
                <td className="px-5 py-4 text-right align-top">
                  <SuspensionAction row={row} effect={suspendEffect} onChanged={query.refresh} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:hidden">
        {rows.map((row) => (
          <article key={row.id} className="rounded-[1.75rem] border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className={row.suspension ? GREYED : ""}>
              {nameColumn.render(row)}
              <dl className="mt-4 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
                {detailColumns.map((column) => (
                  <div key={column.label} className="flex items-start justify-between gap-4 py-2.5">
                    <dt className="text-zinc-500 dark:text-zinc-400">{column.label}</dt>
                    <dd className="text-right">{column.render(row)}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="mt-4">
              <SuspensionAction row={row} effect={suspendEffect} onChanged={query.refresh} />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

export function NameCell({ row }) {
  return (
    <div className="min-w-0">
      <p className="text-base font-black tracking-tight">{row.name}</p>
      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{row.detail}</p>
      {row.suspension ? (
        <div className="mt-2 max-w-xs text-xs leading-5">
          <StatusBadge active>Suspended</StatusBadge>
          <p className="mt-1.5 break-words font-semibold">{row.suspension.reason}</p>
          <p>By {row.suspension.by}, {row.suspension.at}</p>
        </div>
      ) : null}
    </div>
  );
}
