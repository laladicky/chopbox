import { formatDropoffZone } from "./dropoff.js";
import { WEEKDAYS, hourRange } from "./insights.js";

function sheet(name, headers, rows, widths) {
  return {
    sheet: name,
    data: [headers.map((value) => ({ value, fontWeight: "bold" })), ...rows.map((row) => row.map((value) => ({ value })))],
    columns: widths.map((width) => ({ width })),
    stickyRowsCount: 1,
  };
}

// One sheet per chart, plus a summary recording which filters were on.
export function buildInsightSheets(insights, { rangeLabel, deliveredOnly, exportedAt }) {
  return [
    sheet("Summary", ["ChopBox insights", ""], [
      ["Date range", rangeLabel],
      ["Orders included", deliveredOnly ? "Delivered only" : "All orders"],
      ["Orders", insights.total],
      ["Delivered", insights.delivered],
      ["Students who ordered", insights.students],
      ["Orders without a drop-off point", insights.withoutLocation],
      ["Exported", `${exportedAt.toISOString().slice(0, 16).replace("T", " ")} Ghana time`],
    ], [32, 32]),
    sheet("Orders by hour", ["Time (Ghana)", "Orders"], insights.byHour.map((value, hour) => [hourRange(hour), value]), [18, 10]),
    sheet("Orders by day", ["Day", "Orders"], insights.byDay.map((value, day) => [WEEKDAYS[day], value]), [18, 10]),
    sheet("Active vendors", ["Vendor", "Orders", "Busiest time"],
      insights.vendorsByOrders.map((vendor) => [vendor.name, vendor.orders, hourRange(vendor.busiestHour)]), [32, 10, 16]),
    sheet("Vendor earnings", ["Vendor", "Delivered sales (MC)", "ChopBox fee (MC)"],
      insights.vendorsBySales.map((vendor) => [vendor.name, Number(vendor.sales.toFixed(2)), Number(vendor.fees.toFixed(2))]), [32, 22, 20]),
    sheet("Locations", ["Hall or drop-off point", "Area", "Orders"],
      insights.locations.map((place) => [place.name, formatDropoffZone(place.zone), place.orders]), [36, 20, 10]),
    sheet("Riders", ["Rider", "Deliveries"], insights.riders.map((rider) => [rider.name, rider.deliveries]), [32, 12]),
  ];
}

export function describeRange({ preset, from, to }) {
  if (preset === "all") return "All time";
  if (preset !== "custom") return `Last ${preset} days`;
  if (!from && !to) return "All time";
  return `${from || "Start"} to ${to || "today"}`;
}

export async function downloadInsights(insights, options) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const range = options.rangeLabel.toLowerCase().replaceAll(" ", "-");
  const date = options.exportedAt.toISOString().slice(0, 10);
  await writeExcelFile(buildInsightSheets(insights, options)).toFile(`chopbox-insights-${range}-${date}.xlsx`);
}
