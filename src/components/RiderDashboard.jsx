import { useState } from "react";
import { ArrowLeft, Bike, CheckCircle2, Clock3, HandCoins, ShieldQuestion, Truck, WalletMinimal } from "lucide-react";
import {
  formatDropoffMeta,
  formatDropoffTitle,
} from "../lib/dropoff.js";
import {
  formatIssueStatus,
  formatIssueType,
  latestOrderIssueForOrder,
} from "../lib/issues.js";
import OrderFoodThumb from "./OrderFoodThumb.jsx";

const ACTIVE_DELIVERY_STATUSES = new Set(["rider_assigned", "picked_up", "in_transit"]);
const COMPLETED_DELIVERY_STATUSES = new Set(["delivered", "delivery_failed", "cancelled", "rejected"]);
const BATCH_ELIGIBLE_ACTIVE_STATUSES = new Set(["rider_assigned", "picked_up"]);

function formatAmount(value) {
  return Number(value ?? 0).toFixed(2);
}

function formatGhs(value) {
  return `GHS ${formatAmount(value)}`;
}

function formatTime(value) {
  if (!value) return "n/a";
  return new Date(value).toLocaleTimeString();
}

function formatDateTime(value) {
  if (!value) return "n/a";
  return new Date(value).toLocaleString();
}

function sortByNewest(items, fieldNames) {
  return [...items].sort((left, right) => {
    const leftValue = fieldNames.map((field) => new Date(left[field] ?? 0).getTime()).find((value) => value > 0) ?? 0;
    const rightValue = fieldNames.map((field) => new Date(right[field] ?? 0).getTime()).find((value) => value > 0) ?? 0;
    return rightValue - leftValue;
  });
}

function sortIncomingJobs(items) {
  return [...items].sort((left, right) => {
    const leftBatchPriority = left.batch_mode === "add_to_run" ? 0 : 1;
    const rightBatchPriority = right.batch_mode === "add_to_run" ? 0 : 1;
    if (leftBatchPriority !== rightBatchPriority) return leftBatchPriority - rightBatchPriority;

    const priorityDiff = Number(left.priority_rank ?? 1) - Number(right.priority_rank ?? 1);
    if (priorityDiff !== 0) return priorityDiff;

    const leftDistance = Number(left.distance_km ?? left.pickup_distance_km ?? left.vendor_distance_km ?? Number.MAX_SAFE_INTEGER);
    const rightDistance = Number(right.distance_km ?? right.pickup_distance_km ?? right.vendor_distance_km ?? Number.MAX_SAFE_INTEGER);
    if (leftDistance !== rightDistance) return leftDistance - rightDistance;

    const earningsDiff = Number(right.delivery_fee_mc ?? 0) - Number(left.delivery_fee_mc ?? 0);
    if (earningsDiff !== 0) return earningsDiff;

    const batchDeltaDiff = Number(left.batch_window_delta_minutes ?? Number.MAX_SAFE_INTEGER)
      - Number(right.batch_window_delta_minutes ?? Number.MAX_SAFE_INTEGER);
    if (batchDeltaDiff !== 0) return batchDeltaDiff;

    const leftValue = [left.ready_at, left.placed_at].map((value) => new Date(value ?? 0).getTime()).find((value) => value > 0) ?? 0;
    const rightValue = [right.ready_at, right.placed_at].map((value) => new Date(value ?? 0).getTime()).find((value) => value > 0) ?? 0;
    return rightValue - leftValue;
  });
}

function payoutStatusLabel(status) {
  if (status === "requested") return "Pending";
  if (status === "approved") return "Approved";
  if (status === "paid") return "Paid";
  if (status === "rejected") return "Rejected";
  return "Unknown";
}

function shortOrderId(orderId) {
  if (!orderId) return "";
  return String(orderId).replace(/-/g, "").slice(0, 8).toUpperCase();
}

function displayOrderCode(order) {
  return order.order_code || `CBX-${shortOrderId(order.id)}`;
}

function vendorName(order) {
  return order.vendor_profile?.business_name || order.vendor_profile?.full_name || `Vendor ${shortOrderId(order.vendor_profile_id)}`;
}

function pickupLocation(order) {
  return order.vendor_profile?.campus || "Vendor pickup point";
}

function customerLabel(order) {
  return order.student_username || order.student_profile?.username || order.student_profile?.full_name || `Student ${shortOrderId(order.student_profile_id)}`;
}

function statusTone(status) {
  if (status === "delivered") return "success";
  if (status === "delivery_failed" || status === "cancelled" || status === "rejected") return "danger";
  if (status === "picked_up" || status === "in_transit" || status === "rider_assigned" || status === "ready_for_pickup") return "accent";
  return "neutral";
}

function orderStatusLabel(status) {
  if (status === "rider_assigned") return "Assigned";
  if (status === "picked_up") return "Picked up";
  if (status === "in_transit") return "In transit";
  if (status === "delivered") return "Delivered";
  if (status === "delivery_failed") return "Delivery failed";
  if (status === "cancelled") return "Cancelled";
  if (status === "rejected") return "Rejected";
  if (status === "ready_for_pickup") return "Incoming";
  return status ?? "Unknown";
}

function nextRiderStep(order) {
  if (order.status === "rider_assigned") return "Match the package code before you leave.";
  if (order.status === "picked_up") return "Start delivery when you leave the vendor.";
  if (order.status === "in_transit") return "Ask for the delivery PIN at handoff.";
  if (order.status === "delivery_failed") return "Wait for admin follow-up.";
  if (order.status === "delivered") return "Completed.";
  return "No rider action.";
}

function runTaskLabel(order) {
  if (order.status === "rider_assigned") return "Pickup next";
  if (order.status === "picked_up") return "Deliver next";
  if (order.status === "in_transit") return "Need PIN";
  return "Active";
}

function runTaskTone(order) {
  if (order.status === "in_transit") return "accent";
  if (order.status === "picked_up") return "neutral";
  return "neutral";
}

function runTaskSummary(orders) {
  const pickupCount = orders.filter((order) => order.status === "rider_assigned").length;
  const deliveryCount = orders.filter((order) => order.status === "picked_up").length;
  const pinCount = orders.filter((order) => order.status === "in_transit").length;
  const parts = [];

  if (pickupCount > 0) {
    parts.push(`${pickupCount} pickup${pickupCount === 1 ? "" : "s"} left`);
  }

  if (deliveryCount > 0) {
    parts.push(`${deliveryCount} delivering`);
  }

  if (pinCount > 0) {
    parts.push(`${pinCount} awaiting PIN`);
  }

  return parts.join(" | ") || "No active run tasks.";
}

function runVendorLabel(orders) {
  const labels = [...new Set(orders.map((order) => vendorName(order)).filter(Boolean))];
  if (labels.length === 1) return labels[0];
  return `${orders.length} active orders`;
}

function todayEarningsTotal(orders, earnings) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayStartMs = todayStart.getTime();
  const earningsByOrderId = new Map((earnings ?? []).map((row) => [row.order_id, row]));

  return (orders ?? []).reduce((sum, order) => {
    if (order?.status !== "delivered") {
      return sum;
    }

    const deliveredAt = new Date(order.delivered_at ?? 0).getTime();
    if (Number.isNaN(deliveredAt) || deliveredAt < todayStartMs) {
      return sum;
    }

    return sum + Number(earningsByOrderId.get(order.id)?.net_amount_mc ?? order.delivery_fee_mc ?? 0);
  }, 0);
}

function getEarningsSummary(earnings) {
  return earnings.reduce((summary, row) => {
    const amount = Number(row.net_amount_mc ?? 0);
    const isReserved = Array.isArray(row.payout_request_items) && row.payout_request_items.length > 0;

    if (row.settlement_status === "available" && !isReserved) {
      summary.available += amount;
    } else if (row.settlement_status === "pending") {
      summary.pending += amount;
    }

    return summary;
  }, { available: 0, pending: 0 });
}

function findOrderEarning(earnings, orderId) {
  return earnings.find((row) => row.order_id === orderId) ?? null;
}

function batchRunSize(order, orders) {
  if (!order.rider_profile_id) return 1;

  return (orders ?? []).filter((candidate) => (
    candidate.rider_profile_id === order.rider_profile_id
      && candidate.vendor_profile_id === order.vendor_profile_id
      && ACTIVE_DELIVERY_STATUSES.has(candidate.status)
  )).length;
}

function projectedBatchSize(order, activeRunOrder, orders) {
  if (order?.batch_mode === "add_to_run" && activeRunOrder) {
    return batchRunSize(activeRunOrder, orders) + 1;
  }

  return 1;
}

function summaryCards({ todayEarnings, earningsSummary, activeCount, payoutMinimumMc }) {
  const payoutProgress = payoutMinimumMc > 0
    ? Math.min(100, Math.round((earningsSummary.available / payoutMinimumMc) * 100))
    : 100;

  return [
    {
      id: "today",
      label: "Today's earnings",
      value: formatGhs(todayEarnings),
      hint: todayEarnings > 0 ? "From completed handoffs" : "No completed handoffs yet",
      icon: WalletMinimal,
    },
    {
      id: "available",
      label: "Available balance",
      value: formatGhs(earningsSummary.available),
      hint: "Ready for payout",
      icon: Clock3,
    },
    {
      id: "active",
      label: "Active deliveries",
      value: String(activeCount),
      hint: activeCount > 0 ? "Keep the run moving" : "No active deliveries",
      icon: CheckCircle2,
    },
    {
      id: "payout",
      label: "Payout progress",
      value: `${payoutProgress}%`,
      hint: earningsSummary.available >= payoutMinimumMc
        ? "Threshold reached"
        : `${formatGhs(Math.max(0, payoutMinimumMc - earningsSummary.available))} to threshold`,
      icon: HandCoins,
    },
  ];
}

function DeliveryCard({
  order,
  issue,
  earning,
  batchSize,
  hasArrived,
  pickupCode,
  pinValue,
  onMarkArrived,
  onPickupCodeChange,
  onPinChange,
  onConfirmPickup,
  onTransition,
  onConfirmDelivery,
  actionPending,
}) {
  const dropoffTitle = formatDropoffTitle(order);
  const dropoffMeta = formatDropoffMeta(order, { includeCode: false });

  return (
    <div className="card nested operational-card">
      <div className="card-topline order-card-topline">
        <div className="order-card-heading">
          <OrderFoodThumb order={order} compact />
          <div className="order-card-heading-copy">
            <div className="row-inline">
              <span className={`status-pill ${statusTone(order.status)}`}>{orderStatusLabel(order.status)}</span>
              <strong>{displayOrderCode(order)}</strong>
            </div>
            <strong className="operational-primary-label">{vendorName(order)}</strong>
            <p className="muted">{nextRiderStep(order)}</p>
          </div>
        </div>
        <strong className="order-card-value">{formatGhs(earning?.net_amount_mc ?? order.delivery_fee_mc ?? 0)}</strong>
      </div>

      <div className="operational-summary-grid">
        <div className="surface-strip operational-summary-cell">
          <span className="eyebrow-label">Pickup</span>
          <strong>{pickupLocation(order)}</strong>
        </div>
        {dropoffTitle ? (
          <div className="surface-strip operational-summary-cell">
            <span className="eyebrow-label">Dropoff</span>
            <strong>{dropoffTitle}</strong>
          </div>
        ) : null}
        <div className="surface-strip operational-summary-cell">
          <span className="eyebrow-label">Earnings</span>
          <strong>{formatGhs(earning?.net_amount_mc ?? order.delivery_fee_mc ?? 0)}</strong>
        </div>
        <div className="surface-strip operational-summary-cell">
          <span className="eyebrow-label">Customer</span>
          <strong>{customerLabel(order)}</strong>
        </div>
      </div>
      {dropoffMeta ? <p className="muted operational-meta-note">{dropoffMeta}</p> : null}

      {order.needs_admin_attention ? (
        <p className="message info">
          {order.admin_attention_note || "This delivery has been flagged for admin attention."}
        </p>
      ) : null}

      {issue ? (
        <p className="message info">
          Student reported {formatIssueType(issue.issue_type).toLowerCase()}. Status: {formatIssueStatus(issue.status).toLowerCase()}.
        </p>
      ) : null}

      {batchSize > 1 ? (
        <p className="muted">Pickup run has {batchSize} orders from this vendor. Keep each package code separate.</p>
      ) : null}

      {order.status === "rider_assigned" ? (
        <div className="stack">
          {!hasArrived && !pickupCode.trim() ? (
            <div className="surface-strip operational-stage-panel">
              <span className="eyebrow-label">Next step</span>
              <strong>Go to vendor</strong>
              <p className="muted">Head to {vendorName(order)}, then tap below when you are ready to match the package code.</p>
              <button
                type="button"
                className="secondary"
                onClick={() => onMarkArrived(order.id)}
                aria-busy={actionPending}
                disabled={actionPending}
              >
                <Bike size={15} strokeWidth={1.9} />
                {actionPending ? "Updating..." : "I've arrived"}
              </button>
            </div>
          ) : (
            <div className="stack">
              <div className="surface-strip pickup-code-panel">
                <span className="eyebrow-label">Pickup code</span>
                <strong>{displayOrderCode(order)}</strong>
                <p className="muted">Match the package label before you leave the vendor.</p>
              </div>
              <label className="stack pickup-code-field">
                <span>Confirm package code</span>
                <input
                  type="text"
                  autoCapitalize="characters"
                  value={pickupCode}
                  onChange={(event) => onPickupCodeChange(event.target.value)}
                  placeholder={displayOrderCode(order)}
                />
              </label>
              <button
                type="button"
                onClick={() => onConfirmPickup(order.id, pickupCode)}
                aria-busy={actionPending}
                disabled={actionPending || !pickupCode.trim()}
              >
                <CheckCircle2 size={15} strokeWidth={1.9} />
                {actionPending ? "Confirming..." : "Confirm pickup"}
              </button>
            </div>
          )}
        </div>
      ) : null}

      {order.status === "picked_up" ? (
        <div className="surface-strip operational-stage-panel">
          <span className="eyebrow-label">Next step</span>
          <strong>Start delivery</strong>
          <p className="muted">Leave the vendor and switch this order into delivery once you are on the way.</p>
          <button
            type="button"
            onClick={() => onTransition(order.id, "in_transit")}
            aria-busy={actionPending}
            disabled={actionPending}
          >
            <Truck size={15} strokeWidth={1.9} />
            {actionPending ? "Starting..." : "Start delivery"}
          </button>
        </div>
      ) : null}

      {order.status === "in_transit" ? (
        <div className="stack">
          <div className="surface-strip operational-stage-panel">
            <span className="eyebrow-label">Final step</span>
            <strong>Confirm delivery</strong>
            <p className="muted">Ask the student for the 6-digit PIN and enter it below to complete the handoff.</p>
          </div>
          <label className="stack">
            <span>Delivery PIN</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pinValue}
              onChange={(event) => onPinChange(order.id, event.target.value)}
              placeholder="Enter 6-digit PIN"
            />
          </label>
          {order.delivery_pin_expires_at ? (
            <p className="muted">PIN expires {formatTime(order.delivery_pin_expires_at)}</p>
          ) : null}
          <button
            type="button"
            onClick={() => onConfirmDelivery(order.id)}
            aria-busy={actionPending}
            disabled={actionPending || !pinValue.trim()}
          >
            <CheckCircle2 size={15} strokeWidth={1.9} />
            {actionPending ? "Confirming..." : "Confirm delivery"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function CurrentRunCard({ orders, activeTab, canAddToRun }) {
  return (
    <div className="surface-strip run-summary-card">
      <div className="section-title-row">
        <div>
          <p className="eyebrow-label">Current run</p>
          <h3>{runVendorLabel(orders)}</h3>
        </div>
        <span className="status-pill neutral">
          {orders.length === 1 ? "1 order" : `${orders.length} orders`}
        </span>
      </div>
      <p className="muted">{runTaskSummary(orders)}</p>
      {activeTab === "incoming" && canAddToRun ? (
        <p className="muted">Compatible add-to-run jobs are shown first below.</p>
      ) : null}
      <div className="compact-list run-summary-list">
        {orders.map((order) => {
          const destination = formatDropoffTitle(order);
          const dropoffMeta = formatDropoffMeta(order, { includeCode: false });

          return (
            <div className="compact-row run-summary-row" key={order.id}>
              <div className="run-summary-copy">
                <div className="row-inline">
                  <strong>{destination || "Drop-off not set"}</strong>
                  <span className="muted">{displayOrderCode(order)}</span>
                </div>
                {dropoffMeta ? <p className="muted">{dropoffMeta}</p> : null}
              </div>
              <span className={`status-pill ${runTaskTone(order)}`}>{runTaskLabel(order)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function RiderDashboard({
  verificationStatus,
  verificationNote,
  emailVerified = true,
  isVerified,
  isOnline,
  maxActiveOrders = 2,
  orders,
  availableJobs,
  issues,
  earnings,
  payoutRequests,
  payoutMinimumMc,
  pins,
  onPinChange,
  onClaimJob,
  onToggleOnline,
  onRequestPayout,
  onConfirmPickup,
  onTransition,
  onConfirmDelivery,
  actionPending,
}) {
  const [pickupCodes, setPickupCodes] = useState({});
  const [arrivedOrders, setArrivedOrders] = useState({});
  const [activeTab, setActiveTab] = useState("incoming");
  const sortedIncomingOrders = sortIncomingJobs(availableJobs);
  const activeDeliveries = sortByNewest((orders ?? []).filter((order) => ACTIVE_DELIVERY_STATUSES.has(order.status)), ["picked_up_at", "ready_at", "placed_at"]);
  const completedDeliveries = sortByNewest((orders ?? []).filter((order) => COMPLETED_DELIVERY_STATUSES.has(order.status)), ["delivered_at", "cancelled_at", "rejected_at", "placed_at"]);
  const riderCapacityLimit = Math.max(1, Number(maxActiveOrders ?? 2));
  const earningsSummary = getEarningsSummary(earnings);
  const todayEarnings = todayEarningsTotal(orders, earnings);
  const payoutShortfall = Math.max(0, payoutMinimumMc - earningsSummary.available);
  const activePayoutRequest = (payoutRequests ?? []).find((request) => ["requested", "approved"].includes(request.status)) ?? null;
  const isPayoutEligible = emailVerified && earningsSummary.available >= payoutMinimumMc && !activePayoutRequest;
  const statusLabel = verificationStatus === "rejected" ? "Rejected" : verificationStatus === "approved" ? "Verified" : "Pending";
  const verificationMessage = verificationStatus === "rejected"
    ? (verificationNote || "Verification rejected. Contact admin.")
    : verificationStatus === "approved"
      ? "Verified for live deliveries."
      : "Verification pending.";
  const cards = summaryCards({
    todayEarnings,
    earningsSummary,
    activeCount: activeDeliveries.length,
    payoutMinimumMc,
  });
  const activeTabTitle = activeTab === "active" ? "Active deliveries" : activeTab === "completed" ? "Completed deliveries" : "Incoming orders";
  const activeBatchOrder = activeDeliveries.find((order) => BATCH_ELIGIBLE_ACTIVE_STATUSES.has(order.status)) ?? null;
  const canAddToRun = Boolean(activeBatchOrder) && activeDeliveries.length < riderCapacityLimit;
  const issueByOrderId = new Map((issues ?? []).map((issue) => [issue.order_id, latestOrderIssueForOrder(issues, issue.order_id)]));
  const visibleIssues = (issues ?? []).slice(0, 4);

  return (
    <section className="grid-role">
      <article className="card hero-card full-width">
        <p className="eyebrow">Rider hub</p>
        <div className="section-heading">
          <div className="number-block">
            <strong>GHS {formatAmount(earningsSummary.available)}</strong>
            <span className="muted">Available now</span>
          </div>
          <div className="pill-row">
            <span className="pill">{statusLabel}</span>
            <span className="pill">{isOnline ? "Online" : "Offline"}</span>
            <span className="pill">{activeDeliveries.length}/{riderCapacityLimit} active</span>
            <span className="pill">{sortedIncomingOrders.length} incoming</span>
          </div>
        </div>
        <div className="order-flow">
          <span><Bike size={14} strokeWidth={1.9} />Claim</span>
          <span><Truck size={14} strokeWidth={1.9} />Deliver</span>
          <span><HandCoins size={14} strokeWidth={1.9} />Withdraw</span>
        </div>
      </article>

      <article className="card full-width operational-strip">
        {cards.map(({ id, label, value, hint, icon: Icon }) => (
          <div className="nested summary-tile" key={id}>
            <div className="row-inline">
              <span className="eyebrow-label">{label}</span>
              <Icon size={16} strokeWidth={1.9} className="section-icon" />
            </div>
            <strong>{value}</strong>
            <span className="muted">{hint}</span>
          </div>
        ))}
      </article>

      {!isVerified ? (
        <article className="card full-width">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">Verification</p>
              <h2>{statusLabel}</h2>
            </div>
          </div>
          <p className={verificationStatus === "rejected" ? "message error" : "message info"}>
            {verificationMessage}
          </p>
        </article>
      ) : (
        <article className="card full-width">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">Availability</p>
              <h2>{isOnline ? "Online for jobs" : "Offline"}</h2>
            </div>
            <button type="button" onClick={onToggleOnline} aria-busy={actionPending} disabled={actionPending}>
              {actionPending ? "Updating..." : isOnline ? "Go offline" : "Go online"}
            </button>
          </div>
          <p className="muted">{isOnline ? "You can receive and claim incoming orders." : "Go online to receive orders."}</p>
        </article>
      )}

      <article className="card full-width">
        <div className="section-title-row">
          <div>
            <p className="eyebrow-label">Issues</p>
            <h2 className="heading-with-icon">
              <ShieldQuestion size={17} strokeWidth={1.9} />
              Orders under review
            </h2>
          </div>
          <span className="status-pill neutral">{visibleIssues.length}</span>
        </div>
        {visibleIssues.length > 0 ? (
          <div className="compact-list">
            {visibleIssues.map((issue) => (
              <div className="compact-row" key={issue.id}>
                <div>
                  <strong>{issue.order?.order_code || displayOrderCode({ id: issue.order_id })}</strong>
                  <p className="muted">{formatIssueType(issue.issue_type)} - {formatIssueStatus(issue.status)}</p>
                </div>
                <span className="muted">{formatDateTime(issue.created_at)}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state compact">
            <strong>No issues under review</strong>
            <p>Order-specific issues that need rider follow-up will appear here.</p>
          </div>
        )}
      </article>

      <article className="card full-width">
        <div className="section-title-row">
          <div>
            <p className="eyebrow-label">Deliveries</p>
            <h2 className="heading-with-icon">
              <Truck size={17} strokeWidth={1.9} />
              {activeTabTitle}
            </h2>
          </div>
          {activeTab !== "incoming" ? (
            <button type="button" className="secondary compact-button back-button" onClick={() => setActiveTab("incoming")}>
              <ArrowLeft size={15} strokeWidth={1.9} />
              Back to incoming
            </button>
          ) : null}
        </div>

        <div className="mobile-tabs admin-tabs compact-tabs">
          <button
            type="button"
            className={`tab-chip ${activeTab === "incoming" ? "active" : ""}`}
            onClick={() => setActiveTab("incoming")}
          >
            <Bike size={14} strokeWidth={1.9} />
            Incoming
          </button>
          <button
            type="button"
            className={`tab-chip ${activeTab === "active" ? "active" : ""}`}
            onClick={() => setActiveTab("active")}
          >
            <Truck size={14} strokeWidth={1.9} />
            Active
          </button>
          <button
            type="button"
            className={`tab-chip ${activeTab === "completed" ? "active" : ""}`}
            onClick={() => setActiveTab("completed")}
          >
            <CheckCircle2 size={14} strokeWidth={1.9} />
            Completed
          </button>
        </div>

        {activeDeliveries.length > 0 ? (
          <CurrentRunCard orders={activeDeliveries} activeTab={activeTab} canAddToRun={canAddToRun} />
        ) : null}

        <div className="view-pane" hidden={activeTab !== "incoming"} aria-hidden={activeTab !== "incoming"}>
          {!isVerified ? (
            <p className="muted">Verification is still pending.</p>
          ) : !isOnline ? (
            <p className="muted">Go online to receive incoming orders.</p>
          ) : activeDeliveries.length >= riderCapacityLimit ? (
            <p className="muted">Workload cap reached. Finish one active delivery before claiming another order.</p>
          ) : activeDeliveries.length > 0 && !canAddToRun ? (
            <p className="muted">Finish the current delivery leg before adding another order.</p>
          ) : sortedIncomingOrders.length === 0 ? (
            <div className="empty-state compact">
              <strong>{canAddToRun ? "No matching add-to-run orders" : "No incoming orders right now"}</strong>
              <p>
                {canAddToRun
                  ? "Compatible same-vendor orders will appear here when they are ready inside the batching window."
                  : "New orders will appear here as soon as they are ready to claim."}
              </p>
            </div>
          ) : (
            <div className="list cards rider-grid">
              {sortedIncomingOrders.map((order) => (
                (() => {
                  const dropoffTitle = formatDropoffTitle(order);
                  const dropoffMeta = formatDropoffMeta(order, { includeCode: false });
                  const nextBatchSize = projectedBatchSize(order, activeBatchOrder, orders);

                  return (
                    <div
                      className={order.batch_mode === "add_to_run" ? "card nested operational-card batch-compatible-card" : "card nested operational-card"}
                      key={order.id}
                    >
                      <div className="card-topline order-card-topline">
                        <div className="order-card-heading">
                          <OrderFoodThumb order={order} compact />
                          <div className="order-card-heading-copy">
                            <div className="row-inline">
                              <span className="status-pill accent">{order.batch_mode === "add_to_run" ? "Add to run" : "Incoming"}</span>
                              <strong>{displayOrderCode(order)}</strong>
                            </div>
                            <strong className="operational-primary-label">{vendorName(order)}</strong>
                            <p className="muted">
                              {order.batch_mode === "add_to_run"
                                ? `Matches current run. Ready ${formatTime(order.ready_at)}`
                                : `Ready ${formatTime(order.ready_at)}`}
                            </p>
                          </div>
                        </div>
                        <strong className="order-card-value">{formatGhs(order.delivery_fee_mc ?? 0)}</strong>
                      </div>

                      <div className="operational-summary-grid">
                        <div className="surface-strip operational-summary-cell">
                          <span className="eyebrow-label">Pickup</span>
                          <strong>{pickupLocation(order)}</strong>
                        </div>
                        {dropoffTitle ? (
                          <div className="surface-strip operational-summary-cell">
                            <span className="eyebrow-label">Dropoff</span>
                            <strong>{dropoffTitle}</strong>
                          </div>
                        ) : null}
                        <div className="surface-strip operational-summary-cell">
                          <span className="eyebrow-label">Batch</span>
                          <strong>{nextBatchSize} order{nextBatchSize === 1 ? "" : "s"}</strong>
                        </div>
                        <div className="surface-strip operational-summary-cell">
                          <span className="eyebrow-label">Earnings</span>
                          <strong>{formatGhs(order.delivery_fee_mc ?? 0)}</strong>
                        </div>
                      </div>
                      {dropoffMeta ? <p className="muted operational-meta-note">{dropoffMeta}</p> : null}

                      <button
                        type="button"
                        onClick={() => onClaimJob(order.id)}
                        aria-busy={actionPending}
                        disabled={actionPending || activeDeliveries.length >= riderCapacityLimit}
                      >
                        <Bike size={15} strokeWidth={1.9} />
                        {actionPending ? "Processing..." : order.batch_mode === "add_to_run" ? "Add to current run" : "Accept job"}
                      </button>
                      {order.batch_mode === "add_to_run" ? (
                        <p className="muted">Same vendor. Same window. Keep package codes separate.</p>
                      ) : null}
                      {order.batch_mode !== "add_to_run" ? (
                        <p className="muted">Accept this job, then go to the vendor and confirm the pickup code at handoff.</p>
                      ) : null}
                      {activeDeliveries.length >= riderCapacityLimit ? (
                        <p className="muted">Finish one active delivery before claiming another.</p>
                      ) : null}
                    </div>
                  );
                })()
              ))}
            </div>
          )}
        </div>

        <div className="view-pane" hidden={activeTab !== "active"} aria-hidden={activeTab !== "active"}>
          {activeDeliveries.length === 0 ? (
            <div className="empty-state compact">
              <strong>No active deliveries right now</strong>
              <p>Claimed deliveries will stay here until the handoff is complete.</p>
            </div>
          ) : (
            <div className="list cards rider-grid">
              {activeDeliveries.map((order) => {
                const earning = findOrderEarning(earnings, order.id);
                const pickupCode = pickupCodes[order.id] ?? "";
                const pinValue = (pins.entered[order.id] ?? pins.generated[order.id] ?? "").trim();

                return (
                  <DeliveryCard
                    key={order.id}
                    order={order}
                    issue={issueByOrderId.get(order.id)}
                    earning={earning}
                    batchSize={batchRunSize(order, orders)}
                    hasArrived={Boolean(arrivedOrders[order.id])}
                    pickupCode={pickupCode}
                    pinValue={pinValue}
                    onMarkArrived={(orderId) => {
                      setArrivedOrders((current) => ({
                        ...current,
                        [orderId]: true,
                      }));
                    }}
                    onPickupCodeChange={(value) => {
                      const nextValue = value.toUpperCase().replace(/[^A-Z0-9-]/g, "");
                      setPickupCodes((current) => ({
                        ...current,
                        [order.id]: nextValue,
                      }));
                    }}
                    onPinChange={onPinChange}
                    onConfirmPickup={onConfirmPickup}
                    onTransition={onTransition}
                    onConfirmDelivery={onConfirmDelivery}
                    actionPending={actionPending}
                  />
                );
              })}
            </div>
          )}
        </div>

        <div className="view-pane" hidden={activeTab !== "completed"} aria-hidden={activeTab !== "completed"}>
          {completedDeliveries.length === 0 ? (
            <div className="empty-state compact">
              <strong>No completed deliveries yet</strong>
              <p>Your completed, cancelled, and failed deliveries will appear here for review.</p>
            </div>
          ) : (
            <div className="list cards rider-grid">
              {completedDeliveries.map((order) => {
                const earning = findOrderEarning(earnings, order.id);
                const dropoffTitle = formatDropoffTitle(order);
                const dropoffMeta = formatDropoffMeta(order, { includeCode: false });

                return (
                  <div className="card nested operational-card" key={order.id}>
                    <div className="card-topline order-card-topline">
                      <div className="order-card-heading">
                        <OrderFoodThumb order={order} compact />
                        <div className="order-card-heading-copy">
                          <div className="row-inline">
                            <span className={`status-pill ${statusTone(order.status)}`}>{orderStatusLabel(order.status)}</span>
                            <strong>{displayOrderCode(order)}</strong>
                          </div>
                          <p className="muted">
                            {order.delivered_at ? `Completed ${formatDateTime(order.delivered_at)}` : `Updated ${formatDateTime(order.cancelled_at || order.rejected_at || order.placed_at)}`}
                          </p>
                        </div>
                      </div>
                      <strong className="order-card-value">GHS {formatAmount(earning?.net_amount_mc ?? order.delivery_fee_mc ?? 0)}</strong>
                    </div>

                    <div className="detail-list compact">
                      <div className="detail-row">
                        <span>Customer</span>
                        <strong>{customerLabel(order)}</strong>
                      </div>
                      <div className="detail-row">
                        <span>Vendor</span>
                        <strong>{vendorName(order)}</strong>
                      </div>
                      {dropoffTitle ? (
                        <div className="detail-row">
                          <span>Dropoff</span>
                          <strong>{dropoffTitle}</strong>
                        </div>
                      ) : null}
                    </div>
                    {dropoffMeta ? <p className="muted">{dropoffMeta}</p> : null}
                    {issueByOrderId.get(order.id) ? (
                      <p className="message info">
                        Student reported {formatIssueType(issueByOrderId.get(order.id).issue_type).toLowerCase()}. Status: {formatIssueStatus(issueByOrderId.get(order.id).status).toLowerCase()}.
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </article>

      <article className="card full-width">
        <div className="section-title-row">
          <div>
            <p className="eyebrow-label">Payouts</p>
            <h2 className="heading-with-icon">
              <HandCoins size={17} strokeWidth={1.9} />
              Earnings
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onRequestPayout(earningsSummary.available)}
            aria-busy={actionPending}
            disabled={actionPending || !isPayoutEligible}
          >
            <HandCoins size={15} strokeWidth={1.9} />
            {actionPending ? "Submitting..." : activePayoutRequest ? "Request pending" : "Request payout"}
          </button>
        </div>

        <div className="split-grid">
          <div className="surface-strip">
            <span className="eyebrow-label">Available</span>
            <strong>GHS {formatAmount(earningsSummary.available)}</strong>
            <span className="muted">Ready for payout</span>
          </div>
          <div className="surface-strip">
            <span className="eyebrow-label">Pending</span>
            <strong>GHS {formatAmount(earningsSummary.pending)}</strong>
            <span className="muted">Released after review</span>
          </div>
          <div className="surface-strip">
            <span className="eyebrow-label">Minimum payout</span>
            <strong>GHS {formatAmount(payoutMinimumMc)}</strong>
            <span className="muted">
              {activePayoutRequest
                ? `${payoutStatusLabel(activePayoutRequest.status)} request in review`
                : isPayoutEligible
                  ? "Eligible now"
                  : `Need GHS ${formatAmount(payoutShortfall)} more`}
            </span>
          </div>
        </div>

        {activePayoutRequest ? (
          <p className="message info">
            You already have a payout request in progress. Wait for it to be approved, rejected, or marked paid before submitting another.
          </p>
        ) : null}

        {!emailVerified ? (
          <p className="message info">
            Please verify your email to continue. Payout requests unlock after your email address is confirmed.
          </p>
        ) : null}

        {earningsSummary.available === 0 && earningsSummary.pending === 0 ? (
          <div className="empty-state compact">
            <strong>No earnings yet</strong>
            <p>Completed deliveries will unlock rider earnings here after review.</p>
          </div>
        ) : null}

        <div className="compact-list">
          {payoutRequests.length === 0 ? (
            <div className="empty-state compact">
              <strong>No payout requests yet</strong>
              <p>Your submitted payout requests will appear here with their latest status.</p>
            </div>
          ) : (
            payoutRequests.slice(0, 6).map((request) => (
              <div className="compact-row" key={request.id}>
                <div>
                  <strong>{payoutStatusLabel(request.status)}</strong>
                  <p className="muted">{formatDateTime(request.requested_at)}</p>
                </div>
                <strong>GHS {formatAmount(request.total_amount_mc)}</strong>
              </div>
            ))
          )}
        </div>
      </article>
    </section>
  );
}
