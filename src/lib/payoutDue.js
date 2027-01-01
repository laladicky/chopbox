// When a payout should be paid. Ghana is on UTC all year, so days are UTC days.
// Vendors are paid on Mondays and riders by the day after. An automatic vendor payout is made on the Monday itself.
const DAY_MS = 24 * 60 * 60 * 1000;

export function payoutDueDate({ beneficiary_role: role, source, requested_at: requestedAt }) {
  const requested = new Date(requestedAt);
  const day = Date.UTC(requested.getUTCFullYear(), requested.getUTCMonth(), requested.getUTCDate());
  if (role === "rider") return new Date(day + DAY_MS);
  if (source === "automatic") return new Date(day);
  return new Date(day + ((8 - requested.getUTCDay()) % 7 || 7) * DAY_MS);
}

// Late once the whole due day has passed and the money still isn't marked paid.
export function isPayoutLate(payout, now = Date.now()) {
  return ["requested", "approved"].includes(payout.status) && now >= payoutDueDate(payout).getTime() + DAY_MS;
}

export const formatDueDate = (payout) =>
  payoutDueDate(payout).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
