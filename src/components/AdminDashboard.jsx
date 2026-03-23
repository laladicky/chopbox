import { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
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

const NAV_ITEMS = [
  { id: "overview", label: "Overview" },
  { id: "orders", label: "Orders" },
  { id: "vendors", label: "Vendors" },
  { id: "riders", label: "Riders" },
  { id: "payouts", label: "Payouts" },
  { id: "issues", label: "Issues & disputes" },
  { id: "approvals", label: "Approvals" },
  { id: "activity", label: "Activity log" },
];

function formatAmount(value) {
  return Number(value ?? 0).toFixed(2);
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
  if (["requested", "ready_for_pickup", "rider_assigned", "picked_up", "in_transit", "on_hold", "pending"].includes(status)) return "accent";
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

function SummaryCard({ label, value, hint }) {
  return (
    <div className="nested summary-tile">
      <span className="eyebrow-label">{label}</span>
      <strong>{value}</strong>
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
  onCancelOrder,
  onSetVendorApproval,
  onSetVendorCapacity,
  onSetRiderVerification,
  onSetRiderCapacity,
  onUpdateOrderIssue,
  onApprovePayout,
  onRejectPayout,
  onMarkPayoutPaid,
  actionPending,
}) {
  const [activeView, setActiveView] = useState("overview");
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [approvalTab, setApprovalTab] = useState("vendors");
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
  const activeViewLabel = NAV_ITEMS.find((item) => item.id === activeView)?.label || "Queue";
  const operationalOrders = snapshot.operationalOrders ?? snapshot.latestOrders ?? [];
  const metrics = snapshot.metrics ?? {
    topStrip: {
      active_orders: 0,
      ready_for_pickup: 0,
      delayed_orders: 0,
      flagged_orders: 0,
      active_riders: 0,
      riders_at_capacity: 0,
      vendors_at_capacity: 0,
    },
    zones: [],
    issues: {
      open_count: 0,
      by_type: [],
      top_vendors: [],
      top_riders: [],
    },
    performance: {
      avg_order_to_pickup_minutes: null,
      avg_pickup_to_delivery_minutes: null,
    },
  };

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

  const vendorAvailable = (snapshot.vendorEarnings ?? [])
    .filter((row) => row.settlement_status === "available")
    .reduce((sum, row) => sum + Number(row.net_amount_mc ?? 0), 0);
  const vendorOnHold = (snapshot.vendorEarnings ?? [])
    .filter((row) => ["on_hold", "pending"].includes(row.settlement_status))
    .reduce((sum, row) => sum + Number(row.net_amount_mc ?? 0), 0);
  const riderAvailable = (snapshot.riderEarnings ?? [])
    .filter((row) => row.settlement_status === "available")
    .reduce((sum, row) => sum + Number(row.net_amount_mc ?? 0), 0);
  const todayRevenue = (snapshot.latestOrders ?? []).reduce((sum, order) => {
    if (!order.delivered_at) return sum;
    const delivered = new Date(order.delivered_at);
    const now = new Date();
    const isToday = delivered.getFullYear() === now.getFullYear()
      && delivered.getMonth() === now.getMonth()
      && delivered.getDate() === now.getDate();
    return isToday ? sum + Number(order.platform_fee_amount ?? 0) : sum;
  }, 0);

  const filteredOrders = [...(snapshot.latestOrders ?? [])]
    .filter((order) => {
      const matchesStatus = orderStatusFilter === "all" || order.status === orderStatusFilter;
      const haystack = [
        order.order_code,
        order.student_username,
        order.rider_username,
        vendorMap.get(order.vendor_profile_id)?.business_name,
        vendorMap.get(order.vendor_profile_id)?.full_name,
        order.delivery_location,
        order.dropoff_location_code,
        order.dropoff_location_name,
        order.dropoff_zone,
        order.dropoff_room_note,
        order.dropoff_display_address,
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

  useEffect(() => {
    if (!selectedDetail) return;

    if (selectedDetail.type === "vendor") {
      const nextRow = (snapshot.vendorApprovals ?? []).find((row) => row.id === selectedDetail.data.id);
      if (nextRow && nextRow !== selectedDetail.data) {
        setSelectedDetail({ type: "vendor", data: nextRow });
        setCapacityDraft(String(nextRow.max_active_orders ?? 6));
      }
      return;
    }

    if (selectedDetail.type === "rider") {
      const nextRow = (snapshot.riderVerifications ?? []).find((row) => row.id === selectedDetail.data.id);
      if (nextRow && nextRow !== selectedDetail.data) {
        setSelectedDetail({ type: "rider", data: nextRow });
        setCapacityDraft(String(nextRow.max_active_orders ?? 2));
      }
      return;
    }

    if (selectedDetail.type === "order") {
      const nextRow = (snapshot.latestOrders ?? []).find((row) => row.id === selectedDetail.data.id);
      if (nextRow && nextRow !== selectedDetail.data) {
        setSelectedDetail({ type: "order", data: nextRow });
      }
      return;
    }

    if (selectedDetail.type === "issue") {
      const nextRow = (snapshot.orderIssues ?? []).find((row) => row.id === selectedDetail.data.id);
      if (nextRow && nextRow !== selectedDetail.data) {
        setSelectedDetail({ type: "issue", data: nextRow });
        setAdminNote(nextRow.resolution_note || "");
      }
      return;
    }

    if (selectedDetail.type === "payout") {
      const nextRow = (snapshot.payoutRequests ?? []).find((row) => row.id === selectedDetail.data.id);
      if (nextRow && nextRow !== selectedDetail.data) {
        setSelectedDetail({ type: "payout", data: nextRow });
      }
    }
  }, [selectedDetail, snapshot]);

  function openDetail(type, data) {
    setSelectedDetail({ type, data });
    setAdminNote(data?.admin_note || data?.resolution_note || "");
    setPayoutReference(data?.payout_reference || "");
    setCapacityDraft(type === "vendor" ? String(data?.max_active_orders ?? 6) : type === "rider" ? String(data?.max_active_orders ?? 2) : "");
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

  if (activeView === "overview") {
    content = (
      <div className="admin-content-stack">
        <div className="admin-summary-grid">
          <SummaryCard label="Active orders" value={String(metrics.topStrip.active_orders)} hint="Open operational flow" />
          <SummaryCard label="Ready for pickup" value={String(metrics.topStrip.ready_for_pickup)} hint="Pickup queue" />
          <SummaryCard label="Delayed orders" value={String(metrics.topStrip.delayed_orders)} hint="Past threshold" />
          <SummaryCard label="Flagged orders" value={String(metrics.topStrip.flagged_orders)} hint="Issue-linked orders" />
          <SummaryCard label="Active riders" value={String(metrics.topStrip.active_riders)} hint="Verified and online" />
          <SummaryCard label="Riders at capacity" value={String(metrics.topStrip.riders_at_capacity)} hint="Cannot take more now" />
          <SummaryCard label="Vendors at capacity" value={String(metrics.topStrip.vendors_at_capacity)} hint="Queue is full" />
        </div>
        <div className="admin-board-grid">
          <div className="card">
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
              {(metrics.zones ?? []).length === 0 ? <p className="muted">No active zone load right now.</p> : null}
            </div>
          </div>
          <div className="card">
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
            {(metrics.issues.top_riders ?? []).length > 0 ? (
              <div className="stack admin-mini-section">
                <span className="eyebrow-label">Most affected riders</span>
                {(metrics.issues.top_riders ?? []).map((row) => (
                  <div className="row-inline" key={row.profile_id}>
                    <strong>{profileLabel(riderMap.get(row.profile_id))}</strong>
                    <span className="muted">{row.issue_count} issues</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
          <div className="card">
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
            <p className="muted">Approximate averages from recent delivered orders.</p>
          </div>
        </div>
        <div className="admin-board-grid">
          <div className="card admin-primary-board">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label">Needs attention now</p>
                <h2>Operations queue</h2>
              </div>
              <button type="button" className="secondary compact-button" onClick={() => setActiveView("orders")}>
                Open orders
              </button>
            </div>
            <div className="list">
              {problematicOrders.slice(0, 6).map((order) => (
                <button type="button" className="admin-row" key={order.id} onClick={() => jumpToDetail("orders", "order", order)}>
                  <div>
                    <strong>{orderDisplayCode(order)}</strong>
                    <p className="muted">{order.reasons.join(" | ")}</p>
                  </div>
                  <span className={`status-pill ${statusTone(order.status)}`}>{order.status}</span>
                </button>
              ))}
              {problematicOrders.length === 0 ? <p className="muted">No issues right now.</p> : null}
            </div>
          </div>
          <div className="card">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label">Payout desk</p>
                <h2>Recent payout requests</h2>
              </div>
              <button type="button" className="secondary compact-button" onClick={() => setActiveView("payouts")}>
                Open payouts
              </button>
            </div>
            <div className="list">
              {filteredPayouts.slice(0, 6).map((row) => (
                <button type="button" className="admin-row" key={row.id} onClick={() => jumpToDetail("payouts", "payout", row)}>
                  <div>
                    <strong>{shortId(row.id)}</strong>
                    <p className="muted">{row.beneficiary_role} | GHS {formatAmount(row.total_amount_mc)}</p>
                  </div>
                  <span className={`status-pill ${statusTone(row.status)}`}>{row.status}</span>
                </button>
              ))}
              {filteredPayouts.length === 0 ? <p className="muted">No payouts in this queue.</p> : null}
            </div>
          </div>
          <div className="card">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label">Approvals</p>
                <h2>Pending reviews</h2>
              </div>
              <button type="button" className="secondary compact-button" onClick={() => setActiveView("approvals")}>
                Open approvals
              </button>
            </div>
            <div className="list">
              {vendorReviews.slice(0, 4).map((row) => (
                <button type="button" className="admin-row" key={row.id} onClick={() => jumpToDetail("approvals", "vendor", row)}>
                  <div>
                    <strong>{row.business_name || row.full_name || "Vendor"}</strong>
                    <p className="muted">Vendor | {row.campus || "Campus not set"}</p>
                  </div>
                  <span className="status-pill accent">Pending</span>
                </button>
              ))}
              {riderReviews.slice(0, 4).map((row) => (
                <button type="button" className="admin-row" key={row.id} onClick={() => jumpToDetail("approvals", "rider", row)}>
                  <div>
                    <strong>{row.username || row.full_name || "Rider"}</strong>
                    <p className="muted">Rider | {row.campus || "Campus not set"}</p>
                  </div>
                  <span className="status-pill accent">Pending</span>
                </button>
              ))}
              {vendorReviews.length === 0 && riderReviews.length === 0 ? <p className="muted">No pending approvals.</p> : null}
            </div>
          </div>
          <div className="card">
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
                    <p className="muted">{row.status} | GHS {formatAmount(row.credits_issued_mc)}</p>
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
              <p className="muted">Prioritize live exceptions, open the drawer fast, and keep the queue moving.</p>
            </div>
            <span className="status-pill neutral">{filteredOrders.length} shown</span>
          </div>
          <div className="operational-strip admin-orders-strip">
            <SummaryCard label="Active" value={String(activeOrders.length)} hint="Open orders" />
            <SummaryCard label="Delayed" value={String(delayedOrders.length)} hint="Past threshold" />
            <SummaryCard label="Flagged" value={String(flaggedOrders.length)} hint="Needs review" />
            <SummaryCard
              label="Ready for pickup"
              value={String(readyForPickupOrders.length)}
              hint={readyWithoutRiderOrders.length > 0 ? `${readyWithoutRiderOrders.length} awaiting rider` : "Handoff queue"}
            />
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
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openDetail("order", order);
                  }
                }}
              >
                <span className="admin-code-cell" title={orderDisplayCode(order)}>{orderDisplayCode(order)}</span>
                <span className="admin-identity-cell" title={order.student_username || shortId(order.student_profile_id)}>
                  {order.student_username || shortId(order.student_profile_id)}
                </span>
                <span className="admin-identity-cell" title={profileLabel(vendorMap.get(order.vendor_profile_id))}>
                  {profileLabel(vendorMap.get(order.vendor_profile_id))}
                </span>
                <span className="admin-identity-cell" title={order.rider_username || profileLabel(riderMap.get(order.rider_profile_id))}>
                  {order.rider_username || profileLabel(riderMap.get(order.rider_profile_id))}
                </span>
                <span className="admin-status-cell">
                  <span className={`status-pill ${statusTone(order.status)}`}>{order.status}</span>
                </span>
                <span className="admin-amount-cell">GHS {formatAmount(order.total_amount_mc)}</span>
                <span className={`status-pill ${issueTone(order, activeIssueCountByOrderId.get(order.id) ?? 0)}`}>{orderIssueLabel(order, activeIssueCountByOrderId.get(order.id) ?? 0)}</span>
                <button
                  type="button"
                  className="secondary compact-button admin-row-action"
                  onClick={(event) => {
                    event.stopPropagation();
                    openDetail("order", order);
                  }}
                >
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
          <SummaryCard label="At capacity" value={String(vendorsAtCapacity.length)} hint="Queues are full" />
          <SummaryCard label="Pending approvals" value={String(vendorReviews.length)} hint="Awaiting review" />
          <SummaryCard label="Rejected vendors" value={String((snapshot.vendorApprovals ?? []).filter((row) => row.rejected_at).length)} hint="Need correction" />
          <SummaryCard label="Available earnings" value={`GHS ${formatAmount(vendorAvailable)}`} hint="Visible in snapshot" />
        </div>
        {renderRows(
          snapshot.vendorApprovals ?? [],
          ["Vendor", "Status", "Campus", "Load", "Available", "On hold", "Last active"],
          (row) => {
            const earningsRows = (snapshot.vendorEarnings ?? []).filter((earning) => earning.vendor_profile_id === row.id);
            const available = earningsRows.filter((earning) => earning.settlement_status === "available").reduce((sum, earning) => sum + Number(earning.net_amount_mc ?? 0), 0);
            const onHold = earningsRows.filter((earning) => ["on_hold", "pending"].includes(earning.settlement_status)).reduce((sum, earning) => sum + Number(earning.net_amount_mc ?? 0), 0);
            const activeLoad = vendorCapacityLoadById.get(row.id) ?? 0;
            return (
              <>
                <span>{row.business_name || row.full_name || "Vendor"}</span>
                <span><span className={`status-pill ${statusTone(row.status)}`}>{row.status}</span></span>
                <span>{row.campus || "Not set"}</span>
                <span>{activeLoad}/{row.max_active_orders ?? 6}</span>
                <span>GHS {formatAmount(available)}</span>
                <span>GHS {formatAmount(onHold)}</span>
                <span>{formatWhen(row.approved_at || row.created_at)}</span>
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
          <SummaryCard label="At active limit" value={String(ridersAtCapacity.length)} hint="Cannot take more now" />
          <SummaryCard label="Active deliveries" value={String((snapshot.latestOrders ?? []).filter((row) => ["rider_assigned", "picked_up", "in_transit"].includes(row.status)).length)} hint="Current rider load" />
          <SummaryCard label="Pending verification" value={String(riderReviews.length)} hint="Awaiting review" />
          <SummaryCard label="Available earnings" value={`GHS ${formatAmount(riderAvailable)}`} hint="Visible in snapshot" />
        </div>
        {renderRows(
          snapshot.riderVerifications ?? [],
          ["Rider", "Verification", "Online", "Load", "Completed", "Available earnings"],
          (row) => {
            const activeJobs = riderCapacityLoadById.get(row.id) ?? 0;
            const completed = (snapshot.latestOrders ?? []).filter((order) => order.rider_profile_id === row.id && order.status === "delivered").length;
            const available = (snapshot.riderEarnings ?? []).filter((earning) => earning.rider_profile_id === row.id && earning.settlement_status === "available").reduce((sum, earning) => sum + Number(earning.net_amount_mc ?? 0), 0);
            return (
              <>
                <span>{row.username || row.full_name || "Rider"}</span>
                <span><span className={`status-pill ${statusTone(row.status)}`}>{row.status}</span></span>
                <span>{row.is_online ? "Online" : "Offline"}</span>
                <span>{activeJobs}/{row.max_active_orders ?? 2}</span>
                <span>{completed}</span>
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
          <SummaryCard label="Pending count" value={String((snapshot.payoutRequests ?? []).filter((row) => row.status === "requested").length)} hint="Awaiting decision" />
          <SummaryCard label="Pending total" value={`GHS ${formatAmount((snapshot.payoutRequests ?? []).filter((row) => row.status === "requested").reduce((sum, row) => sum + Number(row.total_amount_mc ?? 0), 0))}`} hint="Requested" />
          <SummaryCard label="Vendor hold total" value={`GHS ${formatAmount(vendorOnHold)}`} hint="Still on hold" />
          <SummaryCard label="Rider available total" value={`GHS ${formatAmount(riderAvailable)}`} hint="Ready to withdraw" />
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
    const rows = approvalTab === "vendors" ? vendorReviews : riderReviews;
    content = (
      <div className="admin-content-stack">
        <div className="sub-tabs">
          <button type="button" className={`tab-chip ${approvalTab === "vendors" ? "active" : ""}`} onClick={() => setApprovalTab("vendors")}>
            Vendors awaiting approval
          </button>
          <button type="button" className={`tab-chip ${approvalTab === "riders" ? "active" : ""}`} onClick={() => setApprovalTab("riders")}>
            Riders awaiting verification
          </button>
        </div>
        {renderRows(
          rows,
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
          <button type="button" className={`tab-chip ${activityTab === "audit" ? "active" : ""}`} onClick={() => setActivityTab("audit")}>
            Audit log
          </button>
          <button type="button" className={`tab-chip ${activityTab === "events" ? "active" : ""}`} onClick={() => setActivityTab("events")}>
            Order events
          </button>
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
              <span>{row.actor_profile_id ? shortId(row.actor_profile_id) : `${row.from_status ?? "start"} -> ${row.to_status ?? "n/a"}`}</span>
            </>
          ),
          (row) => openDetail(activityTab === "audit" ? "activity" : "event", row),
        )}
      </div>
    );
  }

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
    drawerContent = (
      <>
        <div className="drawer-header">
          <div>
            <p className="eyebrow-label">Order console</p>
            <h3>{orderDisplayCode(order)}</h3>
            <p className="muted">{orderIssues.length > 0 ? orderIssues.join(" | ") : "No active exceptions."}</p>
          </div>
          <span className={`status-pill ${statusTone(order.status)}`}>{order.status}</span>
        </div>
        <div className="admin-drawer-content">
          <DrawerSection title="Order / parties">
            <DrawerRow label="Student" value={order.student_username || shortId(order.student_profile_id)} />
            <DrawerRow label="Vendor" value={profileLabel(vendor)} />
            <DrawerRow label="Rider" value={order.rider_username || profileLabel(rider)} />
            <DrawerRow label="Issue state" value={orderIssueLabel(order, activeIssueCountByOrderId.get(order.id) ?? 0)} />
          </DrawerSection>
          <DrawerSection title="Fulfillment">
            <DrawerRow label="Drop-off" value={dropoffTitle || dropoffDisplayAddress || "Not set"} />
            {dropoffDisplayAddress && dropoffDisplayAddress !== dropoffTitle ? <DrawerRow label="Display" value={dropoffDisplayAddress} /> : null}
            {order.dropoff_location_code ? (
              <div className="detail-row detail-row-subtle">
                <span>Code</span>
                <span className="dropoff-secondary-code">{order.dropoff_location_code}</span>
              </div>
            ) : null}
            {order.dropoff_zone ? <DrawerRow label="Zone" value={formatDropoffZone(order.dropoff_zone)} /> : null}
            {order.dropoff_room_note ? <DrawerRow label="Room note" value={order.dropoff_room_note} /> : null}
            {batchRunSize > 1 ? <DrawerRow label="Pickup run" value={`${batchRunSize} orders with same rider`} /> : null}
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
          {orderIssueRows.length > 0 ? (
            <DrawerSection title="Reported issues">
              {orderIssueRows.map((issue) => (
                <div className="compact-row" key={issue.id}>
                  <div>
                    <strong>{formatIssueType(issue.issue_type)}</strong>
                    <p className="muted">{formatIssueStatus(issue.status)} · {formatWhen(issue.created_at)}</p>
                    {issue.description ? <p className="muted">{issue.description}</p> : null}
                  </div>
                  <button type="button" className="secondary compact-button" onClick={() => openDetail("issue", issue)}>
                    View issue
                  </button>
                </div>
              ))}
            </DrawerSection>
          ) : null}
        </div>
        <div className="actions admin-drawer-actions">
          <button type="button" onClick={() => onFlagOrderAttention(order.id, !order.needs_admin_attention)} disabled={actionPending}>
            {order.needs_admin_attention ? "Clear attention" : "Flag attention"}
          </button>
          {canReleaseRiderClaim(order) ? (
            <button type="button" className="secondary" onClick={() => onReleaseRiderClaim(order.id)} disabled={actionPending}>
              Release rider claim
            </button>
          ) : null}
          {canCancelOrder(order) ? (
            <button type="button" className="secondary" onClick={() => onCancelOrder(order.id)} disabled={actionPending}>
              Cancel order
            </button>
          ) : null}
          {canMarkEarningsAvailable(snapshot, order) ? (
            <button type="button" className="secondary" onClick={() => onMarkEarningsAvailable(order.id)} disabled={actionPending}>
              Mark earnings available
            </button>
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
      try {
        await onUpdateOrderIssue(issue.id, nextStatus, adminNote);
      } finally {
        setIssueActionPending(false);
      }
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
          <button
            type="button"
            className="secondary"
            onClick={() => handleIssueAction("in_review")}
            disabled={actionPending || issueActionPending || issue.status === "in_review"}
          >
            Mark in review
          </button>
          <button
            type="button"
            onClick={() => handleIssueAction("resolved")}
            disabled={actionPending || issueActionPending || issue.status === "resolved"}
          >
            Resolve
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => handleIssueAction("rejected")}
            disabled={actionPending || issueActionPending || issue.status === "rejected"}
          >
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
            <input
              type="number"
              min={minCapacity}
              max={maxCapacity}
              step="1"
              value={capacityDraft}
              onChange={(event) => setCapacityDraft(event.target.value)}
            />
          </label>
          <p className="muted">Current load {currentLoad} / {currentCapacity}</p>
          {!capacityValid ? (
            <p className="muted">
              {isVendor ? "Set a vendor cap between 2 and 20." : "Set a rider cap between 1 and 2 while max-2 batching remains in effect."}
            </p>
          ) : null}
          <div className="actions">
            <button
              type="button"
              onClick={() => {
                if (isVendor) {
                  onSetVendorCapacity(row.id, parsedCapacityDraft);
                } else {
                  onSetRiderCapacity(row.id, parsedCapacityDraft);
                }
              }}
              disabled={actionPending || !capacityChanged || !capacityValid}
            >
              Save capacity
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setCapacityDraft(String(currentCapacity))}
              disabled={actionPending || !capacityChanged}
            >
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
              <p className="muted">Approval is already finalized for this vendor.</p>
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
          <DrawerRow label="Summary" value={row.actor_profile_id ? (row.action || row.event_type) : `${row.from_status ?? "start"} -> ${row.to_status ?? "n/a"}`} />
        </div>
      </>
    );
  }

  return (
    <section className={`admin-shell ${selectedDetail ? "drawer-open" : ""}`}>
      <aside className="card admin-sidebar">
        <div>
          <p className="eyebrow">ChopBox admin</p>
          <h2>Control tower</h2>
          <p className="muted">Operations, risk, finance, approvals.</p>
        </div>
        <nav className="admin-nav">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`secondary admin-nav-item ${activeView === item.id ? "active" : ""}`}
              onClick={() => {
                setActiveView(item.id);
                setSelectedDetail(null);
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="admin-main">
        {content}
      </div>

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
  );
}
