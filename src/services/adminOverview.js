// Read-only queries behind the admin dashboard and the Vendors / Riders / Students lists.
// Nothing in this file writes to the database.
import { isPayoutLate } from "../lib/payoutDue.js";
import { supabase } from "../lib/supabase.js";
import { isAdminDelayedOrder } from "./api.js";

const PAGE_SIZE = 1000;
const FINISHED_ORDER_STATUSES = ["delivered", "cancelled", "rejected", "delivery_failed", "refunded"];
export const FINISHED_EXCEPT_FAILED = FINISHED_ORDER_STATUSES.filter((status) => status !== "delivery_failed");
export const OPEN_ISSUE_STATUSES = ["open", "in_review"];

// Same statuses the backend counts against each limit (place_order / rider batching).
const VENDOR_LOAD_STATUSES = new Set(["placed", "accepted", "preparing", "ready_for_pickup", "rider_assigned"]);
const RIDER_LOAD_STATUSES = new Set(["rider_assigned", "picked_up", "in_transit"]);

export function assertOk(result, label) {
  if (result.error) {
    throw new Error(result.error.message || `Unable to load ${label}.`);
  }
}

// The API returns at most 1,000 rows per request, so page until everything is read.
export async function fetchAll(label, buildQuery) {
  const rows = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const result = await buildQuery().range(from, from + PAGE_SIZE - 1);
    assertOk(result, label);
    rows.push(...(result.data ?? []));
    if ((result.data ?? []).length < PAGE_SIZE) return rows;
  }
}

async function fetchCount(label, table, column, applyFilters) {
  const result = await applyFilters(supabase.from(table).select(column, { count: "exact", head: true }));
  assertOk(result, label);
  if (result.count == null) throw new Error(`Unable to count ${label}.`);
  return result.count;
}

function fetchOrdersInProgress() {
  return fetchAll("orders in progress", () =>
    supabase
      .from("orders")
      .select("id, student_profile_id, vendor_profile_id, rider_profile_id, status, scheduled_for, placed_at, accepted_at, ready_at, picked_up_at")
      .not("status", "in", `(${FINISHED_ORDER_STATUSES.join(",")})`)
      .order("id"),
  );
}

function fetchOpenIssues() {
  return fetchAll("open complaints", () =>
    supabase
      .from("order_issues")
      .select("id, reported_by_profile_id, vendor_profile_id, rider_profile_id")
      .in("status", OPEN_ISSUE_STATUSES)
      .order("id"),
  );
}

// Active suspensions by account, with who did it, when and why.
async function fetchSuspensions() {
  const rows = await fetchAll("suspensions", () =>
    supabase
      .from("account_suspensions")
      .select("profile_id, reason, suspended_at, admin:profiles!account_suspensions_suspended_by_fkey(full_name, business_name, username)")
      .is("lifted_at", null)
      .order("profile_id"),
  );

  return new Map(
    rows.map((row) => [
      row.profile_id,
      {
        reason: row.reason,
        by: row.admin?.full_name || row.admin?.business_name || row.admin?.username || "an admin",
        at: new Date(row.suspended_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }),
      },
    ]),
  );
}

async function fetchLimits() {
  const result = await supabase.from("operational_settings").select("setting_key, value_integer");
  assertOk(result, "capacity settings");

  const byKey = new Map((result.data ?? []).map((row) => [row.setting_key, row.value_integer]));
  return {
    vendor: Number(byKey.get("max_orders_per_vendor") ?? 6),
    rider: Math.min(Number(byKey.get("rider_job_limit") ?? 2), Number(byKey.get("max_batch_size") ?? 2)),
  };
}

function isScheduledForLater(order) {
  return Boolean(order.scheduled_for) && new Date(order.scheduled_for).getTime() > Date.now();
}

// Waiting too long at one step, or a failed delivery whose Meal Credits are still held until someone cancels it.
export function isStuckOrder(order) {
  if (order.status === "delivery_failed") return true;
  if (isScheduledForLater(order)) return false;

  // A scheduled order only starts waiting once its scheduled time arrives.
  if (order.status === "placed" && order.scheduled_for && new Date(order.scheduled_for) > new Date(order.placed_at)) {
    return isAdminDelayedOrder({ ...order, placed_at: order.scheduled_for });
  }

  return isAdminDelayedOrder(order);
}

function countBy(rows, key) {
  const counts = new Map();
  for (const row of rows) {
    if (row[key]) counts.set(row[key], (counts.get(row[key]) ?? 0) + 1);
  }
  return counts;
}

// Ghana is on UTC all year, so the business day starts at 00:00 UTC wherever the admin is.
function startOfTodayInGhana() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}

async function fetchOpenVendorCount() {
  const [openVendors, suspensions] = await Promise.all([
    fetchAll("open vendors", () =>
      supabase.from("vendors").select("profile_id").eq("is_approved", true).eq("is_open", true).order("profile_id"),
    ),
    fetchSuspensions(),
  ]);

  return openVendors.filter((row) => !suspensions.has(row.profile_id)).length;
}

export async function getAdminDashboardNumbers() {
  const [
    ordersToday,
    ordersInProgress,
    failedDeliveries,
    openComplaints,
    openPayouts,
    failedTopups,
    vendorsOpen,
    vendorsApproved,
    ridersOnline,
    ridersVerified,
  ] = await Promise.all([
    fetchCount("orders today", "orders", "id", (query) => query.gte("placed_at", startOfTodayInGhana())),
    fetchOrdersInProgress(),
    fetchCount("failed deliveries", "orders", "id", (query) => query.eq("status", "delivery_failed")),
    fetchCount("open complaints", "order_issues", "id", (query) => query.in("status", OPEN_ISSUE_STATUSES)),
    fetchAll("open payouts", () =>
      supabase
        .from("payout_requests")
        .select("id, status, beneficiary_role, source, requested_at")
        .in("status", ["requested", "approved"])
        .order("id"),
    ),
    fetchCount("failed top-ups", "payment_transactions", "id", (query) => query.eq("status", "failed")),
    fetchOpenVendorCount(),
    fetchCount("approved vendors", "vendors", "profile_id", (query) => query.eq("is_approved", true)),
    fetchCount("online riders", "riders", "profile_id", (query) => query.eq("is_verified", true).eq("is_online", true)),
    fetchCount("verified riders", "riders", "profile_id", (query) => query.eq("is_verified", true)),
  ]);

  return {
    ordersToday,
    ordersInProgress: ordersInProgress.length,
    stuckOrders: ordersInProgress.filter(isStuckOrder).length + failedDeliveries,
    openComplaints,
    payoutsWaiting: openPayouts.length,
    payoutsLate: openPayouts.filter((payout) => isPayoutLate(payout)).length,
    payoutsApprovedUnpaid: openPayouts.filter((payout) => payout.status === "approved").length,
    failedTopups,
    vendorsOpen,
    vendorsApproved,
    ridersOnline,
    ridersVerified,
  };
}

// Joins role profiles to their vendors / riders row, so an account still missing that row is listed too.
function mergeAccounts(profiles, statusRows) {
  const statusById = new Map(statusRows.map((row) => [row.profile_id, row]));
  const accounts = profiles.map((profile) => ({ profile, status: statusById.get(profile.id) ?? null }));
  const listedIds = new Set(profiles.map((profile) => profile.id));

  for (const row of statusRows) {
    if (!listedIds.has(row.profile_id)) {
      accounts.push({ profile: row.profiles ?? { id: row.profile_id }, status: row });
    }
  }

  return accounts;
}

function byName(left, right) {
  return left.name.localeCompare(right.name);
}

export async function getAdminVendorList() {
  const [profiles, statuses, orders, issues, payouts, limits, suspensions] = await Promise.all([
    fetchAll("vendor profiles", () =>
      supabase.from("profiles").select("id, business_name, full_name, campus, phone").eq("role", "vendor").order("id"),
    ),
    fetchAll("vendors", () =>
      supabase
        .from("vendors")
        .select("profile_id, is_approved, is_open, rejected_at, max_active_orders, profiles:profile_id(id, business_name, full_name, campus, phone)")
        .order("profile_id"),
    ),
    fetchOrdersInProgress(),
    fetchOpenIssues(),
    fetchAll("payout requests", () =>
      supabase
        .from("payout_requests")
        .select("id, beneficiary_profile_id, total_amount_mc")
        .eq("status", "requested")
        .eq("beneficiary_role", "vendor")
        .order("id"),
    ),
    fetchLimits(),
    fetchSuspensions(),
  ]);

  const ordersByVendor = countBy(orders, "vendor_profile_id");
  const loadByVendor = countBy(
    orders.filter((order) => VENDOR_LOAD_STATUSES.has(order.status) && !isScheduledForLater(order)),
    "vendor_profile_id",
  );
  const issuesByVendor = countBy(issues, "vendor_profile_id");
  const payoutsByVendor = countBy(payouts, "beneficiary_profile_id");
  const payoutTotals = new Map();
  for (const row of payouts) {
    const id = row.beneficiary_profile_id;
    payoutTotals.set(id, (payoutTotals.get(id) ?? 0) + Number(row.total_amount_mc ?? 0));
  }

  return mergeAccounts(profiles, statuses)
    .map(({ profile, status }) => {
      const ownLimit = status ? Number(status.max_active_orders ?? 6) : limits.vendor;
      return {
        id: profile.id,
        suspension: suspensions.get(profile.id) ?? null,
        name: profile.business_name || profile.full_name || "Unnamed kitchen",
        detail: [profile.campus, profile.phone].filter(Boolean).join(" · ") || "No contact details",
        approval: status?.is_approved ? "Approved" : status?.rejected_at ? "Rejected" : "Not approved",
        isApproved: Boolean(status?.is_approved),
        isOpen: Boolean(status?.is_open),
        ordersInProgress: ordersByVendor.get(profile.id) ?? 0,
        load: loadByVendor.get(profile.id) ?? 0,
        capacity: Math.min(ownLimit, limits.vendor),
        ownLimit,
        openComplaints: issuesByVendor.get(profile.id) ?? 0,
        payoutsWaiting: payoutsByVendor.get(profile.id) ?? 0,
        payoutsWaitingMc: payoutTotals.get(profile.id) ?? 0,
      };
    })
    .sort(byName);
}

export async function getAdminRiderList() {
  const [profiles, statuses, orders, issues, limits, suspensions] = await Promise.all([
    fetchAll("rider profiles", () =>
      supabase.from("profiles").select("id, full_name, username, campus, phone").eq("role", "rider").order("id"),
    ),
    fetchAll("riders", () =>
      supabase
        .from("riders")
        .select("profile_id, is_verified, is_online, rejected_at, max_active_orders, profiles:profile_id(id, full_name, username, campus, phone)")
        .order("profile_id"),
    ),
    fetchOrdersInProgress(),
    fetchOpenIssues(),
    fetchLimits(),
    fetchSuspensions(),
  ]);

  const jobsByRider = countBy(orders.filter((order) => RIDER_LOAD_STATUSES.has(order.status)), "rider_profile_id");
  const issuesByRider = countBy(issues, "rider_profile_id");

  return mergeAccounts(profiles, statuses)
    .map(({ profile, status }) => {
      const ownLimit = status ? Number(status.max_active_orders ?? 2) : limits.rider;
      return {
        id: profile.id,
        suspension: suspensions.get(profile.id) ?? null,
        name: profile.full_name || profile.username || "Unnamed rider",
        detail: [profile.campus, profile.phone].filter(Boolean).join(" · ") || "No contact details",
        verification: status?.is_verified ? "Verified" : status?.rejected_at ? "Rejected" : "Not verified",
        isVerified: Boolean(status?.is_verified),
        isOnline: Boolean(status?.is_online),
        jobsInProgress: jobsByRider.get(profile.id) ?? 0,
        capacity: Math.max(Math.min(ownLimit, limits.rider), 1),
        ownLimit,
        openComplaints: issuesByRider.get(profile.id) ?? 0,
      };
    })
    .sort(byName);
}

export async function getAdminStudentList() {
  const [profiles, orders, issues, suspensions] = await Promise.all([
    fetchAll("students", () =>
      supabase.from("profiles").select("id, full_name, username, campus, phone, created_at").eq("role", "student").order("id"),
    ),
    fetchOrdersInProgress(),
    fetchOpenIssues(),
    fetchSuspensions(),
  ]);

  const ordersByStudent = countBy(orders, "student_profile_id");
  const issuesByStudent = countBy(issues, "reported_by_profile_id");

  return profiles
    .map((profile) => ({
      id: profile.id,
      suspension: suspensions.get(profile.id) ?? null,
      name: profile.full_name || profile.username || "Unnamed student",
      detail: [profile.campus, profile.phone].filter(Boolean).join(" · ") || "No contact details",
      joined: new Date(profile.created_at).toLocaleDateString([], { dateStyle: "medium" }),
      ordersInProgress: ordersByStudent.get(profile.id) ?? 0,
      openComplaints: issuesByStudent.get(profile.id) ?? 0,
    }))
    .sort(byName);
}
