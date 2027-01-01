// Pure aggregation for the admin Insights page. Ghana is on UTC all year, so UTC parts are local time.
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAY_MS = 86400000;

export function formatHour(hour) {
  const h = hour % 24;
  return `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
}

export function hourRange(hour) {
  return `${formatHour(hour)}–${formatHour(hour + 1)}`;
}

// Turns a preset or a pair of yyyy-mm-dd dates (inclusive) into query bounds.
export function resolveRange({ preset, from, to }, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  if (preset === "custom") {
    return {
      start: from ? new Date(`${from}T00:00:00Z`).toISOString() : null,
      end: to ? new Date(Date.parse(`${to}T00:00:00Z`) + DAY_MS).toISOString() : null,
    };
  }

  if (preset === "all") return { start: null, end: null };
  return { start: new Date(today - (Number(preset) - 1) * DAY_MS).toISOString(), end: null };
}

function indexOfMax(counts) {
  return counts.indexOf(Math.max(...counts));
}

function group(orders, getKey, create, add) {
  const groups = new Map();
  for (const order of orders) {
    const key = getKey(order);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, create(key, order));
    add(groups.get(key), order);
  }
  return [...groups.values()];
}

const byValue = (key) => (left, right) => right[key] - left[key] || left.name.localeCompare(right.name);

export function buildInsights(orders, names) {
  const nameOf = (id, fallback) => names.get(id) || fallback;
  const byHour = Array(24).fill(0);
  const byDay = Array(7).fill(0);

  for (const order of orders) {
    const placed = new Date(order.placed_at);
    byHour[placed.getUTCHours()] += 1;
    byDay[(placed.getUTCDay() + 6) % 7] += 1;
  }

  const vendors = group(
    orders,
    (order) => order.vendor_profile_id,
    (id) => ({ id, name: nameOf(id, "Unnamed kitchen"), orders: 0, sales: 0, fees: 0, hours: Array(24).fill(0) }),
    (vendor, order) => {
      vendor.orders += 1;
      vendor.hours[new Date(order.placed_at).getUTCHours()] += 1;
      // Money only counts once the food has been delivered.
      if (order.status === "delivered") {
        vendor.fees += Number(order.platform_fee_amount ?? 0);
        vendor.sales += Number(order.vendor_net_amount ?? 0) + Number(order.platform_fee_amount ?? 0);
      }
    },
  ).map(({ hours, ...vendor }) => ({ ...vendor, busiestHour: indexOfMax(hours) }));

  const riders = group(
    orders.filter((order) => order.status === "delivered"),
    (order) => order.rider_profile_id,
    (id) => ({ id, name: nameOf(id, "Unnamed rider"), deliveries: 0 }),
    (rider) => { rider.deliveries += 1; },
  );

  const locations = group(
    orders,
    (order) => order.dropoff_location_name,
    (name, order) => ({ id: name, name, zone: order.dropoff_zone, orders: 0 }),
    (location) => { location.orders += 1; },
  );

  return {
    total: orders.length,
    delivered: orders.filter((order) => order.status === "delivered").length,
    students: new Set(orders.map((order) => order.student_profile_id).filter(Boolean)).size,
    byHour,
    byDay,
    vendorsByOrders: [...vendors].sort(byValue("orders")),
    vendorsBySales: vendors.filter((vendor) => vendor.sales > 0).sort(byValue("sales")),
    riders: riders.sort(byValue("deliveries")),
    locations: locations.sort(byValue("orders")),
    withoutLocation: orders.filter((order) => !order.dropoff_location_name).length,
  };
}

function joinTies(labels, noun) {
  return labels.length <= 3 ? labels.join(", ") : `${labels.length} ${noun} tied`;
}

// Describes the peak and the quietest slots, including ties and empty slots.
export function describePeaks(counts, label, noun) {
  const max = Math.max(...counts);
  const min = Math.min(...counts);
  const at = (value) => counts.flatMap((count, index) => (count === value ? [label(index)] : []));
  const plural = (count) => `${count} ${count === 1 ? "order" : "orders"}`;

  if (max === min) return { busiest: "No clear peak", quietest: "No clear quiet time" };
  return {
    busiest: `${joinTies(at(max), noun)} (${plural(max)}${at(max).length > 1 ? " each" : ""})`,
    quietest: min === 0
      ? `${at(0).length <= 3 ? at(0).join(", ") : `${at(0).length} ${noun}`} with no orders`
      : `${joinTies(at(min), noun)} (${plural(min)}${at(min).length > 1 ? " each" : ""})`,
  };
}
