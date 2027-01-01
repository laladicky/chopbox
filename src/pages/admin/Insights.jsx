import { useCallback, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { LivePageHeader, LoadError } from "@/components/admin/AdminListUI";
import { ChartCard, ColumnChart, EmptyChart, RankedBars } from "@/components/admin/InsightCharts";
import useLiveQuery from "@/hooks/useLiveQuery";
import usePageTitle from "@/hooks/usePageTitle";
import { formatDropoffZone } from "@/lib/dropoff";
import { WEEKDAYS, buildInsights, describePeaks, formatHour, hourRange, resolveRange } from "@/lib/insights";
import { describeRange, downloadInsights } from "@/lib/insightsExport";
import { getInsightData } from "@/services/adminInsights";

const PRESETS = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "all", label: "All time" },
  { value: "custom", label: "Custom" },
];
const SMALL_SAMPLE = 100;
const fieldClass =
  "h-10 rounded-full border border-zinc-300 bg-white px-4 text-sm font-semibold dark:border-zinc-700 dark:bg-zinc-900 dark:[color-scheme:dark]";

const count = (value, noun) => `${value.toLocaleString()} ${noun}${value === 1 ? "" : "s"}`;
const mc = (value) => `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} MC`;

function Filters({ filters, onChange }) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <div role="group" aria-label="Date range" className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            aria-pressed={filters.preset === preset.value}
            onClick={() => onChange({ preset: preset.value })}
            className={`h-10 rounded-full border px-4 text-xs font-black transition ${
              filters.preset === preset.value
                ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                : "border-zinc-300 bg-white text-zinc-600 hover:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-white"
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>
      {filters.preset === "custom" ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input type="date" aria-label="From" value={filters.from} max={filters.to || undefined} onChange={(event) => onChange({ from: event.target.value })} className={fieldClass} />
          <span>to</span>
          <input type="date" aria-label="To" value={filters.to} min={filters.from || undefined} onChange={(event) => onChange({ to: event.target.value })} className={fieldClass} />
        </div>
      ) : null}
      <label className="flex h-10 items-center gap-2 text-sm font-bold">
        <input
          type="checkbox"
          checked={filters.deliveredOnly}
          onChange={(event) => onChange({ deliveredOnly: event.target.checked })}
          className="size-4 accent-zinc-950 dark:accent-white"
        />
        Delivered orders only
      </label>
    </div>
  );
}

function Charts({ insights }) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <ChartCard title="Orders by time of day" copy="When orders are placed, Ghana time.">
        <ColumnChart
          axisName="Time"
          summary={describePeaks(insights.byHour, hourRange, "hours")}
          items={insights.byHour.map((value, hour) => ({ label: hourRange(hour), tick: hour % 6 === 0 ? formatHour(hour) : "", value }))}
        />
      </ChartCard>
      <ChartCard title="Orders by day of the week" copy="All the weeks in this range added together.">
        <ColumnChart
          axisName="Day"
          summary={describePeaks(insights.byDay, (day) => WEEKDAYS[day], "days")}
          items={insights.byDay.map((value, day) => ({ label: WEEKDAYS[day], tick: WEEKDAYS[day].slice(0, 3), value }))}
        />
      </ChartCard>
      <ChartCard title="Most active vendors" copy="By number of orders received.">
        {insights.vendorsByOrders.length ? (
          <RankedBars items={insights.vendorsByOrders.map((vendor) => ({
            id: vendor.id, name: vendor.name, value: vendor.orders, text: count(vendor.orders, "order"), detail: `Busiest time ${hourRange(vendor.busiestHour)}`,
          }))} />
        ) : <EmptyChart>No vendor orders in this range.</EmptyChart>}
      </ChartCard>
      <ChartCard title="Top-earning vendors" copy="Sales from delivered orders, with ChopBox's fee from them.">
        {insights.vendorsBySales.length ? (
          <RankedBars items={insights.vendorsBySales.map((vendor) => ({
            id: vendor.id, name: vendor.name, value: vendor.sales, text: mc(vendor.sales), detail: `${mc(vendor.fees)} ChopBox fee`,
          }))} />
        ) : <EmptyChart>No delivered orders in this range.</EmptyChart>}
      </ChartCard>
      <ChartCard title="Where orders go" copy="By hall or drop-off point. Rooms and student names are never shown.">
        {insights.locations.length ? (
          <RankedBars items={insights.locations.map((place) => ({
            id: place.id, name: place.name, value: place.orders, text: count(place.orders, "order"), detail: formatDropoffZone(place.zone),
          }))} />
        ) : <EmptyChart>No drop-off points recorded in this range.</EmptyChart>}
        {insights.withoutLocation && insights.locations.length ? (
          <p className="mt-5 text-xs text-zinc-500 dark:text-zinc-400">
            {count(insights.withoutLocation, "order")} without a recorded drop-off point left out.
          </p>
        ) : null}
      </ChartCard>
      <ChartCard title="Most active riders" copy="By deliveries completed.">
        {insights.riders.length ? (
          <RankedBars items={insights.riders.map((rider) => ({
            id: rider.id, name: rider.name, value: rider.deliveries, text: count(rider.deliveries, "delivery").replace("deliverys", "deliveries"),
          }))} />
        ) : <EmptyChart>No deliveries by a ChopBox rider in this range.</EmptyChart>}
      </ChartCard>
    </div>
  );
}

export default function Insights() {
  usePageTitle("ChopBox Admin | Insights");
  const [filters, setFilters] = useState({ preset: "all", from: "", to: "", deliveredOnly: false });
  const { preset, from, to, deliveredOnly } = filters;
  const rangeKey = `${preset}|${from}|${to}`;

  const load = useCallback(async () => ({
    rangeKey,
    ...(await getInsightData(resolveRange({ preset, from, to }))),
  }), [rangeKey, preset, from, to]);
  const query = useLiveQuery(load);
  // Never show one range's figures under another range's label.
  const data = query.data?.rangeKey === rangeKey ? query.data : null;

  const insights = useMemo(() => data && buildInsights(
    deliveredOnly ? data.orders.filter((order) => order.status === "delivered") : data.orders,
    data.names,
  ), [data, deliveredOnly]);

  const [isExporting, setIsExporting] = useState(false);

  async function handleExport() {
    setIsExporting(true);
    try {
      await downloadInsights(insights, { rangeLabel: describeRange(filters), deliveredOnly, exportedAt: new Date() });
    } catch {
      toast.error("Couldn't create the Excel file. Please try again.");
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl">
      <LivePageHeader eyebrow="Marketing" title="Insights" copy="Who's busy, when students order, and where the food goes." query={query} />
      <Filters filters={filters} onChange={(change) => setFilters((current) => ({ ...current, ...change }))} />
      <LoadError query={{ ...query, data }} />

      {insights?.total ? (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold">
              {count(insights.total, "order")} from {count(insights.students, "student")}, {insights.delivered.toLocaleString()} delivered.
              {insights.total < SMALL_SAMPLE ? " That's too few to base marketing decisions on yet." : ""}
            </p>
            <button
              type="button"
              onClick={handleExport}
              disabled={isExporting}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-zinc-950 px-4 text-sm font-black text-white transition hover:bg-zinc-700 disabled:opacity-60 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-300"
            >
              <Download className="size-4" />
              {isExporting ? "Exporting..." : "Export to Excel"}
            </button>
          </div>
          <Charts insights={insights} />
        </>
      ) : null}
      {insights && !insights.total ? <EmptyChart>No orders in this range. Try a longer one.</EmptyChart> : null}
      {!insights && !query.error ? <EmptyChart>Loading...</EmptyChart> : null}
    </div>
  );
}
