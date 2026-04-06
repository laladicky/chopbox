import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowLeft,
  CircleDollarSign,
  ClipboardList,
  ShieldAlert,
  Store,
  Truck,
  UserCheck,
  Users,
} from "lucide-react";
import {
  formatDropoffDisplayAddress,
  formatDropoffTitle,
  formatDropoffZone,
} from "../lib/dropoff.js";
import {
  formatIssueStatus,
  formatIssueType,
  isActiveOrderIssue,
} from "../lib/issues.js";
import Navbar from "./Navbar.jsx";

const STUCK_THRESHOLDS_MINUTES = {
  placed: 15,
  accepted: 20,
  preparing: 30,
  ready_for_pickup: 20,
  rider_assigned: 20,
  picked_up: 45,
  in_transit: 45,
};

const VENDOR_CAPACITY_STATUSES = new Set(["placed", "accepted", "preparing", "ready_for_pickup", "rider_assigned"]);
const RIDER_CAPACITY_STATUSES = new Set(["rider_assigned", "picked_up", "in_transit"]);
const LIVE_STAGE_ORDER = ["placed", "preparing", "ready", "in_transit", "delivered"];

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "vendors", label: "Vendors", icon: Store },
  { id: "riders", label: "Riders", icon: Truck },
  { id: "payouts", label: "Payouts", icon: CircleDollarSign },
  { id: "issues", label: "Issues & disputes", icon: ShieldAlert },
  { id: "approvals", label: "Approvals", icon: UserCheck },
  { id: "activity", label: "Activity log", icon: Users },
];

function humanizeStatus(value) {
  return String(value ?? "n/a").replace(/_/g, " ");
}

function formatAmount(value) {
  return Number(value ?? 0).toFixed(2);
}

function formatRatio(value) {
  return Number(value ?? 0).toFixed(1);
}

function formatWhen(value) {
  if (!value) return "n/a";
  return new Date(value).toLocaleString();
}

function shortId(value) {
  if (!value) return "n/a";
  return String(value).replace(/-/g, "").slice(0, 8).toUpperCase();
}

function orderDisplayCode(order) {
  return order.order_code || `CBX-${shortId(order.id)}`;
}

function profileLabel(profile) {
  return profile?.business_name || profile?.username || profile?.full_name || shortId(profile?.id);
}

function statusTone(status) {
  if (["approved", "available", "delivered", "paid", "verified"].includes(status)) return "success";
  if (["rejected", "cancelled", "delivery_failed"].includes(status)) return "danger";
  if (["requested", "ready_for_pickup", "rider_assigned", "picked_up", "in_transit", "on_hold", "pending", "action_needed"].includes(status)) return "accent";
  return "neutral";
}

function minutesSince(value) {
  if (!value) return null;
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return null;
  return Math.floor((Date.now() - time) / 60000);
}

function orderStatusTimestamp(order) {
  if (order.status === "placed") return order.placed_at;
  if (order.status === "accepted" || order.status === "preparing") return order.accepted_at ?? order.placed_at;
  if (order.status === "ready_for_pickup" || order.status === "rider_assigned") return order.ready_at ?? order.accepted_at ?? order.placed_at;
  if (order.status === "picked_up" || order.status === "in_transit") return order.picked_up_at ?? order.ready_at ?? order.accepted_at ?? order.placed_at;
  return order.placed_at;
}

function problemReasons(order, activeIssueCount = 0) {
  const reasons = [];
  const threshold = STUCK_THRESHOLDS_MINUTES[order.status];
  const age = minutesSince(orderStatusTimestamp(order));
  if (activeIssueCount > 0) {
    reasons.push(activeIssueCount === 1 ? "Issue open" : `${activeIssueCount} issues open`);
  }
  if (threshold != null && age != null && age > threshold) {
    reasons.push(`Delayed ${age} min`);
  }
  if (order.status === "delivery_failed") {
    reasons.push("Delivery failed");
  }
  if (order.needs_admin_attention) {
    reasons.push(order.admin_attention_note || "Flagged for review");
  }
  return reasons;
}

function canReleaseRiderClaim(order) {
  return order.status === "rider_assigned" && Boolean(order.rider_profile_id);
}

function canCancelOrder(order) {
  return ["placed", "accepted", "preparing", "ready_for_pickup", "rider_assigned", "delivery_failed"].includes(order.status);
}

function canMarkEarningsAvailable(snapshot, order) {
  if (order.status !== "delivered") return false;
  return snapshot.vendorEarnings.some((row) => row.order_id === order.id && row.settlement_status === "pending")
    || snapshot.riderEarnings.some((row) => row.order_id === order.id && row.settlement_status === "pending");
}

function isDelayedOrder(order) {
  const threshold = STUCK_THRESHOLDS_MINUTES[order.status];
  const age = minutesSince(orderStatusTimestamp(order));
  return threshold != null && age != null && age > threshold;
}

function isReadyWithoutRider(order) {
  return order.status === "ready_for_pickup" && !order.rider_profile_id;
}

function orderPriority(order, activeIssueCount = 0) {
  if (activeIssueCount > 0 || order.needs_admin_attention) return "flagged";
  if (isReadyWithoutRider(order)) return "pickup";
  if (isDelayedOrder(order)) return "delayed";
  return "normal";
}

function orderIssueLabel(order, activeIssueCount = 0) {
  if (activeIssueCount > 0) return activeIssueCount === 1 ? "Issue open" : `${activeIssueCount} open`;
  if (order.needs_admin_attention) return "Flagged";
  if (isReadyWithoutRider(order)) return "Needs rider";
  if (isDelayedOrder(order)) return "Delayed";
  if (order.status === "delivery_failed") return "Failed";
  return "Clear";
}

function issueTone(order, activeIssueCount = 0) {
  if (activeIssueCount > 0 || order.needs_admin_attention || order.status === "delivery_failed") return "danger";
  if (isReadyWithoutRider(order) || isDelayedOrder(order)) return "accent";
  return "neutral";
}

function orderPriorityRank(order, activeIssueCount = 0) {
  const priority = orderPriority(order, activeIssueCount);
  if (priority === "flagged") return 3;
  if (priority === "pickup") return 2;
  if (priority === "delayed") return 1;
  return 0;
}

function issueStatusTone(status) {
  if (status === "resolved") return "success";
  if (status === "rejected") return "danger";
  if (status === "in_review") return "accent";
  return "neutral";
}

function adminLiveStage(order) {
  if (order.status === "placed") return "placed";
  if (order.status === "accepted" || order.status === "preparing") return "preparing";
  if (order.status === "ready_for_pickup" || order.status === "rider_assigned") return "ready";
  if (order.status === "picked_up" || order.status === "in_transit" || order.status === "delivery_failed") return "in_transit";
  if (order.status === "delivered") return "delivered";
  return null;
}

function adminLiveStageLabel(stage) {
  if (stage === "placed") return "Placed";
  if (stage === "preparing") return "Preparing";
  if (stage === "ready") return "Ready";
  if (stage === "in_transit") return "In transit";
  if (stage === "delivered") return "Delivered";
  return "Other";
}

function liveStageTone(stage) {
  if (stage === "ready") return "success";
  if (stage === "preparing" || stage === "in_transit") return "accent";
  return "neutral";
}

function isStuckOrder(order) {
  const threshold = STUCK_THRESHOLDS_MINUTES[order.status];
  const age = minutesSince(orderStatusTimestamp(order));
  return threshold != null && age != null && age >= threshold * 2;
}

function problemBadges(order, activeIssueCount = 0) {
  const tags = [];
  const age = minutesSince(orderStatusTimestamp(order));
  if (isStuckOrder(order)) {
    tags.push({ label: age != null ? `Stuck ${age} min` : "Stuck", tone: "danger" });
  } else if (isDelayedOrder(order)) {
    tags.push({ label: age != null ? `Delayed ${age} min` : "Delayed", tone: "accent" });
  }
  if (order.status === "delivery_failed") {
    tags.push({ label: "Failed delivery", tone: "danger" });
  }
  if (isReadyWithoutRider(order)) {
    tags.push({ label: "Waiting for rider", tone: "accent" });
  }
  if (activeIssueCount > 0) {
    tags.push({ label: activeIssueCount === 1 ? "Issue open" : `${activeIssueCount} issues`, tone: "danger" });
  }
  if (order.needs_admin_attention) {
    tags.push({ label: "Flagged", tone: "danger" });
  }
  return tags;
}

function adminNextStatusOptions(order) {
  if (order.status === "placed") return [{ value: "accepted", label: "Move to accepted" }, { value: "rejected", label: "Reject order" }];
  if (order.status === "accepted") return [{ value: "preparing", label: "Move to preparing" }];
  if (order.status === "preparing") return [{ value: "ready_for_pickup", label: "Mark ready for pickup" }];
  if (order.status === "ready_for_pickup" || order.status === "rider_assigned") return [{ value: "picked_up", label: "Mark picked up" }];
  if (order.status === "picked_up") return [{ value: "in_transit", label: "Start delivery" }];
  if (order.status === "in_transit") return [{ value: "delivery_failed", label: "Mark delivery failed" }];
  return [];
}

function activeBatchRunSize(order, orders) {
  if (!order?.rider_profile_id) return 1;
  return (orders ?? []).filter((candidate) => (
    candidate.rider_profile_id === order.rider_profile_id
    && candidate.vendor_profile_id === order.vendor_profile_id
    && ["rider_assigned", "picked_up", "in_transit"].includes(candidate.status)
  )).length;
}

function isActionableScheduledOrder(order) {
  return !order?.scheduled_for || new Date(order.scheduled_for).getTime() <= Date.now();
}

function SummaryCard({ label, value, hint, tone }) {
  return (
    <div
      className="nested summary-tile"
      style={tone === "danger" && value !== "0" ? { borderLeft: "2px solid #ef4444" } : tone === "warn" && value !== "0" ? { borderLeft: "2px solid #f59e0b" } : {}}
    >
      <span className="eyebrow-label">{label}</span>
      <strong style={tone === "danger" && value !== "0" ? { color: "#ef4444" } : tone === "warn" && value !== "0" ? { color: "#d97706" } : {}}>{value}</strong>
      <span className="muted">{hint}</span>
    </div>
  );
}

function MetricListRow({ label, value, tone = "neutral" }) {
  return (
    <div className="compact-row admin-metric-row">
      <span>{label}</span>
      <span className={`status-pill ${tone}`}>{value}</span>
    </div>
  );
}

function DrawerSection({ title, children }) {
  return (
    <section className="admin-drawer-section">
      <div className="drawer-section-title">
        <span className="eyebrow-label">{title}</span>
      </div>
      <div className="detail-list compact">
        {children}
      </div>
    </section>
  );
}

function DrawerRow({ label, value }) {
  return (
    <div className="detail-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default function AdminDashboard({
  snapshot,
  onMarkEarningsAvailable,
  onApproveTopup,
  onRejectTopup,
  onFlagOrderAttention,
  onReleaseRiderClaim,
  onAssignRider,
  onCancelOrder,
  onOverrideOrderStatus,
  onReviewVendorApplication,
  onSetVendorApproval,
  onSetVendorCapacity,
  onSetRiderVerification,
  onSetRiderCapacity,
  onUpdateOperationalSettings,
  onUpdateOrderIssue,
  onApprovePayout,
  onRejectPayout,
  onMarkPayoutPaid,
  actionPending,
  profileName = "Admin",
  profileUsername = "",
  profileAvatarUrl = "",
  unreadNotificationCount = 0,
  notificationsOpen = false,
  refreshPending = false,
  onToggleNotifications = () => { },
  onRefresh = () => { },
  onOpenProfile = () => { },
  onOpenSupport = () => { },
  onOpenTerms = () => { },
  onSignOut = () => { },
}) {
  const [activeView, setActiveView] = useState("overview");
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [approvalTab, setApprovalTab] = useState("applications");
  const [payoutTab, setPayoutTab] = useState("requested");
  const [activityTab, setActivityTab] = useState("audit");
  const [adminNote, setAdminNote] = useState("");
  const [payoutReference, setPayoutReference] = useState("");
  const [capacityDraft, setCapacityDraft] = useState("");
  const [issueStatusFilter, setIssueStatusFilter] = useState("all");
  const [issueTypeFilter, setIssueTypeFilter] = useState("all");
  const [issueVendorFilter, setIssueVendorFilter] = useState("all");
  const [issueRiderFilter, setIssueRiderFilter] = useState("all");
  const [issueActionPending, setIssueActionPending] = useState(false);
  const [orderActionNote, setOrderActionNote] = useState("");
  const [riderAssignmentDraft, setRiderAssignmentDraft] = useState("");
  const [orderOverrideStatus, setOrderOverrideStatus] = useState("");
  const [settingsDraft, setSettingsDraft] = useState(() => ({
    max_orders_per_vendor: snapshot.operationalSettings?.max_orders_per_vendor ?? 6,
    max_batch_size: snapshot.operationalSettings?.max_batch_size ?? 2,
    rider_job_limit: snapshot.operationalSettings?.rider_job_limit ?? 2,
  }));

  const activeViewLabel = NAV_ITEMS.find((item) => item.id === activeView)?.label || "Queue";
  const operationalOrders = snapshot.operationalOrders ?? snapshot.latestOrders ?? [];
  const operationalSettings = snapshot.operationalSettings ?? {
    max_orders_per_vendor: 6,
    max_batch_size: 2,
    rider_job_limit: 2,
  };
  const metrics = snapshot.metrics ?? {
    topStrip: {
      orders_today: 0, active_orders: 0, completed_today: 0, transaction_value_today: 0,
      ready_for_pickup: 0, delayed_orders: 0, flagged_orders: 0, active_riders: 0,
      riders_at_capacity: 0, vendors_at_capacity: 0,
    },
    zones: [],
    issues: { open_count: 0, by_type: [], top_vendors: [], top_riders: [] },
    performance: { avg_order_to_pickup_minutes: null, avg_pickup_to_delivery_minutes: null },
    finance: {
      total_platform_fees_today: 0, average_order_value_today: 0, orders_per_user_today: 0,
      rider_cost_today: 0, cost_per_delivery_today: 0, net_margin_today: 0, net_margin_per_order_today: 0,
    },
    wallet: { total_available_balance: 0, total_reserved_balance: 0, total_wallet_balance: 0, inflow_7d: 0, outflow_7d: 0, trend_7d: [] },
  };

  const todayMetrics = metrics.topStrip ?? {
    orders_today: 0, active_orders: 0, completed_today: 0, transaction_value_today: 0,
    ready_for_pickup: 0, delayed_orders: 0, flagged_orders: 0, active_riders: 0, riders_at_capacity: 0, vendors_at_capacity: 0,
  };
  const financeMetrics = metrics.finance ?? {
    total_platform_fees_today: 0, average_order_value_today: 0, orders_per_user_today: 0,
    rider_cost_today: 0, cost_per_delivery_today: 0, net_margin_today: 0, net_margin_per_order_today: 0,
  };
  const walletMetrics = metrics.wallet ?? { total_available_balance: 0, total_reserved_balance: 0, total_wallet_balance: 0, inflow_7d: 0, outflow_7d: 0, trend_7d: [] };
  const vendorApplications = snapshot.vendorApplications ?? [];

  const vendorMap = useMemo(() => new Map((snapshot.vendorApprovals ?? []).map((row) => [row.id, row])), [snapshot.vendorApprovals]);
  const riderMap = useMemo(() => new Map((snapshot.riderVerifications ?? []).map((row) => [row.id, row])), [snapshot.riderVerifications]);

  const vendorCapacityLoadById = useMemo(() => {
    const map = new Map();
    for (const order of operationalOrders) {
      if (!order?.vendor_profile_id || !VENDOR_CAPACITY_STATUSES.has(order.status) || !isActionableScheduledOrder(order)) continue;
      map.set(order.vendor_profile_id, (map.get(order.vendor_profile_id) ?? 0) + 1);
    }
    return map;
  }, [operationalOrders]);

  const riderCapacityLoadById = useMemo(() => {
    const map = new Map();
    for (const order of operationalOrders) {
      if (!order?.rider_profile_id || !RIDER_CAPACITY_STATUSES.has(order.status)) continue;
      map.set(order.rider_profile_id, (map.get(order.rider_profile_id) ?? 0) + 1);
    }
    return map;
  }, [operationalOrders]);

  const activeIssueCountByOrderId = useMemo(() => {
    const map = new Map();
    for (const issue of snapshot.orderIssues ?? []) {
      if (!isActiveOrderIssue(issue)) continue;
      map.set(issue.order_id, (map.get(issue.order_id) ?? 0) + 1);
    }
    return map;
  }, [snapshot.orderIssues]);

  const pendingVendorApplications = vendorApplications.filter((row) => row.status === "pending");
  const actionableVendorApplications = [...vendorApplications].sort((left, right) => {
    const rank = { pending: 0, action_needed: 1, approved: 2, rejected: 3 };
    const statusDiff = (rank[left.status] ?? 99) - (rank[right.status] ?? 99);
    if (statusDiff !== 0) return statusDiff;
    return new Date(right.updated_at ?? right.created_at ?? 0).getTime() - new Date(left.updated_at ?? left.created_at ?? 0).getTime();
  });
  const vendorReviews = (snapshot.vendorApprovals ?? []).filter((row) => !row.is_approved);
  const riderReviews = (snapshot.riderVerifications ?? []).filter((row) => !row.is_verified);
  const problematicOrders = (snapshot.latestOrders ?? [])
    .map((order) => ({ ...order, reasons: problemReasons(order, activeIssueCountByOrderId.get(order.id) ?? 0) }))
    .filter((order) => order.reasons.length > 0);
  const activeReportedIssues = (snapshot.orderIssues ?? []).filter((issue) => isActiveOrderIssue(issue));
  const activeOrders = operationalOrders.filter((order) => !["delivered", "cancelled", "rejected"].includes(order.status));
  const delayedOrders = operationalOrders.filter((order) => isDelayedOrder(order));
  const flaggedOrders = operationalOrders.filter((order) => order.needs_admin_attention || (activeIssueCountByOrderId.get(order.id) ?? 0) > 0);
  const readyForPickupOrders = operationalOrders.filter((order) => order.status === "ready_for_pickup");
  const readyWithoutRiderOrders = readyForPickupOrders.filter((order) => !order.rider_profile_id);
  const vendorsAtCapacity = (snapshot.vendorApprovals ?? []).filter((row) => (
    row.is_approved && (vendorCapacityLoadById.get(row.id) ?? 0) >= Number(row.max_active_orders ?? 6)
  ));
  const ridersAtCapacity = (snapshot.riderVerifications ?? []).filter((row) => (
    row.is_verified && (riderCapacityLoadById.get(row.id) ?? 0) >= Number(row.max_active_orders ?? 2)
  ));
  const riderCurrentOrderById = useMemo(() => {
    const map = new Map();
    const priority = { in_transit: 3, picked_up: 2, rider_assigned: 1 };
    [...operationalOrders]
      .filter((order) => order.rider_profile_id && RIDER_CAPACITY_STATUSES.has(order.status))
      .sort((left, right) => {
        const priorityDiff = (priority[right.status] ?? 0) - (priority[left.status] ?? 0);
        if (priorityDiff !== 0) return priorityDiff;
        return new Date(right.placed_at ?? 0).getTime() - new Date(left.placed_at ?? 0).getTime();
      })
      .forEach((order) => {
        if (!map.has(order.rider_profile_id)) {
          map.set(order.rider_profile_id, order);
        }
      });
    return map;
  }, [operationalOrders]);

  const assignableRiders = useMemo(() => {
    return [...(snapshot.riderVerifications ?? [])]
      .filter((row) => row.is_verified && row.is_online)
      .sort((left, right) => {
        const leftActive = riderCapacityLoadById.get(left.id) ?? 0;
        const rightActive = riderCapacityLoadById.get(right.id) ?? 0;
        const loadDiff = leftActive - rightActive;
        if (loadDiff !== 0) return loadDiff;
        return profileLabel(left).localeCompare(profileLabel(right));
      });
  }, [snapshot.riderVerifications, riderCapacityLoadById]);

  const idleRiders = (snapshot.riderVerifications ?? []).filter((row) => (
    row.is_verified && row.is_online && !riderCurrentOrderById.has(row.id)
  ));
  const vendorAvailable = (snapshot.vendorEarnings ?? []).filter((row) => row.settlement_status === "available").reduce((sum, row) => sum + Number(row.net_amount_mc ?? 0), 0);
  const vendorOnHold = (snapshot.vendorEarnings ?? []).filter((row) => ["on_hold", "pending"].includes(row.settlement_status)).reduce((sum, row) => sum + Number(row.net_amount_mc ?? 0), 0);
  const riderAvailable = (snapshot.riderEarnings ?? []).filter((row) => row.settlement_status === "available").reduce((sum, row) => sum + Number(row.net_amount_mc ?? 0), 0);

  const filteredOrders = [...(snapshot.latestOrders ?? [])]
    .filter((order) => {
      const matchesStatus = orderStatusFilter === "all" || order.status === orderStatusFilter;
      const haystack = [
        order.order_code, order.student_username, order.rider_username,
        vendorMap.get(order.vendor_profile_id)?.business_name,
        vendorMap.get(order.vendor_profile_id)?.full_name,
        order.delivery_location, order.dropoff_location_code, order.dropoff_location_name,
        order.dropoff_zone, order.dropoff_room_note, order.dropoff_display_address,
      ].join(" ").toLowerCase();
      const matchesSearch = orderSearch.trim() === "" || haystack.includes(orderSearch.trim().toLowerCase());
      return matchesStatus && matchesSearch;
    })
    .sort((left, right) => {
      const priorityDiff = orderPriorityRank(right, activeIssueCountByOrderId.get(right.id) ?? 0)
        - orderPriorityRank(left, activeIssueCountByOrderId.get(left.id) ?? 0);
      if (priorityDiff !== 0) return priorityDiff;
      return new Date(right.placed_at ?? 0).getTime() - new Date(left.placed_at ?? 0).getTime();
    });

  const filteredIssues = (snapshot.orderIssues ?? []).filter((issue) => {
    const matchesStatus = issueStatusFilter === "all" || issue.status === issueStatusFilter;
    const matchesType = issueTypeFilter === "all" || issue.issue_type === issueTypeFilter;
    const matchesVendor = issueVendorFilter === "all" || issue.vendor_profile_id === issueVendorFilter;
    const matchesRider = issueRiderFilter === "all" || issue.rider_profile_id === issueRiderFilter;
    return matchesStatus && matchesType && matchesVendor && matchesRider;
  });

  const filteredPayouts = (snapshot.payoutRequests ?? []).filter((row) => row.status === payoutTab);
  const liveBoardColumns = LIVE_STAGE_ORDER.map((stage) => ({
    stage,
    orders: filteredOrders.filter((order) => adminLiveStage(order) === stage),
  }));

  const parsedSettingsDraft = {
    max_orders_per_vendor: Number(settingsDraft.max_orders_per_vendor),
    max_batch_size: Number(settingsDraft.max_batch_size),
    rider_job_limit: Number(settingsDraft.rider_job_limit),
  };
  const settingsChanged = parsedSettingsDraft.max_orders_per_vendor !== Number(operationalSettings.max_orders_per_vendor ?? 6)
    || parsedSettingsDraft.max_batch_size !== Number(operationalSettings.max_batch_size ?? 2)
    || parsedSettingsDraft.rider_job_limit !== Number(operationalSettings.rider_job_limit ?? 2);
  const settingsValid = Number.isInteger(parsedSettingsDraft.max_orders_per_vendor)
    && parsedSettingsDraft.max_orders_per_vendor >= 2
    && parsedSettingsDraft.max_orders_per_vendor <= 20
    && Number.isInteger(parsedSettingsDraft.max_batch_size)
    && parsedSettingsDraft.max_batch_size >= 1
    && parsedSettingsDraft.max_batch_size <= 2
    && Number.isInteger(parsedSettingsDraft.rider_job_limit)
    && parsedSettingsDraft.rider_job_limit >= 1
    && parsedSettingsDraft.rider_job_limit <= 2
    && parsedSettingsDraft.rider_job_limit >= parsedSettingsDraft.max_batch_size;

  useEffect(() => {
    setSettingsDraft({
      max_orders_per_vendor: snapshot.operationalSettings?.max_orders_per_vendor ?? 6,
      max_batch_size: snapshot.operationalSettings?.max_batch_size ?? 2,
      rider_job_limit: snapshot.operationalSettings?.rider_job_limit ?? 2,
    });
  }, [snapshot.operationalSettings?.max_orders_per_vendor, snapshot.operationalSettings?.max_batch_size, snapshot.operationalSettings?.rider_job_limit]);

  useEffect(() => {
    if (!selectedDetail) return;
    if (selectedDetail.type === "vendor") {
      const nextRow = (snapshot.vendorApprovals ?? []).find((row) => row.id === selectedDetail.data.id);
      if (nextRow && nextRow !== selectedDetail.data) { setSelectedDetail({ type: "vendor", data: nextRow }); setCapacityDraft(String(nextRow.max_active_orders ?? 6)); }
      return;
    }
    if (selectedDetail.type === "rider") {
      const nextRow = (snapshot.riderVerifications ?? []).find((row) => row.id === selectedDetail.data.id);
      if (nextRow && nextRow !== selectedDetail.data) { setSelectedDetail({ type: "rider", data: nextRow }); setCapacityDraft(String(nextRow.max_active_orders ?? 2)); }
      return;
    }
    if (selectedDetail.type === "order") {
      const nextRow = (snapshot.latestOrders ?? []).find((row) => row.id === selectedDetail.data.id);
      if (nextRow && nextRow !== selectedDetail.data) { setSelectedDetail({ type: "order", data: nextRow }); setRiderAssignmentDraft(nextRow.rider_profile_id || ""); setOrderOverrideStatus(""); }
      return;
    }
    if (selectedDetail.type === "issue") {
      const nextRow = (snapshot.orderIssues ?? []).find((row) => row.id === selectedDetail.data.id);
      if (nextRow && nextRow !== selectedDetail.data) { setSelectedDetail({ type: "issue", data: nextRow }); setAdminNote(nextRow.resolution_note || ""); }
      return;
    }
    if (selectedDetail.type === "payout") {
      const nextRow = (snapshot.payoutRequests ?? []).find((row) => row.id === selectedDetail.data.id);
      if (nextRow && nextRow !== selectedDetail.data) { setSelectedDetail({ type: "payout", data: nextRow }); }
      return;
    }
    if (selectedDetail.type === "vendor_application") {
      const nextRow = (snapshot.vendorApplications ?? []).find((row) => row.id === selectedDetail.data.id);
      if (nextRow && nextRow !== selectedDetail.data) { setSelectedDetail({ type: "vendor_application", data: nextRow }); setAdminNote(nextRow.review_note || ""); }
    }
  }, [selectedDetail, snapshot]);

  function openDetail(type, data) {
    setSelectedDetail({ type, data });
    setAdminNote(data?.admin_note || data?.resolution_note || data?.review_note || "");
    setPayoutReference(data?.payout_reference || "");
    setCapacityDraft(type === "vendor" ? String(data?.max_active_orders ?? 6) : type === "rider" ? String(data?.max_active_orders ?? 2) : "");
    setOrderActionNote(type === "order" ? data?.admin_attention_note || "" : "");
    setRiderAssignmentDraft(type === "order" ? data?.rider_profile_id || "" : "");
    setOrderOverrideStatus("");
    setIssueActionPending(false);
  }

  function jumpToDetail(view, type, data) {
    setActiveView(view);
    openDetail(type, data);
  }

  function renderRows(rows, columns, renderValue, renderAction) {
    const gridTemplateColumns = `repeat(${columns.length}, minmax(0, 1fr)) 92px`;
    return (
      <div className="admin-list-table">
        <div className="admin-table-head" style={{ gridTemplateColumns }}>
          {columns.map((column) => <span key={column}>{column}</span>)}
          <span />
        </div>
        {rows.map((row) => (
          <div className="admin-table-row" key={row.id} style={{ gridTemplateColumns }}>
            {renderValue(row)}
            <button type="button" className="secondary compact-button admin-row-action" onClick={() => renderAction(row)}>
              View
            </button>
          </div>
        ))}
        {rows.length === 0 ? <p className="muted">No records in this view.</p> : null}
      </div>
    );
  }

  let content = null;

  /* ─── OVERVIEW ─── */
  if (activeView === "overview") {
    const totalPendingApprovals = pendingVendorApplications.length + vendorReviews.length + riderReviews.length;
    const pendingPayouts = (snapshot.payoutRequests ?? []).filter((row) => row.status === "requested").length;
    content = (
      <div className="admin-content-stack">

        {/* Priority triage: attention-first layout */}
        {(problematicOrders.length > 0 || totalPendingApprovals > 0 || pendingPayouts > 0) ? (
          <div className="card admin-alert-panel" style={{ borderLeft: "4px solid #ef4444", background: "rgba(239,68,68,0.02)" }}>
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label" style={{ color: "#ef4444", fontWeight: 700 }}>Requires attention now</p>
                <h2>Active exceptions</h2>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {problematicOrders.length > 0 ? <span className="status-pill danger">{problematicOrders.length} order{problematicOrders.length === 1 ? "" : "s"} flagged</span> : null}
                {totalPendingApprovals > 0 ? <span className="status-pill accent">{totalPendingApprovals} approval{totalPendingApprovals === 1 ? "" : "s"} pending</span> : null}
                {pendingPayouts > 0 ? <span className="status-pill accent">{pendingPayouts} payout{pendingPayouts === 1 ? "" : "s"} pending</span> : null}
              </div>
            </div>
            <div className="list">
              {problematicOrders.slice(0, 6).map((order) => (
                <button type="button" className="admin-row" key={order.id} onClick={() => jumpToDetail("orders", "order", order)}>
                  <div>
                    <strong>{orderDisplayCode(order)}</strong>
                    <p className="muted">{order.reasons.join(" · ")}</p>
                  </div>
                  <span className={`status-pill ${statusTone(order.status)}`}>{humanizeStatus(order.status)}</span>
                </button>
              ))}
              {problematicOrders.length === 0 ? <p className="muted">No live exceptions.</p> : null}
            </div>
          </div>
        ) : (
          <div className="card admin-clear-panel" style={{ borderLeft: "4px solid #0f9e78" }}>
            <p className="muted" style={{ margin: 0, color: "#0f9e78", fontWeight: 600 }}>No active exceptions — operations running clean.</p>
          </div>
        )}

        {/* Headline metrics */}
        <div className="admin-summary-grid">
          <SummaryCard label="Orders today" value={String(todayMetrics.orders_today)} hint="Placed since midnight" />
          <SummaryCard label="Active orders" value={String(todayMetrics.active_orders)} hint="Open in the flow" />
          <SummaryCard label="Completed today" value={String(todayMetrics.completed_today)} hint="Delivered" />
          <SummaryCard label="Transaction value" value={`GHS ${formatAmount(todayMetrics.transaction_value_today)}`} hint="Today's order total" />
          <SummaryCard label="Delayed orders" value={String(todayMetrics.delayed_orders)} hint="Past threshold" tone="warn" />
          <SummaryCard label="Flagged orders" value={String(todayMetrics.flagged_orders)} hint="Needs review" tone="danger" />
          <SummaryCard label="Active riders" value={String(todayMetrics.active_riders)} hint="Verified and online" />
          <SummaryCard label="Riders at capacity" value={String(todayMetrics.riders_at_capacity)} hint="Cannot take more" tone="warn" />
          <SummaryCard label="Ready for pickup" value={String(todayMetrics.ready_for_pickup)} hint="Awaiting rider" />
          <SummaryCard label="Vendors at capacity" value={String(todayMetrics.vendors_at_capacity)} hint="Queue full" tone="warn" />
          <SummaryCard label="Platform fees" value={`GHS ${formatAmount(financeMetrics.total_platform_fees_today)}`} hint="Retained today" />
          <SummaryCard label="Net margin" value={`GHS ${formatAmount(financeMetrics.net_margin_today)}`} hint="Today's margin" />
        </div>

        <div className="admin-board-grid">
          {/* Operations queue */}
          <div className="card admin-primary-board admin-panel-ops">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label">Operations</p>
                <h2>Queue exceptions</h2>
              </div>
              <button type="button" className="secondary compact-button" onClick={() => setActiveView("orders")}>Open orders</button>
            </div>
            <div className="list">
              {problematicOrders.slice(0, 6).map((order) => (
                <button type="button" className="admin-row" key={order.id} onClick={() => jumpToDetail("orders", "order", order)}>
                  <div>
                    <strong>{orderDisplayCode(order)}</strong>
                    <p className="muted">{order.reasons.join(" · ")}</p>
                  </div>
                  <span className={`status-pill ${statusTone(order.status)}`}>{humanizeStatus(order.status)}</span>
                </button>
              ))}
              {problematicOrders.length === 0 ? <p className="muted">No flagged orders.</p> : null}
            </div>
          </div>

          {/* Approvals */}
          <div className="card admin-panel-approvals">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label">Approvals</p>
                <h2>Pending reviews</h2>
              </div>
              <button type="button" className="secondary compact-button" onClick={() => setActiveView("approvals")}>Open approvals</button>
            </div>
            <div className="list">
              {pendingVendorApplications.slice(0, 4).map((row) => (
                <button type="button" className="admin-row" key={row.id} onClick={() => jumpToDetail("approvals", "vendor_application", row)}>
                  <div>
                    <strong>{row.business_name || "Vendor application"}</strong>
                    <p className="muted">Application · {row.campus || "Campus not set"}</p>
                  </div>
                  <span className="status-pill accent">Pending</span>
                </button>
              ))}
              {vendorReviews.slice(0, 4).map((row) => (
                <button type="button" className="admin-row" key={row.id} onClick={() => jumpToDetail("approvals", "vendor", row)}>
                  <div>
                    <strong>{row.business_name || row.full_name || "Vendor"}</strong>
                    <p className="muted">Vendor · {row.campus || "Campus not set"}</p>
                  </div>
                  <span className="status-pill accent">Pending</span>
                </button>
              ))}
              {riderReviews.slice(0, 4).map((row) => (
                <button type="button" className="admin-row" key={row.id} onClick={() => jumpToDetail("approvals", "rider", row)}>
                  <div>
                    <strong>{row.username || row.full_name || "Rider"}</strong>
                    <p className="muted">Rider · {row.campus || "Campus not set"}</p>
                  </div>
                  <span className="status-pill accent">Pending</span>
                </button>
              ))}
              {pendingVendorApplications.length === 0 && vendorReviews.length === 0 && riderReviews.length === 0 ? <p className="muted">No pending approvals.</p> : null}
            </div>
          </div>

          {/* Payouts */}
          <div className="card admin-panel-payouts">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label">Payout desk</p>
                <h2>Recent payout requests</h2>
              </div>
              <button type="button" className="secondary compact-button" onClick={() => setActiveView("payouts")}>Open payouts</button>
            </div>
            <div className="list">
              {filteredPayouts.slice(0, 6).map((row) => (
                <button type="button" className="admin-row" key={row.id} onClick={() => jumpToDetail("payouts", "payout", row)}>
                  <div>
                    <strong>{shortId(row.id)}</strong>
                    <p className="muted">{row.beneficiary_role} · GHS {formatAmount(row.total_amount_mc)}</p>
                  </div>
                  <span className={`status-pill ${statusTone(row.status)}`}>{row.status}</span>
                </button>
              ))}
              {filteredPayouts.length === 0 ? <p className="muted">No payouts in this queue.</p> : null}
            </div>
          </div>

          {/* Top-up requests */}
          <div className="card admin-panel-topups">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label">Wallet funding</p>
                <h2>Top-up requests</h2>
              </div>
            </div>
            <div className="list">
              {(snapshot.manualTopupRequests ?? []).slice(0, 6).map((row) => (
                <div className="admin-row" key={row.id}>
                  <div>
                    <strong>{shortId(row.id)}</strong>
                    <p className="muted">{row.status} · GHS {formatAmount(row.credits_issued_mc)}</p>
                  </div>
                  <div className="actions">
                    {row.status === "pending" ? (
                      <button type="button" onClick={() => onApproveTopup(row.id)} disabled={actionPending}>Approve</button>
                    ) : null}
                    {row.status === "pending" ? (
                      <button type="button" className="secondary" onClick={() => onRejectTopup(row.id)} disabled={actionPending}>Reject</button>
                    ) : null}
                  </div>
                </div>
              ))}
              {(snapshot.manualTopupRequests ?? []).length === 0 ? <p className="muted">No top-up requests.</p> : null}
            </div>
          </div>

          {/* Zones */}
          <div className="card admin-panel-zones">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label">Zones</p>
                <h2>Load by drop-off zone</h2>
              </div>
            </div>
            <div className="compact-list">
              {(metrics.zones ?? []).slice(0, 6).map((row) => (
                <div className="compact-row admin-zone-row" key={row.zone}>
                  <div>
                    <strong>{formatDropoffZone(row.zone)}</strong>
                    <p className="muted">{row.orders} orders · {row.delayed_orders} delayed</p>
                  </div>
                  <span className={`status-pill ${row.delayed_orders > 0 ? "accent" : "neutral"}`}>{row.orders}</span>
                </div>
              ))}
              {(metrics.zones ?? []).length === 0 ? <p className="muted">No active zone load.</p> : null}
            </div>
          </div>

          {/* Issues snapshot */}
          <div className="card admin-panel-issues">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label">Issues</p>
                <h2>Current issue picture</h2>
              </div>
            </div>
            <div className="compact-list">
              <MetricListRow label="Open issues" value={String(metrics.issues.open_count ?? 0)} tone={(metrics.issues.open_count ?? 0) > 0 ? "accent" : "neutral"} />
              {(metrics.issues.by_type ?? []).slice(0, 5).map((row) => (
                <MetricListRow key={row.issue_type} label={formatIssueType(row.issue_type)} value={String(row.count)} tone="neutral" />
              ))}
            </div>
            {(metrics.issues.top_vendors ?? []).length > 0 ? (
              <div className="stack admin-mini-section">
                <span className="eyebrow-label">Most affected vendors</span>
                {(metrics.issues.top_vendors ?? []).map((row) => (
                  <div className="row-inline" key={row.profile_id}>
                    <strong>{profileLabel(vendorMap.get(row.profile_id))}</strong>
                    <span className="muted">{row.issue_count} issues</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {/* Performance */}
          <div className="card admin-panel-performance">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label">Performance</p>
                <h2>Delivery timing</h2>
              </div>
            </div>
            <div className="compact-list">
              <MetricListRow
                label="Order to pickup"
                value={metrics.performance.avg_order_to_pickup_minutes != null ? `${metrics.performance.avg_order_to_pickup_minutes} min` : "n/a"}
                tone="neutral"
              />
              <MetricListRow
                label="Pickup to delivery"
                value={metrics.performance.avg_pickup_to_delivery_minutes != null ? `${metrics.performance.avg_pickup_to_delivery_minutes} min` : "n/a"}
                tone="neutral"
              />
            </div>
            <p className="muted">Averages from recent delivered orders.</p>
          </div>

          {/* Unit economics */}
          <div className="card admin-panel-finance">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label">Unit economics</p>
                <h2>Monetization snapshot</h2>
              </div>
            </div>
            <div className="compact-list">
              <MetricListRow label="Platform fees today" value={`GHS ${formatAmount(financeMetrics.total_platform_fees_today)}`} tone="neutral" />
              <MetricListRow label="Rider cost today" value={`GHS ${formatAmount(financeMetrics.rider_cost_today)}`} tone="neutral" />
              <MetricListRow label="Cost per delivery" value={`GHS ${formatAmount(financeMetrics.cost_per_delivery_today)}`} tone="neutral" />
              <MetricListRow label="Net margin today" value={`GHS ${formatAmount(financeMetrics.net_margin_today)}`} tone={financeMetrics.net_margin_today >= 0 ? "success" : "accent"} />
              <MetricListRow label="Net margin / order" value={`GHS ${formatAmount(financeMetrics.net_margin_per_order_today)}`} tone={financeMetrics.net_margin_per_order_today >= 0 ? "success" : "accent"} />
            </div>
            <p className="muted">Margin = platform fee minus rider delivery cost on delivered orders.</p>
          </div>

          {/* Wallet float */}
          <div className="card admin-panel-wallet">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label">Wallet float</p>
                <h2>User balances</h2>
              </div>
            </div>
            <div className="compact-list">
              <MetricListRow label="Total wallet balance" value={`GHS ${formatAmount(walletMetrics.total_wallet_balance)}`} tone="neutral" />
              <MetricListRow label="Available" value={`GHS ${formatAmount(walletMetrics.total_available_balance)}`} tone="neutral" />
              <MetricListRow label="Reserved" value={`GHS ${formatAmount(walletMetrics.total_reserved_balance)}`} tone="accent" />
              <MetricListRow label="7-day inflow" value={`GHS ${formatAmount(walletMetrics.inflow_7d)}`} tone="success" />
              <MetricListRow label="7-day outflow" value={`GHS ${formatAmount(walletMetrics.outflow_7d)}`} tone="neutral" />
            </div>
            <div className="stack admin-mini-section">
              <span className="eyebrow-label">Last 7 days</span>
              {(walletMetrics.trend_7d ?? []).map((row) => (
                <div className="compact-row admin-flow-row" key={row.date}>
                  <strong>{new Date(`${row.date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short" })}</strong>
                  <span className="muted">In {formatAmount(row.inflow_mc)} / Out {formatAmount(row.outflow_mc)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* System guardrails */}
          <div className="card admin-control-card">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label">Guardrails</p>
                <h2>System controls</h2>
              </div>
            </div>
            <div className="admin-control-grid">
              <label className="stack">
                <span>Max orders per vendor</span>
                <input
                  type="number" min="2" max="20" step="1"
                  value={settingsDraft.max_orders_per_vendor}
                  onChange={(event) => setSettingsDraft((current) => ({ ...current, max_orders_per_vendor: event.target.value }))}
                />
              </label>
              <label className="stack">
                <span>Max batch size</span>
                <input
                  type="number" min="1" max="2" step="1"
                  value={settingsDraft.max_batch_size}
                  onChange={(event) => setSettingsDraft((current) => ({ ...current, max_batch_size: event.target.value }))}
                />
              </label>
              <label className="stack">
                <span>Rider job limit</span>
                <input
                  type="number" min="1" max="2" step="1"
                  value={settingsDraft.rider_job_limit}
                  onChange={(event) => setSettingsDraft((current) => ({ ...current, rider_job_limit: event.target.value }))}
                />
              </label>
            </div>
            <p className="muted">Global ceilings. Individual vendor and rider caps still apply inside these limits.</p>
            {!settingsValid ? <p className="muted">Use whole numbers. Vendor max: 2–20. Rider limits: 1–2.</p> : null}
            <div className="admin-control-actions">
              <button type="button" onClick={() => onUpdateOperationalSettings(parsedSettingsDraft)} disabled={actionPending || !settingsChanged || !settingsValid}>
                Save controls
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setSettingsDraft({ max_orders_per_vendor: operationalSettings.max_orders_per_vendor ?? 6, max_batch_size: operationalSettings.max_batch_size ?? 2, rider_job_limit: operationalSettings.rider_job_limit ?? 2 })}
                disabled={actionPending || !settingsChanged}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  } else if (activeView === "orders") {
    const orderTableColumns = "140px minmax(0, 0.95fr) minmax(0, 1fr) minmax(0, 0.95fr) 118px 118px 120px 52px";
    content = (
      <div className="admin-content-stack">
        <div className="card admin-page-panel">
          <div className="admin-page-header">
            <div>
              <p className="eyebrow-label">Operations desk</p>
              <h2>Orders</h2>
              <p className="muted">Prioritize live exceptions. Open the drawer for any order and act fast.</p>
            </div>
            <span className="status-pill neutral">{filteredOrders.length} shown</span>
          </div>

          <div className="operational-strip admin-orders-strip">
            <SummaryCard label="Orders today" value={String(todayMetrics.orders_today)} hint="Placed since midnight" />
            <SummaryCard label="Active" value={String(activeOrders.length)} hint="Open orders" />
            <SummaryCard label="Delayed" value={String(delayedOrders.length)} hint="Past threshold" tone="warn" />
            <SummaryCard label="Flagged" value={String(flaggedOrders.length)} hint="Needs review" tone="danger" />
            <SummaryCard
              label="Ready for pickup"
              value={String(readyForPickupOrders.length)}
              hint={readyWithoutRiderOrders.length > 0 ? `${readyWithoutRiderOrders.length} awaiting rider` : "Handoff queue"}
            />
          </div>

          <div className="admin-live-board">
            {liveBoardColumns.map(({ stage, orders }) => (
              <section key={stage} className="card admin-live-column">
                <div className="admin-live-column-header">
                  <div>
                    <p className="eyebrow-label">Live board</p>
                    <h3>{adminLiveStageLabel(stage)}</h3>
                  </div>
                  <span className={`status-pill ${liveStageTone(stage)}`}>{orders.length}</span>
                </div>
                <div className="admin-live-column-body">
                  {orders.slice(0, stage === "delivered" ? 6 : 10).map((order) => {
                    const issueCount = activeIssueCountByOrderId.get(order.id) ?? 0;
                    const tags = problemBadges(order, issueCount);
                    const vendor = vendorMap.get(order.vendor_profile_id);
                    const rider = riderMap.get(order.rider_profile_id);
                    return (
                      <button type="button" key={order.id} className="admin-live-order-card" onClick={() => openDetail("order", order)}>
                        <div className="row-inline">
                          <strong>{orderDisplayCode(order)}</strong>
                          <span className={`status-pill ${statusTone(order.status)}`}>{humanizeStatus(order.status)}</span>
                        </div>
                        <div className="admin-live-order-meta">
                          <span>{order.student_username || shortId(order.student_profile_id)}</span>
                          <span>{profileLabel(vendor)}</span>
                          <span>{order.rider_username || (order.rider_profile_id ? profileLabel(rider) : "Awaiting rider")}</span>
                          <span>{formatDropoffTitle(order) || formatDropoffDisplayAddress(order) || "Drop-off pending"}</span>
                        </div>
                        <div className="row-inline">
                          <strong>GHS {formatAmount(order.total_amount_mc)}</strong>
                          {order.scheduled_for ? <span className="muted">{formatWhen(order.scheduled_for)}</span> : null}
                        </div>
                        {tags.length > 0 ? (
                          <div className="admin-live-order-tags">
                            {tags.map((tag) => (
                              <span key={tag.label} className={`status-pill ${tag.tone} admin-problem-tag`}>{tag.label}</span>
                            ))}
                          </div>
                        ) : null}
                      </button>
                    );
                  })}
                  {orders.length === 0 ? (
                    <div className="empty-state compact">
                      <strong>No {adminLiveStageLabel(stage).toLowerCase()} orders</strong>
                      <p>New activity in this stage will appear here.</p>
                    </div>
                  ) : null}
                </div>
              </section>
            ))}
          </div>

          <div className="admin-toolbar">
            <input value={orderSearch} onChange={(event) => setOrderSearch(event.target.value)} placeholder="Search order code, username, vendor" />
            <select value={orderStatusFilter} onChange={(event) => setOrderStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              {[...new Set((snapshot.latestOrders ?? []).map((row) => row.status))].map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </div>

          <div className="admin-list-table">
            <div className="admin-table-head admin-orders-head" style={{ gridTemplateColumns: orderTableColumns }}>
              <span>Order</span>
              <span>Student</span>
              <span>Vendor</span>
              <span>Rider</span>
              <span>Status</span>
              <span>Amount</span>
              <span>Priority</span>
              <span />
            </div>
            {filteredOrders.map((order) => (
              <div
                key={order.id}
                className={`admin-table-row admin-order-row priority-${orderPriority(order, activeIssueCountByOrderId.get(order.id) ?? 0)}`}
                style={{ gridTemplateColumns: orderTableColumns }}
                role="button"
                tabIndex={0}
                onClick={() => openDetail("order", order)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openDetail("order", order); }
                }}
              >
                <span className="admin-code-cell" title={orderDisplayCode(order)}>{orderDisplayCode(order)}</span>
                <span className="admin-identity-cell" title={order.student_username || shortId(order.student_profile_id)}>{order.student_username || shortId(order.student_profile_id)}</span>
                <span className="admin-identity-cell" title={profileLabel(vendorMap.get(order.vendor_profile_id))}>{profileLabel(vendorMap.get(order.vendor_profile_id))}</span>
                <span className="admin-identity-cell" title={order.rider_username || profileLabel(riderMap.get(order.rider_profile_id))}>{order.rider_username || profileLabel(riderMap.get(order.rider_profile_id))}</span>
                <span className="admin-status-cell"><span className={`status-pill ${statusTone(order.status)}`}>{order.status}</span></span>
                <span className="admin-amount-cell">GHS {formatAmount(order.total_amount_mc)}</span>
                <span className={`status-pill ${issueTone(order, activeIssueCountByOrderId.get(order.id) ?? 0)}`}>{orderIssueLabel(order, activeIssueCountByOrderId.get(order.id) ?? 0)}</span>
                <button type="button" className="secondary compact-button admin-row-action" onClick={(event) => { event.stopPropagation(); openDetail("order", order); }}>
                  Open
                </button>
              </div>
            ))}
            {filteredOrders.length === 0 ? <p className="muted">No records in this view.</p> : null}
          </div>
        </div>
      </div>
    );
  } else if (activeView === "vendors") {
    content = (
      <div className="admin-content-stack">
        <div className="admin-summary-grid">
          <SummaryCard label="Active vendors" value={String((snapshot.vendorApprovals ?? []).filter((row) => row.is_approved).length)} hint="Approved partners" />
          <SummaryCard label="Open stores" value={String((snapshot.vendorApprovals ?? []).filter((row) => row.is_approved && row.is_open !== false).length)} hint="Ready for orders" />
          <SummaryCard label="At capacity" value={String(vendorsAtCapacity.length)} hint="Queues full" tone="warn" />
          <SummaryCard label="Pending approvals" value={String(pendingVendorApplications.length + vendorReviews.length + riderReviews.length)} hint="Awaiting review" tone={pendingVendorApplications.length + vendorReviews.length + riderReviews.length > 0 ? "warn" : undefined} />
          <SummaryCard label="Closed stores" value={String((snapshot.vendorApprovals ?? []).filter((row) => row.is_approved && row.is_open === false).length)} hint="Temporarily paused" />
          <SummaryCard label="Available earnings" value={`GHS ${formatAmount(vendorAvailable)}`} hint="Visible in snapshot" />
        </div>
        {renderRows(
          snapshot.vendorApprovals ?? [],
          ["Vendor", "Approval", "Store", "Load", "Campus", "Available", "On hold"],
          (row) => {
            const earningsRows = (snapshot.vendorEarnings ?? []).filter((earning) => earning.vendor_profile_id === row.id);
            const available = earningsRows.filter((earning) => earning.settlement_status === "available").reduce((sum, earning) => sum + Number(earning.net_amount_mc ?? 0), 0);
            const onHold = earningsRows.filter((earning) => ["on_hold", "pending"].includes(earning.settlement_status)).reduce((sum, earning) => sum + Number(earning.net_amount_mc ?? 0), 0);
            const activeLoad = vendorCapacityLoadById.get(row.id) ?? 0;
            const maxActiveOrders = Number(row.max_active_orders ?? 6);
            const overloaded = row.is_approved && activeLoad >= maxActiveOrders;
            return (
              <>
                <span>{row.business_name || row.full_name || "Vendor"}</span>
                <span><span className={`status-pill ${statusTone(row.status)}`}>{row.status}</span></span>
                <span><span className={`status-pill ${row.is_open === false ? "danger" : "success"}`}>{row.is_open === false ? "closed" : "open"}</span></span>
                <span>
                  <span className="admin-monitor-pill-row">
                    <strong>{activeLoad}/{maxActiveOrders}</strong>
                    {overloaded ? <span className="status-pill danger">Overloaded</span> : null}
                  </span>
                </span>
                <span>{row.campus || "Not set"}</span>
                <span>GHS {formatAmount(available)}</span>
                <span>GHS {formatAmount(onHold)}</span>
              </>
            );
          },
          (row) => openDetail("vendor", row),
        )}
      </div>
    );
  } else if (activeView === "riders") {
    content = (
      <div className="admin-content-stack">
        <div className="admin-summary-grid">
          <SummaryCard label="Online riders" value={String((snapshot.riderVerifications ?? []).filter((row) => row.is_online).length)} hint="Live right now" />
          <SummaryCard label="Idle riders" value={String(idleRiders.length)} hint="Available for dispatch" />
          <SummaryCard label="At active limit" value={String(ridersAtCapacity.length)} hint="Cannot take more" tone="warn" />
          <SummaryCard label="Active deliveries" value={String((snapshot.latestOrders ?? []).filter((row) => ["rider_assigned", "picked_up", "in_transit"].includes(row.status)).length)} hint="Current rider load" />
          <SummaryCard label="Pending verification" value={String(riderReviews.length)} hint="Awaiting review" tone={riderReviews.length > 0 ? "warn" : undefined} />
          <SummaryCard label="Available earnings" value={`GHS ${formatAmount(riderAvailable)}`} hint="Visible in snapshot" />
        </div>
        {renderRows(
          snapshot.riderVerifications ?? [],
          ["Rider", "Verification", "Online", "Current job", "Load", "Available earnings"],
          (row) => {
            const activeJobs = riderCapacityLoadById.get(row.id) ?? 0;
            const currentJob = riderCurrentOrderById.get(row.id) ?? null;
            const available = (snapshot.riderEarnings ?? []).filter((earning) => earning.rider_profile_id === row.id && earning.settlement_status === "available").reduce((sum, earning) => sum + Number(earning.net_amount_mc ?? 0), 0);
            return (
              <>
                <span>{row.username || row.full_name || "Rider"}</span>
                <span><span className={`status-pill ${statusTone(row.status)}`}>{row.status}</span></span>
                <span><span className={`status-pill ${row.is_online ? "success" : "neutral"}`}>{row.is_online ? "online" : "offline"}</span></span>
                <span title={currentJob ? `${orderDisplayCode(currentJob)} · ${humanizeStatus(currentJob.status)}` : "Idle"}>
                  {currentJob ? `${orderDisplayCode(currentJob)} · ${humanizeStatus(currentJob.status)}` : "Idle"}
                </span>
                <span>
                  <span className="admin-monitor-pill-row">
                    <strong>{activeJobs}/{row.max_active_orders ?? 2}</strong>
                    {row.is_online && activeJobs === 0 ? <span className="status-pill neutral">Idle</span> : null}
                  </span>
                </span>
                <span>GHS {formatAmount(available)}</span>
              </>
            );
          },
          (row) => openDetail("rider", row),
        )}
      </div>
    );
  } else if (activeView === "payouts") {
    content = (
      <div className="admin-content-stack">
        <div className="admin-summary-grid">
          <SummaryCard label="Pending count" value={String((snapshot.payoutRequests ?? []).filter((row) => row.status === "requested").length)} hint="Awaiting decision" tone={(snapshot.payoutRequests ?? []).filter((row) => row.status === "requested").length > 0 ? "warn" : undefined} />
          <SummaryCard label="Pending total" value={`GHS ${formatAmount((snapshot.payoutRequests ?? []).filter((row) => row.status === "requested").reduce((sum, row) => sum + Number(row.total_amount_mc ?? 0), 0))}`} hint="Requested" />
          <SummaryCard label="Vendor on hold" value={`GHS ${formatAmount(vendorOnHold)}`} hint="Still clearing" />
          <SummaryCard label="Rider available" value={`GHS ${formatAmount(riderAvailable)}`} hint="Ready to withdraw" />
        </div>
        <div className="sub-tabs">
          {["requested", "approved", "paid", "rejected"].map((tab) => (
            <button key={tab} type="button" className={`tab-chip ${payoutTab === tab ? "active" : ""}`} onClick={() => setPayoutTab(tab)}>
              {tab}
            </button>
          ))}
        </div>
        {renderRows(
          filteredPayouts,
          ["Request", "Actor", "Role", "Amount", "Date", "Status", "Reference"],
          (row) => {
            const beneficiary = row.beneficiary_role === "vendor" ? vendorMap.get(row.beneficiary_profile_id) : riderMap.get(row.beneficiary_profile_id);
            return (
              <>
                <span>{shortId(row.id)}</span>
                <span>{profileLabel(beneficiary)}</span>
                <span>{row.beneficiary_role}</span>
                <span>GHS {formatAmount(row.total_amount_mc)}</span>
                <span>{formatWhen(row.requested_at)}</span>
                <span><span className={`status-pill ${statusTone(row.status)}`}>{row.status}</span></span>
                <span>{row.payout_reference || "Pending"}</span>
              </>
            );
          },
          (row) => openDetail("payout", row),
        )}
      </div>
    );
  } else if (activeView === "issues") {
    content = (
      <div className="admin-content-stack">
        <div className="admin-toolbar">
          <select value={issueStatusFilter} onChange={(event) => setIssueStatusFilter(event.target.value)}>
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="in_review">In review</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </select>
          <select value={issueTypeFilter} onChange={(event) => setIssueTypeFilter(event.target.value)}>
            <option value="all">All types</option>
            <option value="wrong_item">Wrong item</option>
            <option value="missing_item">Missing item</option>
            <option value="not_delivered">Not delivered</option>
            <option value="poor_quality">Poor quality</option>
            <option value="other">Other</option>
          </select>
          <select value={issueVendorFilter} onChange={(event) => setIssueVendorFilter(event.target.value)}>
            <option value="all">All vendors</option>
            {(snapshot.vendorApprovals ?? []).map((row) => (
              <option key={row.id} value={row.id}>{profileLabel(row)}</option>
            ))}
          </select>
          <select value={issueRiderFilter} onChange={(event) => setIssueRiderFilter(event.target.value)}>
            <option value="all">All riders</option>
            {(snapshot.riderVerifications ?? []).map((row) => (
              <option key={row.id} value={row.id}>{profileLabel(row)}</option>
            ))}
          </select>
        </div>
        {renderRows(
          filteredIssues,
          ["Issue", "Order", "Vendor", "Rider", "Created", "Status"],
          (issue) => (
            <>
              <span>{formatIssueType(issue.issue_type)}</span>
              <span>{issue.order?.order_code || shortId(issue.order_id)}</span>
              <span>{profileLabel(vendorMap.get(issue.vendor_profile_id))}</span>
              <span>{profileLabel(riderMap.get(issue.rider_profile_id))}</span>
              <span>{formatWhen(issue.created_at)}</span>
              <span><span className={`status-pill ${issueStatusTone(issue.status)}`}>{formatIssueStatus(issue.status)}</span></span>
            </>
          ),
          (issue) => openDetail("issue", issue),
        )}
      </div>
    );
  } else if (activeView === "approvals") {
    content = (
      <div className="admin-content-stack">
        <div className="sub-tabs">
          <button type="button" className={`tab-chip ${approvalTab === "applications" ? "active" : ""}`} onClick={() => setApprovalTab("applications")}>
            Vendor applications {pendingVendorApplications.length > 0 ? `(${pendingVendorApplications.length})` : ""}
          </button>
          <button type="button" className={`tab-chip ${approvalTab === "vendors" ? "active" : ""}`} onClick={() => setApprovalTab("vendors")}>
            Vendors awaiting approval {vendorReviews.length > 0 ? `(${vendorReviews.length})` : ""}
          </button>
          <button type="button" className={`tab-chip ${approvalTab === "riders" ? "active" : ""}`} onClick={() => setApprovalTab("riders")}>
            Riders awaiting verification {riderReviews.length > 0 ? `(${riderReviews.length})` : ""}
          </button>
        </div>
        {approvalTab === "applications"
          ? renderRows(
            actionableVendorApplications,
            ["Business", "Status", "Campus", "Cuisine", "Submitted"],
            (row) => (
              <>
                <span>{row.business_name || "Vendor application"}</span>
                <span><span className={`status-pill ${statusTone(row.status)}`}>{humanizeStatus(row.status)}</span></span>
                <span>{row.campus || "Not set"}</span>
                <span>{row.cuisine_type || "Not set"}</span>
                <span>{formatWhen(row.submitted_at || row.created_at)}</span>
              </>
            ),
            (row) => openDetail("vendor_application", row),
          )
          : renderRows(
            approvalTab === "vendors" ? vendorReviews : riderReviews,
            ["Name", "Status", "Campus", "Phone", "Created"],
            (row) => (
              <>
                <span>{row.business_name || row.username || row.full_name || "Profile"}</span>
                <span><span className={`status-pill ${statusTone(row.status)}`}>{row.status}</span></span>
                <span>{row.campus || "Not set"}</span>
                <span>{row.phone || "Not set"}</span>
                <span>{formatWhen(row.created_at)}</span>
              </>
            ),
            (row) => openDetail(approvalTab === "vendors" ? "vendor" : "rider", row),
          )}
      </div>
    );
  } else {
    const rows = activityTab === "audit" ? snapshot.adminAuditLogs : snapshot.orderEvents;
    content = (
      <div className="admin-content-stack">
        <div className="sub-tabs">
          <button type="button" className={`tab-chip ${activityTab === "audit" ? "active" : ""}`} onClick={() => setActivityTab("audit")}>Audit log</button>
          <button type="button" className={`tab-chip ${activityTab === "events" ? "active" : ""}`} onClick={() => setActivityTab("events")}>Order events</button>
        </div>
        {renderRows(
          rows,
          ["Timestamp", "Action", "Entity", "Target", "Summary"],
          (row) => (
            <>
              <span>{formatWhen(row.created_at)}</span>
              <span>{row.action || row.event_type}</span>
              <span>{row.target_table || "order_events"}</span>
              <span>{row.target_id ? shortId(row.target_id) : shortId(row.order_id)}</span>
              <span>{row.actor_profile_id ? shortId(row.actor_profile_id) : `${row.from_status ?? "start"} → ${row.to_status ?? "n/a"}`}</span>
            </>
          ),
          (row) => openDetail(activityTab === "audit" ? "activity" : "event", row),
        )}
      </div>
    );
  }

  /* ─── DRAWER CONTENT ─── */
  let drawerContent = null;

  if (selectedDetail?.type === "order") {
    const order = selectedDetail.data;
    const vendor = vendorMap.get(order.vendor_profile_id);
    const rider = riderMap.get(order.rider_profile_id);
    const orderIssueRows = (snapshot.orderIssues ?? []).filter((issue) => issue.order_id === order.id);
    const orderIssues = problemReasons(order, activeIssueCountByOrderId.get(order.id) ?? 0);
    const batchRunSize = activeBatchRunSize(order, snapshot.latestOrders);
    const dropoffTitle = formatDropoffTitle(order);
    const dropoffDisplayAddress = formatDropoffDisplayAddress(order);
    const overrideOptions = adminNextStatusOptions(order);
    const canAssignRider = ["ready_for_pickup", "rider_assigned"].includes(order.status);
    const riderAssignmentOptions = canAssignRider
      ? [
        ...(rider && !assignableRiders.some((candidate) => candidate.id === rider.id) ? [rider] : []),
        ...assignableRiders.filter((candidate) => candidate.id !== rider?.id),
      ]
      : [];
    const assignmentChanged = Boolean(riderAssignmentDraft) && riderAssignmentDraft !== (order.rider_profile_id ?? "");
    drawerContent = (
      <>
        <div className="drawer-header">
          <div>
            <p className="eyebrow-label">Order console</p>
            <h3>{orderDisplayCode(order)}</h3>
            <p className="muted">{orderIssues.length > 0 ? orderIssues.join(" · ") : "No active exceptions."}</p>
          </div>
          <span className={`status-pill ${statusTone(order.status)}`}>{order.status}</span>
        </div>
        <div className="admin-drawer-content">
          <DrawerSection title="Parties">
            <DrawerRow label="Student" value={order.student_username || shortId(order.student_profile_id)} />
            <DrawerRow label="Vendor" value={profileLabel(vendor)} />
            <DrawerRow label="Rider" value={order.rider_username || profileLabel(rider)} />
            <DrawerRow label="Issue state" value={orderIssueLabel(order, activeIssueCountByOrderId.get(order.id) ?? 0)} />
          </DrawerSection>
          <DrawerSection title="Fulfillment">
            <DrawerRow label="Drop-off" value={dropoffTitle || dropoffDisplayAddress || "Not set"} />
            {dropoffDisplayAddress && dropoffDisplayAddress !== dropoffTitle ? <DrawerRow label="Display address" value={dropoffDisplayAddress} /> : null}
            {order.dropoff_location_code ? (
              <div className="detail-row detail-row-subtle">
                <span>Code</span>
                <span className="dropoff-secondary-code">{order.dropoff_location_code}</span>
              </div>
            ) : null}
            {order.dropoff_zone ? <DrawerRow label="Zone" value={formatDropoffZone(order.dropoff_zone)} /> : null}
            {order.dropoff_room_note ? <DrawerRow label="Room note" value={order.dropoff_room_note} /> : null}
            {batchRunSize > 1 ? <DrawerRow label="Pickup run" value={`${batchRunSize} orders, same rider`} /> : null}
            <DrawerRow label="Placed" value={formatWhen(order.placed_at)} />
            <DrawerRow label="Ready" value={formatWhen(order.ready_at)} />
            <DrawerRow label="Picked up" value={formatWhen(order.picked_up_at)} />
            <DrawerRow label="Delivered" value={formatWhen(order.delivered_at)} />
          </DrawerSection>
          <DrawerSection title="Settlement">
            <DrawerRow label="Amount" value={`GHS ${formatAmount(order.total_amount_mc)}`} />
            <DrawerRow label="Platform fee" value={`GHS ${formatAmount(order.platform_fee_amount)}`} />
            <DrawerRow label="Vendor net" value={`GHS ${formatAmount(order.vendor_net_amount)}`} />
            <DrawerRow label="Rider earning" value={`GHS ${formatAmount(order.rider_earning_amount)}`} />
          </DrawerSection>
          <DrawerSection title="Intervention">
            <label className="stack">
              <span>Admin note</span>
              <textarea rows={3} value={orderActionNote} onChange={(event) => setOrderActionNote(event.target.value)} placeholder="What are you changing and why?" />
            </label>
            <div className="admin-order-tools">
              {canAssignRider ? (
                <div className="admin-order-tools-grid">
                  <label className="stack admin-order-rider-select">
                    <span>{order.rider_profile_id ? "Reassign rider" : "Assign rider"}</span>
                    <select value={riderAssignmentDraft} onChange={(event) => setRiderAssignmentDraft(event.target.value)}>
                      <option value="">Choose rider</option>
                      {riderAssignmentOptions.map((candidate) => (
                        <option key={candidate.id} value={candidate.id}>
                          {profileLabel(candidate)} · {riderCapacityLoadById.get(candidate.id) ?? 0}/{candidate.max_active_orders ?? 2}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="button" onClick={() => onAssignRider(order.id, riderAssignmentDraft, orderActionNote, order.rider_profile_id)} disabled={actionPending || !assignmentChanged}>
                    {order.rider_profile_id ? "Reassign rider" : "Assign rider"}
                  </button>
                </div>
              ) : null}
              {overrideOptions.length > 0 ? (
                <div className="admin-order-tools-grid">
                  <label className="stack">
                    <span>Override status</span>
                    <select value={orderOverrideStatus} onChange={(event) => setOrderOverrideStatus(event.target.value)}>
                      <option value="">Choose action</option>
                      {overrideOptions.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </label>
                  <button type="button" className="secondary" onClick={() => onOverrideOrderStatus(order.id, orderOverrideStatus, orderActionNote)} disabled={actionPending || !orderOverrideStatus}>
                    Apply override
                  </button>
                </div>
              ) : null}
            </div>
            <p className="muted">All manual actions are recorded in the admin audit log.</p>
          </DrawerSection>
          {orderIssueRows.length > 0 ? (
            <DrawerSection title="Reported issues">
              {orderIssueRows.map((issue) => (
                <div className="compact-row" key={issue.id}>
                  <div>
                    <strong>{formatIssueType(issue.issue_type)}</strong>
                    <p className="muted">{formatIssueStatus(issue.status)} · {formatWhen(issue.created_at)}</p>
                    {issue.description ? <p className="muted">{issue.description}</p> : null}
                  </div>
                  <button type="button" className="secondary compact-button" onClick={() => openDetail("issue", issue)}>View issue</button>
                </div>
              ))}
            </DrawerSection>
          ) : null}
        </div>
        <div className="actions admin-drawer-actions">
          <button type="button" onClick={() => onFlagOrderAttention(order.id, !order.needs_admin_attention)} disabled={actionPending}>
            {order.needs_admin_attention ? "Clear attention flag" : "Flag for attention"}
          </button>
          {canReleaseRiderClaim(order) ? (
            <button type="button" className="secondary" onClick={() => onReleaseRiderClaim(order.id, orderActionNote)} disabled={actionPending}>Release rider claim</button>
          ) : null}
          {canCancelOrder(order) ? (
            <button type="button" className="secondary" onClick={() => onCancelOrder(order.id, orderActionNote)} disabled={actionPending}>Cancel order</button>
          ) : null}
          {canMarkEarningsAvailable(snapshot, order) ? (
            <button type="button" className="secondary" onClick={() => onMarkEarningsAvailable(order.id)} disabled={actionPending}>Mark earnings available</button>
          ) : null}
        </div>
      </>
    );
  }

  if (selectedDetail?.type === "issue") {
    const issue = selectedDetail.data;
    const issueOrder = (snapshot.latestOrders ?? []).find((row) => row.id === issue.order_id) ?? null;
    async function handleIssueAction(nextStatus) {
      setIssueActionPending(true);
      try { await onUpdateOrderIssue(issue.id, nextStatus, adminNote); } finally { setIssueActionPending(false); }
    }
    drawerContent = (
      <>
        <div className="drawer-header">
          <div>
            <p className="eyebrow-label">Issue review</p>
            <h3>{formatIssueType(issue.issue_type)}</h3>
            <p className="muted">{issue.order?.order_code || shortId(issue.order_id)}</p>
          </div>
          <span className={`status-pill ${issueStatusTone(issue.status)}`}>{formatIssueStatus(issue.status)}</span>
        </div>
        <div className="admin-drawer-content">
          <DrawerSection title="Issue">
            <DrawerRow label="Order" value={issue.order?.order_code || shortId(issue.order_id)} />
            <DrawerRow label="Status" value={formatIssueStatus(issue.status)} />
            <DrawerRow label="Reported" value={formatWhen(issue.created_at)} />
            <DrawerRow label="Vendor" value={profileLabel(vendorMap.get(issue.vendor_profile_id))} />
            <DrawerRow label="Rider" value={profileLabel(riderMap.get(issue.rider_profile_id))} />
            {issue.description ? <DrawerRow label="Description" value={issue.description} /> : null}
            {issueOrder?.dropoff_location_name || issueOrder?.dropoff_display_address ? (
              <DrawerRow label="Drop-off" value={issueOrder?.dropoff_location_name || issueOrder?.dropoff_display_address} />
            ) : null}
          </DrawerSection>
          <DrawerSection title="Resolution">
            <label className="stack">
              <span>Resolution note</span>
              <textarea rows={4} value={adminNote} onChange={(event) => setAdminNote(event.target.value)} placeholder="Optional note for this decision" />
            </label>
          </DrawerSection>
        </div>
        <div className="actions admin-drawer-actions">
          <button type="button" className="secondary" onClick={() => handleIssueAction("in_review")} disabled={actionPending || issueActionPending || issue.status === "in_review"}>
            Mark in review
          </button>
          <button type="button" onClick={() => handleIssueAction("resolved")} disabled={actionPending || issueActionPending || issue.status === "resolved"}>
            Resolve
          </button>
          <button type="button" className="secondary" onClick={() => handleIssueAction("rejected")} disabled={actionPending || issueActionPending || issue.status === "rejected"}>
            Reject
          </button>
          {issueOrder ? (
            <button type="button" className="secondary" onClick={() => openDetail("order", issueOrder)} disabled={actionPending || issueActionPending}>
              Open order
            </button>
          ) : null}
        </div>
      </>
    );
  }

  if (selectedDetail?.type === "vendor_application") {
    const application = selectedDetail.data;
    const linkedVendor = vendorMap.get(application.linked_profile_id);
    const actionNeededDisabled = actionPending || adminNote.trim() === "";

    drawerContent = (
      <>
        <div className="drawer-header">
          <div>
            <p className="eyebrow-label">Vendor application</p>
            <h3>{application.business_name || "Vendor application"}</h3>
            <p className="muted">{application.application_code} · {application.email}</p>
          </div>
          <span className={`status-pill ${statusTone(application.status)}`}>{humanizeStatus(application.status)}</span>
        </div>
        <div className="admin-drawer-content">
          <DrawerSection title="Application details">
            <DrawerRow label="Contact" value={application.contact_name || "n/a"} />
            <DrawerRow label="Phone" value={application.phone || "n/a"} />
            <DrawerRow label="Campus" value={application.campus || "n/a"} />
            <DrawerRow label="Operating area" value={application.operating_area || "n/a"} />
            <DrawerRow label="Cuisine" value={application.cuisine_type || "n/a"} />
            <DrawerRow label="Submitted" value={formatWhen(application.submitted_at || application.created_at)} />
            <DrawerRow label="Reviewed" value={formatWhen(application.reviewed_at)} />
            <DrawerRow label="Linked vendor account" value={linkedVendor ? profileLabel(linkedVendor) : application.linked_profile_id ? shortId(application.linked_profile_id) : "Not linked"} />
            <DrawerRow label="Description" value={application.business_description || "Not provided"} />
          </DrawerSection>
          <DrawerSection title="Review note">
            <label className="stack">
              <span>Applicant-facing note</span>
              <textarea rows={4} value={adminNote} onChange={(event) => setAdminNote(event.target.value)} placeholder="Explain what is missing, what was approved, or why this was rejected." />
            </label>
            <p className="muted">A note is required when marking an application as action needed.</p>
          </DrawerSection>
        </div>
        <div className="actions admin-drawer-actions">
          <button type="button" onClick={() => onReviewVendorApplication(application.id, "approved", adminNote)} disabled={actionPending}>
            Approve application
          </button>
          <button type="button" className="secondary" onClick={() => onReviewVendorApplication(application.id, "action_needed", adminNote)} disabled={actionNeededDisabled}>
            Mark action needed
          </button>
          <button type="button" className="secondary" onClick={() => onReviewVendorApplication(application.id, "rejected", adminNote)} disabled={actionPending}>
            Reject application
          </button>
        </div>
      </>
    );
  }

  if (selectedDetail?.type === "vendor" || selectedDetail?.type === "rider") {
    const row = selectedDetail.data;
    const isVendor = selectedDetail.type === "vendor";
    const currentLoad = isVendor ? (vendorCapacityLoadById.get(row.id) ?? 0) : (riderCapacityLoadById.get(row.id) ?? 0);
    const minCapacity = isVendor ? 2 : 1;
    const maxCapacity = isVendor ? 20 : 2;
    const currentCapacity = Number(row.max_active_orders ?? (isVendor ? 6 : 2));
    const parsedCapacityDraft = Number(capacityDraft);
    const capacityChanged = capacityDraft !== "" && parsedCapacityDraft !== currentCapacity;
    const capacityValid = Number.isInteger(parsedCapacityDraft) && parsedCapacityDraft >= minCapacity && parsedCapacityDraft <= maxCapacity;
    const vendorApprovalActionable = isVendor && row.status === "pending";
    drawerContent = (
      <>
        <div className="drawer-header">
          <div>
            <p className="eyebrow-label">{isVendor ? "Vendor" : "Rider"}</p>
            <h3>{row.business_name || row.username || row.full_name || "Profile"}</h3>
          </div>
          <span className={`status-pill ${statusTone(row.status)}`}>{row.status}</span>
        </div>
        <div className="detail-list compact">
          <DrawerRow label="Campus" value={row.campus || "Not set"} />
          <DrawerRow label="Phone" value={row.phone || "Not set"} />
          <DrawerRow label="Created" value={formatWhen(row.created_at)} />
          {!isVendor ? <DrawerRow label="Online" value={row.is_online ? "Online" : "Offline"} /> : null}
        </div>
        <div className="stack">
          <label className="stack">
            <span>Max active orders</span>
            <input type="number" min={minCapacity} max={maxCapacity} step="1" value={capacityDraft} onChange={(event) => setCapacityDraft(event.target.value)} />
          </label>
          <p className="muted">Current load {currentLoad} / {currentCapacity}</p>
          {!capacityValid ? (
            <p className="muted">
              {isVendor ? "Set a vendor cap between 2 and 20." : "Set a rider cap between 1 and 2."}
            </p>
          ) : null}
          <div className="actions">
            <button
              type="button"
              onClick={() => {
                if (isVendor) { onSetVendorCapacity(row.id, parsedCapacityDraft); } else { onSetRiderCapacity(row.id, parsedCapacityDraft); }
              }}
              disabled={actionPending || !capacityChanged || !capacityValid}
            >
              Save capacity
            </button>
            <button type="button" className="secondary" onClick={() => setCapacityDraft(String(currentCapacity))} disabled={actionPending || !capacityChanged}>
              Cancel
            </button>
          </div>
        </div>
        <div className="actions">
          {isVendor ? (
            vendorApprovalActionable ? (
              <>
                <button type="button" onClick={() => onSetVendorApproval(row.id, true)} disabled={actionPending}>Approve</button>
                <button type="button" className="secondary" onClick={() => onSetVendorApproval(row.id, false)} disabled={actionPending}>Reject</button>
              </>
            ) : (
              <p className="muted">Approval already finalized for this vendor.</p>
            )
          ) : (
            <>
              <button type="button" onClick={() => onSetRiderVerification(row.id, true)} disabled={actionPending}>Verify</button>
              <button type="button" className="secondary" onClick={() => onSetRiderVerification(row.id, false)} disabled={actionPending}>Reject</button>
            </>
          )}
        </div>
      </>
    );
  }

  if (selectedDetail?.type === "payout") {
    const payout = selectedDetail.data;
    const beneficiary = payout.beneficiary_role === "vendor" ? vendorMap.get(payout.beneficiary_profile_id) : riderMap.get(payout.beneficiary_profile_id);
    drawerContent = (
      <>
        <div className="drawer-header">
          <div>
            <p className="eyebrow-label">Payout</p>
            <h3>{shortId(payout.id)}</h3>
          </div>
          <span className={`status-pill ${statusTone(payout.status)}`}>{payout.status}</span>
        </div>
        <div className="detail-list compact">
          <DrawerRow label="Beneficiary" value={profileLabel(beneficiary)} />
          <DrawerRow label="Role" value={payout.beneficiary_role || "n/a"} />
          <DrawerRow label="Amount" value={`GHS ${formatAmount(payout.total_amount_mc)}`} />
          <DrawerRow label="Requested" value={formatWhen(payout.requested_at)} />
          <DrawerRow label="Approved" value={formatWhen(payout.approved_at)} />
          <DrawerRow label="Rejected" value={formatWhen(payout.rejected_at)} />
          <DrawerRow label="Paid" value={formatWhen(payout.paid_at)} />
          <DrawerRow label="Reference" value={payout.payout_reference || "Pending"} />
        </div>
        <div className="stack">
          <label className="stack">
            <span>Admin note</span>
            <textarea rows={3} value={adminNote} onChange={(event) => setAdminNote(event.target.value)} placeholder="Optional note" />
          </label>
          <label className="stack">
            <span>Payout reference</span>
            <input value={payoutReference} onChange={(event) => setPayoutReference(event.target.value)} placeholder="Bank or MoMo reference" />
          </label>
        </div>
        <div className="actions">
          {payout.status === "requested" ? (
            <button type="button" onClick={() => onApprovePayout(payout.id, adminNote)} disabled={actionPending}>Approve</button>
          ) : null}
          {["requested", "approved"].includes(payout.status) ? (
            <button type="button" className="secondary" onClick={() => onRejectPayout(payout.id, adminNote)} disabled={actionPending}>Reject</button>
          ) : null}
          {payout.status === "approved" ? (
            <button type="button" onClick={() => onMarkPayoutPaid(payout.id, payoutReference, adminNote)} disabled={actionPending}>Mark paid</button>
          ) : null}
        </div>
      </>
    );
  }

  if (selectedDetail?.type === "activity" || selectedDetail?.type === "event") {
    const row = selectedDetail.data;
    drawerContent = (
      <>
        <div className="drawer-header">
          <div>
            <p className="eyebrow-label">{selectedDetail.type === "activity" ? "Audit" : "Order event"}</p>
            <h3>{row.action || row.event_type}</h3>
          </div>
          <span className="status-pill neutral">{formatWhen(row.created_at)}</span>
        </div>
        <div className="detail-list compact">
          <DrawerRow label="Actor" value={row.actor_profile_id ? shortId(row.actor_profile_id) : "n/a"} />
          <DrawerRow label="Entity" value={row.target_table || "order_events"} />
          <DrawerRow label="Target" value={row.target_id ? shortId(row.target_id) : shortId(row.order_id)} />
          <DrawerRow label="Summary" value={row.actor_profile_id ? (row.action || row.event_type) : `${row.from_status ?? "start"} → ${row.to_status ?? "n/a"}`} />
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar
        roleLabel="Admin Dashboard"
        profileName={profileName}
        profileUsername={profileUsername}
        profileAvatarUrl={profileAvatarUrl}
        unreadNotificationCount={unreadNotificationCount}
        notificationsOpen={notificationsOpen}
        refreshPending={refreshPending}
        onToggleNotifications={onToggleNotifications}
        onRefresh={onRefresh}
        onOpenProfile={onOpenProfile}
        onOpenSupport={onOpenSupport}
        onOpenTerms={onOpenTerms}
        onSignOut={onSignOut}
      />
      <section className={`admin-shell ${selectedDetail ? "drawer-open" : ""}`}>

        {/* ─── SIDEBAR ─── */}
        <aside className="card admin-sidebar admin-command-sidebar">
          <div>
            <p className="eyebrow" style={{ color: "#0f9e78", fontWeight: 700, letterSpacing: "0.1em", fontSize: "0.7rem" }}>ChopBox</p>
            <h2 style={{ fontWeight: 800, marginTop: "2px" }}>Control tower</h2>
            <p className="muted" style={{ fontSize: "0.82rem" }}>Ops, risk, finance, approvals.</p>
          </div>

          {/* Attention summary in sidebar */}
          {(problematicOrders.length > 0 || pendingVendorApplications.length + vendorReviews.length + riderReviews.length > 0) ? (
            <div style={{ padding: "10px 12px", background: "rgba(239,68,68,0.07)", borderRadius: "8px", borderLeft: "3px solid #ef4444", marginTop: "4px" }}>
              {problematicOrders.length > 0 ? (
                <p style={{ margin: "0 0 4px", fontSize: "0.78rem", fontWeight: 700, color: "#b91c1c" }}>
                  {problematicOrders.length} order{problematicOrders.length === 1 ? "" : "s"} need attention
                </p>
              ) : null}
              {pendingVendorApplications.length + vendorReviews.length + riderReviews.length > 0 ? (
                <p style={{ margin: 0, fontSize: "0.78rem", color: "#d97706", fontWeight: 600 }}>
                  {pendingVendorApplications.length + vendorReviews.length + riderReviews.length} approval{pendingVendorApplications.length + vendorReviews.length + riderReviews.length === 1 ? "" : "s"} pending
                </p>
              ) : null}
            </div>
          ) : (
            <div style={{ padding: "8px 12px", background: "rgba(15,158,120,0.07)", borderRadius: "8px", borderLeft: "3px solid #0f9e78" }}>
              <p style={{ margin: 0, fontSize: "0.78rem", fontWeight: 600, color: "#0f6e56" }}>All clear</p>
            </div>
          )}

          <nav className="admin-nav">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const hasBadge = (item.id === "approvals" && pendingVendorApplications.length + vendorReviews.length + riderReviews.length > 0)
                || (item.id === "payouts" && (snapshot.payoutRequests ?? []).filter((r) => r.status === "requested").length > 0)
                || (item.id === "issues" && activeReportedIssues.length > 0)
                || (item.id === "orders" && problematicOrders.length > 0);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`secondary admin-nav-item ${activeView === item.id ? "active" : ""}`}
                  onClick={() => { setActiveView(item.id); setSelectedDetail(null); }}
                  style={hasBadge && activeView !== item.id ? { fontWeight: 700 } : {}}
                >
                  <Icon size={15} strokeWidth={1.9} />
                  {item.label}
                  {hasBadge ? (
                    <span style={{
                      marginLeft: "auto",
                      display: "inline-block",
                      width: "7px",
                      height: "7px",
                      borderRadius: "50%",
                      background: item.id === "orders" ? "#ef4444" : "#f59e0b",
                      flexShrink: 0,
                    }} />
                  ) : null}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* ─── MAIN ─── */}
        <div className="admin-main">
          {content}
        </div>

        {/* ─── DRAWER ─── */}
        {selectedDetail ? (
          <div className="admin-drawer-overlay" onClick={() => setSelectedDetail(null)}>
            <aside className="card admin-drawer" onClick={(event) => event.stopPropagation()}>
              <button type="button" className="secondary compact-button admin-back-button" onClick={() => setSelectedDetail(null)}>
                <ArrowLeft size={15} strokeWidth={1.9} />
                Back to {activeViewLabel}
              </button>
              {drawerContent}
            </aside>
          </div>
        ) : null}
      </section>
    </>
  );
}
