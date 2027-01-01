import { useState } from "react";

export function ChartCard({ title, copy, children }) {
  return (
    <section className="rounded-[1.75rem] border border-zinc-200 bg-white p-5 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="text-lg font-black tracking-tight">{title}</h3>
      {copy ? <p className="mt-1 text-sm leading-6 text-zinc-500 dark:text-zinc-400">{copy}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function EmptyChart({ children }) {
  return (
    <p className="rounded-2xl border border-dashed border-zinc-300 px-4 py-8 text-center text-sm font-semibold text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
      {children}
    </p>
  );
}

// Columns for an ordered axis (hours, weekdays). items: [{ label, tick, value }]
export function ColumnChart({ items, axisName, summary }) {
  const [active, setActive] = useState(null);
  const max = Math.max(...items.map((item) => item.value), 1);
  const peak = items.findIndex((item) => item.value === max);
  const shown = items[active ?? peak];

  return (
    <div>
      <dl className="mb-5 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-zinc-500 dark:text-zinc-400">Busiest</dt>
          <dd className="font-black">{summary.busiest}</dd>
        </div>
        <div>
          <dt className="text-zinc-500 dark:text-zinc-400">Quietest</dt>
          <dd className="font-black">{summary.quietest}</dd>
        </div>
      </dl>

      <p aria-hidden="true" className="mb-2 text-right text-xs font-semibold text-zinc-600 tabular-nums dark:text-zinc-300">
        {shown.label}: {shown.value} {shown.value === 1 ? "order" : "orders"}
      </p>
      <div aria-hidden="true" onMouseLeave={() => setActive(null)}>
        <div className="flex h-40 border-b border-zinc-300 dark:border-zinc-700">
          {items.map((item, index) => (
            <div
              key={item.label}
              onMouseEnter={() => setActive(index)}
              onClick={() => setActive(index)}
              className="flex h-full flex-1 items-end justify-center px-px"
            >
              <div
                style={{ height: `${(item.value / max) * 100}%` }}
                className={`w-full max-w-10 rounded-t ${
                  index === (active ?? peak) ? "bg-zinc-950 dark:bg-white" : "bg-zinc-400 dark:bg-zinc-500"
                }`}
              />
            </div>
          ))}
        </div>
        <div className="mt-2 flex">
          {items.map((item) => (
            <span key={item.label} className="flex w-0 flex-1 justify-center whitespace-nowrap text-[11px] text-zinc-500 dark:text-zinc-400">
              {item.tick}
            </span>
          ))}
        </div>
      </div>

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-bold text-zinc-600 dark:text-zinc-300">Show as a table</summary>
        <table className="mt-3 w-full text-left">
          <thead>
            <tr className="text-xs text-zinc-500 dark:text-zinc-400">
              <th scope="col" className="py-1.5">{axisName}</th>
              <th scope="col" className="py-1.5 text-right">Orders</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {items.map((item) => (
              <tr key={item.label}>
                <td className="py-1.5">{item.label}</td>
                <td className="py-1.5 text-right tabular-nums">{item.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

// Ranked bars with every value written out. items: [{ id, name, value, text, detail }]
export function RankedBars({ items, limit = 10 }) {
  const [showAll, setShowAll] = useState(false);
  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <>
      <ol className="space-y-4">
        {(showAll ? items : items.slice(0, limit)).map((item) => (
          <li key={item.id}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="min-w-0 font-bold">{item.name}</span>
              <span className="shrink-0 font-black tabular-nums">{item.text}</span>
            </div>
            <div aria-hidden="true" className="mt-1.5 h-2.5">
              <div
                style={{ width: `${(item.value / max) * 100}%` }}
                className="h-full min-w-1 rounded-r bg-zinc-950 dark:bg-white"
              />
            </div>
            {item.detail ? <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{item.detail}</p> : null}
          </li>
        ))}
      </ol>
      {items.length > limit ? (
        <button type="button" onClick={() => setShowAll(!showAll)} className="mt-5 text-sm font-black underline underline-offset-4">
          {showAll ? `Show top ${limit}` : `Show all ${items.length}`}
        </button>
      ) : null}
    </>
  );
}
