import { useState } from "react";
import { ArrowLeft, Bike, CheckCircle2, Clock3, HandCoins, MapPin, ShieldQuestion, Truck, WalletMinimal } from "lucide-react";
import {
  formatDropoffMeta,
  formatDropoffTitle,
} from "../lib/dropoff.js";
import {
  formatIssueStatus,
  formatIssueType,
  latestOrderIssueForOrder,
} from "../lib/issues.js";
import Navbar from "./Navbar.jsx";
import OrderFoodThumb from "./OrderFoodThumb.jsx";
import { AppShell, Badge, Button, Card } from "./ui/index.js";
import { cx } from "./ui/cx.js";

const ACTIVE_DELIVERY_STATUSES = new Set(["rider_assigned", "picked_up", "in_transit"]);
const COMPLETED_DELIVERY_STATUSES = new Set(["delivered", "delivery_failed", "cancelled", "rejected"]);
const BATCH_ELIGIBLE_ACTIVE_STATUSES = new Set(["rider_assigned", "picked_up"]);

function toneToBadgeState(tone) {
  if (tone === "success") return "success";
  if (tone === "danger") return "danger";
  if (tone === "accent") return "warning";
  return "neutral";
}

function RiderStatusBadge({ children, tone = "neutral", variant = "status", className = "" }) {
  return (
    <Badge
      variant={variant}
      state={toneToBadgeState(tone)}
      className={cx("cbx-ops-badge", className)}
    >
      {children}
    </Badge>
  );
}

function OpsPanel({ as = "article", children, variant = "default", className = "", ...props }) {
  return (
    <Card
      as={as}
      variant={variant}
      className={cx("cbx-ops-panel", className)}
      {...props}
    >
      {children}
    </Card>
  );
}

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
  if (order.status === "rider_assigned") return "Head to vendor. Match the package code before you leave.";
  if (order.status === "picked_up") return "Leave the vendor. Mark delivery started once you're on your way.";
  if (order.status === "in_transit") return "Ask the student for the 6-digit delivery PIN at handoff.";
  if (order.status === "delivery_failed") return "Wait for admin follow-up.";
  if (order.status === "delivered") return "Completed.";
  return "";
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
  if (pickupCount > 0) parts.push(`${pickupCount} pickup${pickupCount === 1 ? "" : "s"} left`);
  if (deliveryCount > 0) parts.push(`${deliveryCount} delivering`);
  if (pinCount > 0) parts.push(`${pinCount} awaiting PIN`);
  return parts.join(" · ") || "No active run tasks.";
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
    if (order?.status !== "delivered") return sum;
    const deliveredAt = new Date(order.delivered_at ?? 0).getTime();
    if (Number.isNaN(deliveredAt) || deliveredAt < todayStartMs) return sum;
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
  const isLive = order.status === "in_transit";

  return (
    <OpsPanel
      className={cx(
        "nested operational-card rider-delivery-card",
        isLive ? "rider-delivery-card-live" : "rider-delivery-card-ready",
      )}
      variant={isLive ? "elevated" : "default"}
    >
      <div className="card-topline order-card-topline">
        <div className="order-card-heading">
          <OrderFoodThumb order={order} compact />
          <div className="order-card-heading-copy">
            <div className="row-inline">
              <RiderStatusBadge tone={statusTone(order.status)}>{orderStatusLabel(order.status)}</RiderStatusBadge>
              <strong>{displayOrderCode(order)}</strong>
            </div>
            <strong className="operational-primary-label">{vendorName(order)}</strong>
            {nextRiderStep(order) ? <p className="muted rider-order-helper">{nextRiderStep(order)}</p> : null}
          </div>
        </div>
        <strong className="order-card-value cbx-ops-summary-value cbx-ops-summary-value--success">{formatGhs(earning?.net_amount_mc ?? order.delivery_fee_mc ?? 0)}</strong>
      </div>

      <div className="rider-delivery-facts">
        <span className="rider-delivery-fact">
          <MapPin size={13} strokeWidth={1.9} />
          {pickupLocation(order)}
        </span>
        {dropoffTitle ? (
          <span className="rider-delivery-fact">
            <Truck size={13} strokeWidth={1.9} />
            {dropoffTitle}
          </span>
        ) : null}
        <span className="rider-delivery-fact">
          <HandCoins size={13} strokeWidth={1.9} />
          {formatGhs(earning?.net_amount_mc ?? order.delivery_fee_mc ?? 0)}
        </span>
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
          <strong className="cbx-ops-summary-value cbx-ops-summary-value--success">{formatGhs(earning?.net_amount_mc ?? order.delivery_fee_mc ?? 0)}</strong>
        </div>
        <div className="surface-strip operational-summary-cell">
          <span className="eyebrow-label">Customer</span>
          <strong>{customerLabel(order)}</strong>
        </div>
      </div>
      {dropoffMeta ? <p className="muted operational-meta-note">{dropoffMeta}</p> : null}

      {order.needs_admin_attention ? (
        <p className="message info">{order.admin_attention_note || "This delivery has been flagged for admin attention."}</p>
      ) : null}
      {issue ? (
        <p className="message info">
          Student reported {formatIssueType(issue.issue_type).toLowerCase()}. Status: {formatIssueStatus(issue.status).toLowerCase()}.
        </p>
      ) : null}
      {batchSize > 1 ? (
        <p className="muted">Batch run — {batchSize} orders from this vendor. Keep package codes separate.</p>
      ) : null}

      {/* ASSIGNED: go to vendor */}
      {order.status === "rider_assigned" ? (
        <div className="stack">
          {!hasArrived && !pickupCode.trim() ? (
            <div className="surface-strip operational-stage-panel operational-stage-panel--warning">
              <span className="eyebrow-label operational-stage-label operational-stage-label--warning">Step 1 — Go to vendor</span>
              <strong>Head to {vendorName(order)}</strong>
              <p className="muted">Tap below once you arrive and are ready to match the package code.</p>
              <Button type="button" variant="secondary" size="lg" onClick={() => onMarkArrived(order.id)} state={actionPending ? "loading" : "default"} disabled={actionPending}>
                <Bike size={15} strokeWidth={1.9} />
                {actionPending ? "Updating..." : "I've arrived"}
              </Button>
            </div>
          ) : (
            <div className="stack">
              <div className="surface-strip pickup-code-panel pickup-code-panel--success">
                <span className="eyebrow-label operational-stage-label operational-stage-label--success">Step 2 — Match package code</span>
                <strong className="pickup-code-value pickup-code-value--compact">{displayOrderCode(order)}</strong>
                <p className="muted">Verify the package label matches before leaving the vendor.</p>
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
              <Button type="button" size="lg" onClick={() => onConfirmPickup(order.id, pickupCode)} state={actionPending ? "loading" : "default"} disabled={actionPending || !pickupCode.trim()}>
                <CheckCircle2 size={15} strokeWidth={1.9} />
                {actionPending ? "Confirming..." : "Confirm pickup"}
              </Button>
            </div>
          )}
        </div>
      ) : null}

      {/* PICKED UP: start delivery */}
      {order.status === "picked_up" ? (
        <div className="surface-strip operational-stage-panel operational-stage-panel--warning">
          <span className="eyebrow-label operational-stage-label operational-stage-label--warning">Step 3 — Start delivery</span>
          <strong>Leave the vendor and go</strong>
          <p className="muted">Switch this order to delivery once you are on your way to the student.</p>
          <Button type="button" size="lg" onClick={() => onTransition(order.id, "in_transit")} state={actionPending ? "loading" : "default"} disabled={actionPending}>
            <Truck size={15} strokeWidth={1.9} />
            {actionPending ? "Starting..." : "Start delivery"}
          </Button>
        </div>
      ) : null}

      {/* IN TRANSIT: confirm delivery with PIN */}
      {order.status === "in_transit" ? (
        <div className="stack">
          <div className="surface-strip operational-stage-panel operational-stage-panel--success">
            <span className="eyebrow-label operational-stage-label operational-stage-label--success">Final step — Confirm delivery</span>
            <strong>Get the 6-digit PIN from the student</strong>
            <p className="muted">Enter it below to complete the handoff and lock in your earnings.</p>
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
          <Button type="button" size="lg" onClick={() => onConfirmDelivery(order.id)} state={actionPending ? "loading" : "default"} disabled={actionPending || !pinValue.trim()}>
            <CheckCircle2 size={15} strokeWidth={1.9} />
            {actionPending ? "Confirming..." : "Confirm delivery"}
          </Button>
        </div>
      ) : null}
    </OpsPanel>
  );
}

function CurrentRunCard({ orders, activeTab, canAddToRun }) {
  return (
    <OpsPanel className="surface-strip run-summary-card rider-run-card rider-run-card--active" variant="soft">
      <div className="section-title-row">
        <div>
          <p className="eyebrow-label rider-run-eyebrow">Active run</p>
          <h3>{runVendorLabel(orders)}</h3>
        </div>
        <RiderStatusBadge tone="accent">
          {orders.length === 1 ? "1 order" : `${orders.length} orders`}
        </RiderStatusBadge>
      </div>
      <p className="muted">{runTaskSummary(orders)}</p>
      {activeTab === "incoming" && canAddToRun ? (
        <p className="muted rider-order-helper">Compatible add-to-run jobs are shown first below.</p>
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
              <RiderStatusBadge tone={runTaskTone(order)}>{runTaskLabel(order)}</RiderStatusBadge>
            </div>
          );
        })}
      </div>
    </OpsPanel>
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
  profileName = "Rider",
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
  const cards = summaryCards({ todayEarnings, earningsSummary, activeCount: activeDeliveries.length, payoutMinimumMc });
  const activeTabTitle = activeTab === "active" ? "Active deliveries" : activeTab === "completed" ? "Completed deliveries" : "Available jobs";
  const activeBatchOrder = activeDeliveries.find((order) => BATCH_ELIGIBLE_ACTIVE_STATUSES.has(order.status)) ?? null;
  const canAddToRun = Boolean(activeBatchOrder) && activeDeliveries.length < riderCapacityLimit;
  const issueByOrderId = new Map((issues ?? []).map((issue) => [issue.order_id, latestOrderIssueForOrder(issues, issue.order_id)]));
  const visibleIssues = (issues ?? []).slice(0, 4);
  const payoutProgress = payoutMinimumMc > 0
    ? Math.min(100, Math.round((earningsSummary.available / payoutMinimumMc) * 100))
    : 100;

  return (
    <AppShell variant="surface" contentWidth="wide" className="cbx-ops-app">
      <Navbar
        roleLabel="Rider Dashboard"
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
      <section className="grid-role rider-shell cbx-ops-shell cbx-ops-shell--rider">

        {/* ─── RIDER HUB HERO ─── */}
        <OpsPanel className={cx("hero-card full-width rider-hero-card cbx-ops-hero cbx-ops-hero--rider", isOnline ? "rider-hero-card--online" : "rider-hero-card--offline")} variant="elevated" as="article">
          <p className={cx("eyebrow rider-hero-eyebrow", !isOnline && "rider-hero-eyebrow--offline")}>Rider Hub</p>
          <div className="section-heading rider-hero-layout">
            <div className="rider-hero-copy">
              <div className="rider-hero-title-row">
                <div className={cx("rider-hero-dot", isOnline ? "rider-hero-dot--online" : "rider-hero-dot--offline")} />
                <h1 className={cx("rider-hero-title", !isOnline && "rider-hero-title--offline")}>{isOnline ? "Ready to move" : "Go online to receive jobs"}</h1>
              </div>
              <p className="rider-hero-note">
                {isOnline
                  ? activeDeliveries.length > 0
                    ? `${activeDeliveries.length} active · ${sortedIncomingOrders.length} incoming job${sortedIncomingOrders.length === 1 ? "" : "s"}`
                    : sortedIncomingOrders.length > 0
                      ? `${sortedIncomingOrders.length} job${sortedIncomingOrders.length === 1 ? "" : "s"} available to claim`
                      : "Ready — no jobs yet"
                  : "You are not visible to the dispatch system"}
              </p>
            </div>
            <div className="rider-hero-side">
              <Button
                type="button"
                variant={isOnline ? "secondary" : "primary"}
                size="lg"
                className={cx("rider-online-toggle", isOnline && "rider-online-toggle--online")}
                onClick={onToggleOnline}
                state={actionPending ? "loading" : "default"}
                disabled={actionPending || !isVerified}
              >
                <Bike size={15} strokeWidth={1.9} />
                {actionPending ? "Updating..." : isOnline ? "Go offline" : "Go online"}
              </Button>
              <div className="pill-row rider-hero-badges">
                <RiderStatusBadge variant="trust" tone={isVerified ? "success" : "danger"}>{statusLabel}</RiderStatusBadge>
                <RiderStatusBadge>{activeDeliveries.length}/{riderCapacityLimit} active</RiderStatusBadge>
              </div>
            </div>
          </div>
          <div className="order-flow rider-hero-flow">
            <span className="rider-hero-flow-step rider-hero-flow-step--accent"><Bike size={14} strokeWidth={1.9} />Claim</span>
            <span><Truck size={14} strokeWidth={1.9} />Deliver</span>
            <span className="rider-hero-flow-step rider-hero-flow-step--success"><HandCoins size={14} strokeWidth={1.9} />Earn</span>
          </div>
        </OpsPanel>

        {/* ─── VERIFICATION BANNER ─── */}
        {!isVerified ? (
          <OpsPanel className="full-width" as="article">
            <p className={verificationStatus === "rejected" ? "message error" : "message info"}>{verificationMessage}</p>
          </OpsPanel>
        ) : null}

        {/* ─── EARNINGS STRIP ─── */}
        <OpsPanel className="full-width operational-strip cbx-ops-summary-strip" as="article">
          {cards.map(({ id, label, value, hint, icon: Icon }) => (
            <div
              className={cx(
                "nested summary-tile cbx-ops-summary-tile",
                id === "available" && "cbx-ops-summary-tile--success",
                id === "today" && todayEarnings > 0 && "cbx-ops-summary-tile--warning",
              )}
              key={id}
            >
              <div className="row-inline">
                <span className="eyebrow-label">{label}</span>
                <Icon size={16} strokeWidth={1.9} className="section-icon" />
              </div>
              <strong className={cx(
                "cbx-ops-summary-value",
                id === "available" && "cbx-ops-summary-value--success",
                id === "today" && todayEarnings > 0 && "cbx-ops-summary-value--warning",
              )}>
                {value}
              </strong>
              <span className="muted">{hint}</span>
            </div>
          ))}
        </OpsPanel>

        {/* ─── ACTIVE RUN (if any active deliveries) ─── */}
        {activeDeliveries.length > 0 ? (
          <OpsPanel className="full-width rider-active-run-shell" variant="soft" as="article">
            <div className="section-title-row">
              <div>
                <p className="eyebrow-label rider-run-eyebrow">On the run</p>
                <h2 className="heading-with-icon">
                  <Truck size={17} strokeWidth={1.9} />
                  Active deliveries
                </h2>
              </div>
              <RiderStatusBadge tone="accent">{activeDeliveries.length} active</RiderStatusBadge>
            </div>
            {activeDeliveries.length > 0 ? (
              <CurrentRunCard orders={activeDeliveries} activeTab={activeTab} canAddToRun={canAddToRun} />
            ) : null}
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
                    onMarkArrived={(orderId) => { setArrivedOrders((current) => ({ ...current, [orderId]: true })); }}
                    onPickupCodeChange={(value) => {
                      const nextValue = value.toUpperCase().replace(/[^A-Z0-9-]/g, "");
                      setPickupCodes((current) => ({ ...current, [order.id]: nextValue }));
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
          </OpsPanel>
        ) : null}

        {/* ─── JOBS + COMPLETED TABS ─── */}
        <OpsPanel className="full-width" as="article">
          <div className="section-heading">
            <div>
              <p className="eyebrow-label">Job queue</p>
              <h2 className="heading-with-icon">
                <Bike size={17} strokeWidth={1.9} />
                {activeTabTitle}
              </h2>
            </div>
            <RiderStatusBadge>
              {activeTab === "incoming" ? sortedIncomingOrders.length : activeTab === "active" ? activeDeliveries.length : completedDeliveries.length}
            </RiderStatusBadge>
          </div>

          <div className="sub-tabs">
            <button type="button" className={`tab-chip ${activeTab === "incoming" ? "active" : ""}`} onClick={() => setActiveTab("incoming")}>
              <Bike size={14} strokeWidth={1.9} />
              Available {sortedIncomingOrders.length > 0 ? `(${sortedIncomingOrders.length})` : ""}
            </button>
            <button type="button" className={`tab-chip ${activeTab === "active" ? "active" : ""}`} onClick={() => setActiveTab("active")}>
              <Truck size={14} strokeWidth={1.9} />
              Active {activeDeliveries.length > 0 ? `(${activeDeliveries.length})` : ""}
            </button>
            <button type="button" className={`tab-chip ${activeTab === "completed" ? "active" : ""}`} onClick={() => setActiveTab("completed")}>
              <CheckCircle2 size={14} strokeWidth={1.9} />
              Completed {completedDeliveries.length > 0 ? `(${completedDeliveries.length})` : ""}
            </button>
          </div>

          {/* ── Incoming jobs ── */}
          <div className="view-pane" hidden={activeTab !== "incoming"} aria-hidden={activeTab !== "incoming"}>
            {!isOnline ? (
              <div className="empty-state compact">
                <strong>You're offline</strong>
                <p>Go online to see and claim available delivery jobs.</p>
              </div>
            ) : sortedIncomingOrders.length === 0 ? (
              <div className="empty-state compact">
                <strong>No jobs right now</strong>
                <p>Pickup-ready orders from nearby vendors will appear here when available.</p>
              </div>
            ) : (
              <div className="list cards rider-grid">
                {sortedIncomingOrders.map((job) => {
                  const isAddToRun = job.batch_mode === "add_to_run";
                  const jobBatchSize = projectedBatchSize(job, activeBatchOrder, orders);
                  const distance = job.distance_km ?? job.pickup_distance_km ?? job.vendor_distance_km;

                  return (
                    <OpsPanel
                      className={cx("nested operational-card rider-job-card", isAddToRun && "rider-job-card-batch")}
                      key={job.id}
                      variant={isAddToRun ? "elevated" : "default"}
                    >
                      <div className="card-topline order-card-topline">
                        <div className="order-card-heading">
                          <OrderFoodThumb order={job} compact />
                          <div className="order-card-heading-copy">
                            <div className="row-inline">
                              {isAddToRun ? (
                                <RiderStatusBadge tone="accent">Add to run</RiderStatusBadge>
                              ) : (
                                <RiderStatusBadge>New job</RiderStatusBadge>
                              )}
                              <strong>{displayOrderCode(job)}</strong>
                            </div>
                            <strong className="operational-primary-label">
                              {job.vendor_profile?.business_name || job.vendor_profile?.full_name || "Vendor"}
                            </strong>
                          </div>
                        </div>
                        <strong className="order-card-value cbx-ops-summary-value cbx-ops-summary-value--success">{formatGhs(job.delivery_fee_mc ?? 0)}</strong>
                      </div>

                      <div className="operational-summary-grid">
                        <div className="surface-strip operational-summary-cell">
                          <span className="eyebrow-label">Pickup</span>
                          <strong>{job.vendor_profile?.campus || "Pickup point"}</strong>
                        </div>
                        {formatDropoffTitle(job) ? (
                          <div className="surface-strip operational-summary-cell">
                            <span className="eyebrow-label">Dropoff</span>
                            <strong>{formatDropoffTitle(job)}</strong>
                          </div>
                        ) : null}
                        <div className="surface-strip operational-summary-cell">
                          <span className="eyebrow-label">Earnings</span>
                          <strong className="cbx-ops-summary-value cbx-ops-summary-value--success">{formatGhs(job.delivery_fee_mc ?? 0)}</strong>
                        </div>
                        {distance != null ? (
                          <div className="surface-strip operational-summary-cell">
                            <span className="eyebrow-label">Distance</span>
                            <strong>{Number(distance).toFixed(1)} km</strong>
                          </div>
                        ) : null}
                      </div>

                      {isAddToRun ? (
                        <p className="muted">
                          Batch run — adds to your current {activeBatchOrder ? runVendorLabel([activeBatchOrder]) : "run"} ({jobBatchSize} orders total).
                        </p>
                      ) : null}

                      {job.needs_admin_attention ? (
                        <p className="message info">{job.admin_attention_note || "This job has been flagged for admin attention."}</p>
                      ) : null}

                      <div className="actions">
                        <Button
                          type="button"
                          onClick={() => onClaimJob(job.id)}
                          size="lg"
                          state={actionPending ? "loading" : "default"}
                          disabled={actionPending || activeDeliveries.length >= riderCapacityLimit}
                        >
                          <Bike size={15} strokeWidth={1.9} />
                          {actionPending ? "Claiming..." : isAddToRun ? "Add to run" : "Claim job"}
                        </Button>
                      </div>
                    </OpsPanel>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── Active deliveries tab ── */}
          <div className="view-pane" hidden={activeTab !== "active"} aria-hidden={activeTab !== "active"}>
            {activeDeliveries.length === 0 ? (
              <div className="empty-state compact">
                <strong>No active deliveries right now</strong>
                <p>Claimed deliveries stay here until the handoff is complete.</p>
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
                      onMarkArrived={(orderId) => { setArrivedOrders((current) => ({ ...current, [orderId]: true })); }}
                      onPickupCodeChange={(value) => {
                        const nextValue = value.toUpperCase().replace(/[^A-Z0-9-]/g, "");
                        setPickupCodes((current) => ({ ...current, [order.id]: nextValue }));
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

          {/* ── Completed deliveries tab ── */}
          <div className="view-pane" hidden={activeTab !== "completed"} aria-hidden={activeTab !== "completed"}>
            {completedDeliveries.length === 0 ? (
              <div className="empty-state compact">
                <strong>No completed deliveries yet</strong>
                <p>Your completed, cancelled, and failed deliveries will appear here.</p>
              </div>
            ) : (
              <div className="list cards rider-grid">
                {completedDeliveries.map((order) => {
                  const earning = findOrderEarning(earnings, order.id);
                  const dropoffTitle = formatDropoffTitle(order);
                  const dropoffMeta = formatDropoffMeta(order, { includeCode: false });
                  return (
                    <OpsPanel className="nested operational-card rider-history-card" key={order.id}>
                      <div className="card-topline order-card-topline">
                        <div className="order-card-heading">
                          <OrderFoodThumb order={order} compact />
                          <div className="order-card-heading-copy">
                            <div className="row-inline">
                              <RiderStatusBadge tone={statusTone(order.status)}>{orderStatusLabel(order.status)}</RiderStatusBadge>
                              <strong>{displayOrderCode(order)}</strong>
                            </div>
                            <p className="muted">
                              {order.delivered_at
                                ? `Completed ${formatDateTime(order.delivered_at)}`
                                : `Updated ${formatDateTime(order.cancelled_at || order.rejected_at || order.placed_at)}`}
                            </p>
                          </div>
                        </div>
                        <strong className="order-card-value">{formatGhs(earning?.net_amount_mc ?? order.delivery_fee_mc ?? 0)}</strong>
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
                    </OpsPanel>
                  );
                })}
              </div>
            )}
          </div>
        </OpsPanel>

        {/* ─── EARNINGS & PAYOUTS ─── */}
        <OpsPanel className="full-width" as="article">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">Earnings & payouts</p>
              <h2 className="heading-with-icon">
                <HandCoins size={17} strokeWidth={1.9} />
                Withdraw earnings
              </h2>
            </div>
            <Button type="button" size="lg" onClick={() => onRequestPayout(earningsSummary.available)} state={actionPending ? "loading" : "default"} disabled={actionPending || !isPayoutEligible}>
              <HandCoins size={15} strokeWidth={1.9} />
              {actionPending ? "Submitting..." : activePayoutRequest ? "Request pending" : "Request payout"}
            </Button>
          </div>

          {/* Payout progress bar */}
          {payoutMinimumMc > 0 ? (
            <div className="rider-payout-progress">
              <div className="rider-payout-progress__meta">
                <span>Payout threshold progress</span>
                <span>{payoutProgress}%</span>
              </div>
              <progress
                className={cx("rider-payout-progress__track", payoutProgress >= 100 && "rider-payout-progress__track--success")}
                value={payoutProgress}
                max="100"
              />
            </div>
          ) : null}

          <div className="split-grid">
            <div className="surface-strip cbx-ops-stat-callout cbx-ops-stat-callout--success">
              <span className="eyebrow-label">Available</span>
              <strong className="cbx-ops-summary-value cbx-ops-summary-value--success">GHS {formatAmount(earningsSummary.available)}</strong>
              <span className="muted">Ready for payout</span>
            </div>
            <div className="surface-strip">
              <span className="eyebrow-label">Pending</span>
              <strong>GHS {formatAmount(earningsSummary.pending)}</strong>
              <span className="muted">Released after review</span>
            </div>
            <div className="surface-strip">
              <span className="eyebrow-label">Threshold</span>
              <strong>GHS {formatAmount(payoutMinimumMc)}</strong>
              <span className="muted">
                {activePayoutRequest
                  ? `${payoutStatusLabel(activePayoutRequest.status)} request in review`
                  : isPayoutEligible
                    ? "Eligible now"
                    : `GHS ${formatAmount(payoutShortfall)} more needed`}
              </span>
            </div>
          </div>

          {activePayoutRequest ? (
            <p className="message info">A payout request is in review. Submit another once it resolves.</p>
          ) : null}
          {!emailVerified ? (
            <p className="message info">Verify your email to unlock payout requests.</p>
          ) : null}
          {earningsSummary.available === 0 && earningsSummary.pending === 0 ? (
            <div className="empty-state compact">
              <strong>No earnings yet</strong>
              <p>Completed deliveries unlock rider earnings here after review.</p>
            </div>
          ) : null}

          <div className="compact-list">
            {payoutRequests.length === 0 ? (
              <div className="empty-state compact">
                <strong>No payout history</strong>
                <p>Submitted payout requests will appear here.</p>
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
        </OpsPanel>
      </section>
    </AppShell>
  );
}
