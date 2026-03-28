import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Bike, CheckCircle2, Clock3, HandCoins, MapPin, ReceiptText, ShieldQuestion, Store, Truck, UtensilsCrossed, WalletMinimal } from "lucide-react";
import {
  formatDropoffDisplayAddress,
  formatDropoffMeta,
} from "../lib/dropoff.js";
import {
  formatIssueStatus,
  formatIssueType,
  latestOrderIssueForOrder,
} from "../lib/issues.js";
import OrderFoodThumb from "./OrderFoodThumb.jsx";

const CHOPBOX_FEE_RATE = 5;

function formatAmount(value) {
  return Number(value ?? 0).toFixed(2);
}

function sortVendorOrders(orders) {
  const rank = {
    placed: 0,
    accepted: 1,
    preparing: 2,
    ready_for_pickup: 3,
    rider_assigned: 4,
    picked_up: 5,
    in_transit: 6,
    delivered: 7,
    cancelled: 8,
    rejected: 9,
    delivery_failed: 10,
  };
  return [...orders].sort((left, right) => {
    const leftRank = rank[left.status] ?? 99;
    const rightRank = rank[right.status] ?? 99;
    if (leftRank !== rightRank) return leftRank - rightRank;
    return new Date(right.placed_at ?? 0).getTime() - new Date(left.placed_at ?? 0).getTime();
  });
}

function nextVendorStep(order) {
  if (order.status === "placed") return "Accept to confirm this order and start prep.";
  if (order.status === "accepted") return "Kitchen queue — start preparing when ready.";
  if (order.status === "preparing") return "Mark ready once plated and packaged.";
  if (order.status === "ready_for_pickup") return "Waiting for rider — keep visible at the counter.";
  if (order.status === "rider_assigned") return "Rider is on the way — prepare for handoff.";
  if (order.status === "picked_up" || order.status === "in_transit") return "Out for delivery.";
  if (order.status === "delivered") return "Completed and settled.";
  if (order.status === "cancelled" || order.status === "rejected") return "Closed.";
  if (order.status === "delivery_failed") return "Contact support for resolution.";
  return "";
}

function vendorStatusHint(order) {
  if (order.status === "placed") return "Confirmed demand";
  if (order.status === "accepted") return "Kitchen started";
  if (order.status === "preparing") return "Cooking now";
  if (order.status === "ready_for_pickup") return "Visible to riders";
  if (order.status === "rider_assigned") return "Handoff imminent";
  if (order.status === "picked_up") return "Picked up";
  if (order.status === "in_transit") return "En route";
  if (order.status === "delivery_failed") return "Delivery issue";
  if (order.status === "delivered") return "Delivered";
  if (order.status === "cancelled" || order.status === "rejected") return "Closed";
  return "";
}

function formatDateTime(value) {
  if (!value) return "n/a";
  return new Date(value).toLocaleString();
}

function payoutStatusLabel(status) {
  if (status === "requested") return "Pending";
  if (status === "approved") return "Approved";
  if (status === "paid") return "Paid";
  if (status === "rejected") return "Rejected";
  return "Unknown";
}

function visualSeed(value) {
  return String(value ?? "").split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function initials(value) {
  return String(value ?? "").split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "CB";
}

function shortOrderId(orderId) {
  if (!orderId) return "";
  return String(orderId).replace(/-/g, "").slice(0, 8).toUpperCase();
}

function displayOrderCode(order) {
  return order.order_code || `CBX-${shortOrderId(order.id)}`;
}

function isOrderScheduledLater(order) {
  return Boolean(order.scheduled_for) && new Date(order.scheduled_for).getTime() > Date.now();
}

function customerLabel(order) {
  return order.student_username || order.student_profile?.username || order.student_profile?.full_name || `Student ${shortOrderId(order.student_profile_id)}`;
}

function riderLabel(order) {
  return order.rider_username || (order.rider_profile_id ? `Rider ${shortOrderId(order.rider_profile_id)}` : "Awaiting assignment");
}

function orderRoomNote(order) {
  return String(order?.dropoff_room_note ?? "").trim();
}

function vendorOrderStatusLabel(status) {
  if (status === "placed") return "New order";
  if (status === "accepted" || status === "preparing") return "Preparing";
  if (status === "ready_for_pickup") return "Awaiting rider";
  if (status === "rider_assigned") return "Rider assigned";
  if (status === "picked_up" || status === "in_transit") return "Out for delivery";
  if (status === "delivered") return "Delivered";
  if (status === "delivery_failed") return "Delivery issue";
  if (status === "cancelled" || status === "rejected") return "Closed";
  return status;
}

function vendorBatchRunSize(order, orders) {
  if (!order.rider_profile_id) return 1;
  return (orders ?? []).filter((candidate) => (
    candidate.rider_profile_id === order.rider_profile_id
      && candidate.vendor_profile_id === order.vendor_profile_id
      && ["rider_assigned", "picked_up", "in_transit"].includes(candidate.status)
  )).length;
}

function isVendorCapacityOrder(order) {
  return !isOrderScheduledLater(order) && ["placed", "accepted", "preparing", "ready_for_pickup", "rider_assigned"].includes(order.status);
}

function vendorCapacityLabel(currentLoad, maxActiveOrders) {
  if (currentLoad >= maxActiveOrders) return "At capacity";
  if (currentLoad >= Math.max(1, maxActiveOrders - 1)) return "Near capacity";
  return "Capacity available";
}

function getInitialDrafts(menuItems) {
  return menuItems.reduce((drafts, item) => {
    drafts[item.id] = {
      name: item.name ?? "",
      description: item.description ?? "",
      price_mc: String(item.price_mc ?? ""),
      image_url: item.image_url ?? null,
      imageFile: null,
    };
    return drafts;
  }, {});
}

function getVendorEarningsSummary(earnings) {
  return earnings.reduce((summary, row) => {
    const amount = Number(row.net_amount_mc ?? 0);
    const isReserved = Array.isArray(row.payout_request_items) && row.payout_request_items.length > 0;
    if (row.settlement_status === "available" && !isReserved) {
      summary.available += amount;
    } else if (row.settlement_status === "available" && isReserved) {
      summary.reserved += amount;
    } else if (row.settlement_status === "on_hold" || row.settlement_status === "pending") {
      summary.onHold += amount;
    } else if (row.settlement_status === "settled") {
      summary.settled += amount;
    }
    if (row.settlement_status !== "reversed") {
      summary.total += amount;
    }
    return summary;
  }, { total: 0, available: 0, onHold: 0, reserved: 0, settled: 0 });
}

function humanizeSettlementStatus(status) {
  return String(status ?? "pending").replace(/_/g, " ");
}

function vendorEconomics(source) {
  const orderValue = Number(source?.gross_order_amount ?? source?.order?.gross_order_amount ?? source?.total_amount_mc ?? source?.order?.total_amount_mc ?? 0);
  const feeAmount = Number(source?.platform_fee_amount ?? source?.order?.platform_fee_amount ?? (orderValue * (CHOPBOX_FEE_RATE / 100)));
  const netAmount = Number(source?.vendor_net_amount ?? source?.order?.vendor_net_amount ?? source?.net_amount_mc ?? Math.max(0, orderValue - feeAmount));
  return { orderValue, feeAmount, netAmount };
}

function VendorRevenueBreakdown({ source }) {
  const economics = vendorEconomics(source);
  return (
    <div className="surface-strip vendor-money-strip" style={{ borderLeft: "3px solid #0f9e78", background: "rgba(15,158,120,0.03)" }}>
      <div className="vendor-money-row">
        <span>Order value</span>
        <strong>GHS {formatAmount(economics.orderValue)}</strong>
      </div>
      <div className="vendor-money-row">
        <span>ChopBox fee ({CHOPBOX_FEE_RATE}%)</span>
        <strong>GHS {formatAmount(economics.feeAmount)}</strong>
      </div>
      <div className="vendor-money-row" style={{ borderTop: "1px solid rgba(0,0,0,0.07)", paddingTop: "6px", marginTop: "2px" }}>
        <span style={{ fontWeight: 600 }}>Your earnings</span>
        <strong style={{ color: "#0f9e78" }}>GHS {formatAmount(economics.netAmount)}</strong>
      </div>
    </div>
  );
}

function MenuItemImagePreview({ name, imageUrl, seed, className = "" }) {
  if (imageUrl) {
    return (
      <div className={`food-thumb menu-photo-thumb ${className}`.trim()}>
        <img src={imageUrl} alt={name ? `${name} menu item` : "Menu item"} loading="lazy" />
      </div>
    );
  }
  return (
    <span className={`food-thumb ${className} tone-${(visualSeed(seed ?? name) % 4) + 1}`.trim()}>
      {initials(name)}
    </span>
  );
}

function MenuItemEditor({ item, draft, onDraftChange, onSave, onToggle, actionPending }) {
  const trimmedName = draft.name.trim();
  const numericPrice = Number(draft.price_mc);
  const isPriceValid = Number.isFinite(numericPrice) && numericPrice > 0;
  const canSave = trimmedName && isPriceValid && !actionPending;
  const fileInputRef = useRef(null);
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    if (!draft.imageFile) { setPreviewUrl(""); return undefined; }
    const objectUrl = URL.createObjectURL(draft.imageFile);
    setPreviewUrl(objectUrl);
    return () => { URL.revokeObjectURL(objectUrl); };
  }, [draft.imageFile]);

  return (
    <div className="card nested">
      <div className="card-header">
        <div>
          <strong>{item.name}</strong>
          <p className="muted">{item.is_active ? "Active · visible to students" : "Inactive · hidden from menu"}</p>
        </div>
        <strong>GHS {formatAmount(item.price_mc)}</strong>
      </div>

      <div className="menu-editor-media">
        <MenuItemImagePreview
          name={draft.name || item.name}
          imageUrl={previewUrl || draft.image_url}
          seed={item.id}
          className="menu-editor-thumb"
        />
        <div className="menu-editor-media-copy">
          <strong>{previewUrl ? "Photo ready to save" : draft.image_url ? "Menu photo" : "No photo yet"}</strong>
          <p className="muted">
            {previewUrl
              ? "Save changes to publish this image."
              : draft.image_url
                ? "Shown in the student menu."
                : "A clear photo helps students decide faster."}
          </p>
          <input
            ref={fileInputRef}
            className="profile-upload-input"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => onDraftChange("imageFile", event.target.files?.[0] ?? null)}
          />
          <div className="actions">
            <button type="button" className="secondary compact-button" onClick={() => fileInputRef.current?.click()} disabled={actionPending}>
              {previewUrl || draft.image_url ? "Replace photo" : "Upload photo"}
            </button>
            <button
              type="button"
              className="ghost compact-button"
              onClick={() => {
                if (previewUrl) { onDraftChange("imageFile", null); } else { onDraftChange("image_url", null); }
                if (fileInputRef.current) { fileInputRef.current.value = ""; }
              }}
              disabled={actionPending || (!previewUrl && !draft.image_url)}
            >
              {previewUrl ? "Clear selection" : "Remove photo"}
            </button>
          </div>
        </div>
      </div>

      <form className="stack" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
        <label>
          <span>Item name</span>
          <input value={draft.name} onChange={(event) => onDraftChange("name", event.target.value)} placeholder="Jollof Rice" required />
        </label>
        <label>
          <span>Description</span>
          <input value={draft.description} onChange={(event) => onDraftChange("description", event.target.value)} placeholder="Short description for the menu" />
        </label>
        <label>
          <span>Price (GHS)</span>
          <input type="number" min="0.01" step="0.01" value={draft.price_mc} onChange={(event) => onDraftChange("price_mc", event.target.value)} required />
        </label>
        {!trimmedName ? <p className="muted">Name is required.</p> : null}
        {trimmedName && !isPriceValid ? <p className="muted">Price must be greater than zero.</p> : null}
        <div className="actions">
          <button type="submit" aria-busy={actionPending} disabled={!canSave}>
            {actionPending ? "Saving..." : "Save changes"}
          </button>
          <button type="button" className="secondary" onClick={onToggle} aria-busy={actionPending} disabled={actionPending}>
            {item.is_active ? "Mark inactive" : "Mark active"}
          </button>
        </div>
      </form>
    </div>
  );
}

function VendorOrderSnapshot({ order, includeRider = true }) {
  const dropoffAddress = formatDropoffDisplayAddress(order);
  const dropoffMeta = formatDropoffMeta(order);
  const roomNote = orderRoomNote(order);

  return (
    <>
      <div className="operational-summary-grid">
        <div className="surface-strip operational-summary-cell">
          <span className="eyebrow-label">Customer</span>
          <strong>{customerLabel(order)}</strong>
        </div>
        {includeRider ? (
          <div className="surface-strip operational-summary-cell">
            <span className="eyebrow-label">Rider</span>
            <strong>{riderLabel(order)}</strong>
          </div>
        ) : null}
        {dropoffAddress ? (
          <div className="surface-strip operational-summary-cell">
            <span className="eyebrow-label">Deliver to</span>
            <strong>{dropoffAddress}</strong>
          </div>
        ) : null}
      </div>
      {dropoffMeta ? <p className="muted operational-meta-note">{dropoffMeta}</p> : null}
      {roomNote ? (
        <div className="surface-strip operational-note-panel" style={{ borderLeft: "3px solid #f59e0b" }}>
          <span className="eyebrow-label">Student note</span>
          <p>{roomNote}</p>
        </div>
      ) : null}
    </>
  );
}

function VendorOrderItems({ order }) {
  if (!order.order_items?.length) return null;
  return (
    <div className="operational-items-list">
      <div className="section-title-row section-title-row-tight">
        <span className="eyebrow-label">What to prepare</span>
        <span className="muted">{order.order_items.length} item{order.order_items.length === 1 ? "" : "s"}</span>
      </div>
      <div className="compact-list">
        {order.order_items.map((item) => (
          <div className="compact-row operational-item-row" key={item.id}>
            <span><strong>{item.item_name}</strong> × {item.quantity}</span>
            <strong>GHS {formatAmount(item.line_total_mc)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function OrderCard({ order, issue, actionPending, onTransition }) {
  const isNew = order.status === "placed";
  const itemCount = order.order_items?.reduce((sum, item) => sum + Number(item.quantity ?? 0), 0) ?? 0;
  const dropoffTitle = formatDropoffTitle(order) || formatDropoffDisplayAddress(order) || "Campus drop-off";
  return (
    <div
      className={`card nested operational-card vendor-order-card ${isNew ? "vendor-order-card-new" : ""} ${order.status === "delivery_failed" ? "vendor-order-card-issue" : ""}`}
      style={isNew ? { borderLeft: "4px solid #f59e0b" } : order.status === "delivery_failed" ? { borderLeft: "4px solid #ef4444" } : {}}
    >
      <div className="card-topline order-card-topline">
        <div className="order-card-heading">
          <OrderFoodThumb order={order} compact />
          <div className="order-card-heading-copy">
            <div className="row-inline">
              <span className={`status-pill ${order.status === "delivery_failed" ? "danger" : order.status === "delivered" ? "success" : isNew ? "accent" : "neutral"}`}>
                {vendorOrderStatusLabel(order.status)}
              </span>
              <strong>{displayOrderCode(order)}</strong>
            </div>
            <strong className="operational-primary-label">{customerLabel(order)}</strong>
            {order.scheduled_for ? <p className="muted">Scheduled: {formatDateTime(order.scheduled_for)}</p> : null}
          </div>
        </div>
        <strong className="order-card-value">GHS {formatAmount(order.total_amount_mc)}</strong>
      </div>

      <div className="vendor-order-facts">
        <span className="vendor-order-fact">
          <ReceiptText size={13} strokeWidth={1.9} />
          {itemCount} item{itemCount === 1 ? "" : "s"}
        </span>
        <span className="vendor-order-fact">
          <MapPin size={13} strokeWidth={1.9} />
          {dropoffTitle}
        </span>
        <span className="vendor-order-fact">
          <WalletMinimal size={13} strokeWidth={1.9} />
          MC-backed
        </span>
      </div>

      {nextVendorStep(order) ? <p className="muted">{nextVendorStep(order)}</p> : null}
      <VendorOrderSnapshot order={order} />
      <VendorOrderItems order={order} />
      <VendorRevenueBreakdown source={order} />

      {order.needs_admin_attention ? (
        <p className="message info">{order.admin_attention_note || "Flagged for admin attention."}</p>
      ) : null}
      {issue ? (
        <p className="message info">
          Student reported {formatIssueType(issue.issue_type).toLowerCase()}. Status: {formatIssueStatus(issue.status).toLowerCase()}.
        </p>
      ) : null}

      <div className="actions">
        {order.status === "placed" ? (
          <button type="button" onClick={() => onTransition(order.id, "accepted")} aria-busy={actionPending} disabled={actionPending}>
            <ReceiptText size={15} strokeWidth={1.9} />
            {actionPending ? "Updating..." : "Accept order"}
          </button>
        ) : null}
        {order.status === "accepted" ? (
          <button type="button" onClick={() => onTransition(order.id, "preparing")} aria-busy={actionPending} disabled={actionPending}>
            <UtensilsCrossed size={15} strokeWidth={1.9} />
            {actionPending ? "Updating..." : "Start preparing"}
          </button>
        ) : null}
        {order.status === "preparing" ? (
          <button type="button" onClick={() => onTransition(order.id, "ready_for_pickup")} aria-busy={actionPending} disabled={actionPending}>
            <Store size={15} strokeWidth={1.9} />
            {actionPending ? "Updating..." : "Mark as ready"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function PickupQueueCard({ order, issue, activeOrders }) {
  const pickupCode = displayOrderCode(order);
  const batchSize = vendorBatchRunSize(order, activeOrders);
  const hasRider = order.status === "rider_assigned";
  const itemCount = order.order_items?.reduce((sum, item) => sum + Number(item.quantity ?? 0), 0) ?? 0;
  const dropoffTitle = formatDropoffTitle(order) || formatDropoffDisplayAddress(order) || "Campus drop-off";

  return (
    <div
      className="card nested operational-card vendor-pickup-card vendor-order-card"
      style={hasRider ? { borderLeft: "4px solid #0f9e78" } : {}}
    >
      <div className="card-topline order-card-topline">
        <div className="order-card-heading">
          <OrderFoodThumb order={order} compact />
          <div className="order-card-heading-copy">
            <div className="row-inline">
              <span className={`status-pill ${hasRider ? "success" : "neutral"}`}>{vendorOrderStatusLabel(order.status)}</span>
              <strong>{pickupCode}</strong>
            </div>
            <strong className="operational-primary-label">{customerLabel(order)}</strong>
          </div>
        </div>
        <strong className="order-card-value">GHS {formatAmount(order.total_amount_mc)}</strong>
      </div>

      <div className="vendor-order-facts">
        <span className="vendor-order-fact">
          <ReceiptText size={13} strokeWidth={1.9} />
          {itemCount} item{itemCount === 1 ? "" : "s"}
        </span>
        <span className="vendor-order-fact">
          <MapPin size={13} strokeWidth={1.9} />
          {dropoffTitle}
        </span>
        <span className="vendor-order-fact">
          <Bike size={13} strokeWidth={1.9} />
          {hasRider ? "Rider locked" : "Waiting for rider"}
        </span>
      </div>

      <div className="surface-strip pickup-code-panel" style={{ borderLeft: "3px solid #0f9e78", background: "rgba(15,158,120,0.03)" }}>
        <span className="eyebrow-label">Handoff code</span>
        <strong style={{ fontSize: "1.15rem", letterSpacing: "0.08em" }}>{pickupCode}</strong>
        <p className="muted">
          {hasRider
            ? `Rider en route: ${riderLabel(order)}. Verify this code before handoff.`
            : "Broadcast to riders. Keep order accessible at the counter."}
        </p>
      </div>

      <VendorOrderSnapshot order={order} />
      <VendorOrderItems order={order} />
      <VendorRevenueBreakdown source={order} />

      {batchSize > 1 ? <p className="muted">Batch run — {batchSize} orders for {riderLabel(order)}.</p> : null}
      {issue ? (
        <p className="message info">
          Student reported {formatIssueType(issue.issue_type).toLowerCase()}. Status: {formatIssueStatus(issue.status).toLowerCase()}.
        </p>
      ) : null}
    </div>
  );
}

export default function VendorDashboard({
  approvalStatus,
  approvalNote,
  emailVerified = true,
  isApproved,
  isOpen,
  maxActiveOrders = 6,
  orders,
  issues,
  earnings,
  payoutRequests,
  onTransition,
  onRequestPayout,
  onToggleOpen,
  actionPending,
  status,
  menuItems,
  menuForm,
  onMenuFormChange,
  onCreateMenuItem,
  onUpdateMenuItem,
  onToggleMenuItem,
}) {
  const visibleOrders = sortVendorOrders(orders);
  const vendorCapacityLimit = Math.max(1, Number(maxActiveOrders ?? 6));
  const scheduledOrders = visibleOrders.filter((order) => isOrderScheduledLater(order));
  const activeOrders = visibleOrders.filter((order) => !isOrderScheduledLater(order) && !["delivered", "cancelled", "rejected"].includes(order.status));
  const [drafts, setDrafts] = useState(() => getInitialDrafts(menuItems));
  const [orderView, setOrderView] = useState("all");
  const createImageInputRef = useRef(null);
  const [createPreviewUrl, setCreatePreviewUrl] = useState("");
  const issueByOrderId = new Map((issues ?? []).map((issue) => [issue.order_id, latestOrderIssueForOrder(issues, issue.order_id)]));
  const visibleIssues = (issues ?? []).slice(0, 4);

  useEffect(() => { setDrafts(getInitialDrafts(menuItems)); }, [menuItems]);

  useEffect(() => {
    if (!menuForm.imageFile) { setCreatePreviewUrl(""); return undefined; }
    const objectUrl = URL.createObjectURL(menuForm.imageFile);
    setCreatePreviewUrl(objectUrl);
    return () => { URL.revokeObjectURL(objectUrl); };
  }, [menuForm.imageFile]);

  const activeMenuItems = menuItems.filter((item) => item.is_active);
  const inactiveMenuItems = menuItems.filter((item) => !item.is_active);
  const createPriceValid = Number(menuForm.price_mc) > 0;
  const newOrders = activeOrders.filter((order) => order.status === "placed");
  const preparingOrders = activeOrders.filter((order) => ["accepted", "preparing"].includes(order.status));
  const kitchenOrders = [...newOrders, ...preparingOrders];
  const pickupOrders = activeOrders.filter((order) => ["ready_for_pickup", "rider_assigned"].includes(order.status));
  const deliveryOrders = activeOrders.filter((order) => ["picked_up", "in_transit", "delivery_failed"].includes(order.status));
  const actionOrders = kitchenOrders;
  const earningsSummary = getVendorEarningsSummary(earnings);
  const statusLabel = approvalStatus === "rejected" ? "rejected" : approvalStatus === "approved" ? "approved" : "pending";
  const statusMessage = approvalStatus === "rejected"
    ? (approvalNote || "Your vendor profile was rejected. Contact support for review.")
    : approvalStatus === "approved"
      ? "Your vendor account is approved and active."
      : "Your vendor profile is pending approval. Orders begin once approved.";
  const showKitchen = orderView === "all" || orderView === "kitchen";
  const showPickup = orderView === "all" || orderView === "pickup";
  const showDelivery = orderView === "all" || orderView === "delivery";
  const showScheduled = orderView === "all" || orderView === "scheduled";
  const currentQueueLoad = visibleOrders.filter((order) => isVendorCapacityOrder(order)).length;
  const isAtCapacity = currentQueueLoad >= vendorCapacityLimit;
  const isNearCapacity = !isAtCapacity && currentQueueLoad >= Math.max(1, vendorCapacityLimit - 1);
  const activePayoutRequest = (payoutRequests ?? []).find((request) => ["requested", "approved"].includes(request.status)) ?? null;
  const isPayoutEligible = emailVerified && earningsSummary.available > 0 && !activePayoutRequest;

  return (
    <section className="grid-role vendor-shell">

      {/* ─── KITCHEN BOARD HERO ─── */}
      <article className="card hero-card full-width vendor-hero-card" style={{ borderLeft: "5px solid #f59e0b" }}>
        <p className="eyebrow" style={{ color: "#d97706", fontWeight: 700, letterSpacing: "0.1em", fontSize: "0.7rem" }}>Kitchen Board</p>
        <div className="section-heading vendor-hero-layout">
          <div>
            <h1 style={{ color: newOrders.length > 0 ? "#fff4dc" : "inherit" }}>
              {newOrders.length > 0 ? newOrders.length : actionOrders.length}
            </h1>
            <p className="vendor-hero-note">Every order here is already backed by committed Meal Credits. Cook with confidence.</p>
            <p className="vendor-hero-subtitle">
              {newOrders.length > 0
                ? "orders ready for the kitchen"
                : actionOrders.length > 0
                  ? "orders moving through prep"
                  : "kitchen clear — no active orders"}
            </p>
          </div>
          <div className="pill-row" style={{ flexDirection: "column", alignItems: "flex-end", gap: "8px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", justifyContent: "flex-end" }}>
              <span className="pill" style={isOpen ? { background: "rgba(15,158,120,0.1)", color: "#0f6e56" } : { background: "rgba(239,68,68,0.1)", color: "#b91c1c" }}>
                {isOpen ? "Open for orders" : "Closed"}
              </span>
              <span className={`pill ${isAtCapacity ? "danger" : isNearCapacity ? "accent" : ""}`}>{currentQueueLoad}/{vendorCapacityLimit} active</span>
              <span className="pill">{activeMenuItems.length} menu items</span>
              {scheduledOrders.length > 0 ? <span className="pill">{scheduledOrders.length} scheduled</span> : null}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "0.72rem", color: "#0f9e78", fontWeight: 600 }}>
              <CheckCircle2 size={12} strokeWidth={2.5} />
              All orders backed by Meal Credits — safe to cook
            </div>
          </div>
        </div>
        <div className="order-flow" style={{ marginTop: "12px" }}>
          <span style={{ color: "#d97706" }}><ReceiptText size={14} strokeWidth={1.9} />Accept</span>
          <span><UtensilsCrossed size={14} strokeWidth={1.9} />Prepare</span>
          <span><Store size={14} strokeWidth={1.9} />Ready</span>
          <span style={{ color: "#0f9e78" }}><Bike size={14} strokeWidth={1.9} />Handoff</span>
        </div>
      </article>

      {/* ─── APPROVAL BANNER (only if not approved) ─── */}
      {!isApproved ? (
        <article className="card full-width">
          <div className="section-heading">
            <div>
              <p className="eyebrow-label">Approval status</p>
              <h2>Account {statusLabel}</h2>
            </div>
          </div>
          <p className={approvalStatus === "rejected" ? "message error" : "message info"}>{statusMessage}</p>
        </article>
      ) : null}

      {/* ─── EARNINGS STRIP ─── */}
      <article className="card full-width operational-strip">
        <div className="nested summary-tile">
          <div className="row-inline">
            <span className="eyebrow-label">Total earnings</span>
            <WalletMinimal size={16} strokeWidth={1.9} className="section-icon" />
          </div>
          <strong>GHS {formatAmount(earningsSummary.total)}</strong>
          <span className="muted">All recorded</span>
        </div>
        <div className="nested summary-tile" style={{ borderLeft: "2px solid #0f9e78" }}>
          <div className="row-inline">
            <span className="eyebrow-label">Available</span>
            <WalletMinimal size={16} strokeWidth={1.9} className="section-icon" />
          </div>
          <strong style={{ color: "#0f9e78" }}>GHS {formatAmount(earningsSummary.available)}</strong>
          <span className="muted">Ready to withdraw</span>
        </div>
        <div className="nested summary-tile">
          <div className="row-inline">
            <span className="eyebrow-label">Clearing</span>
            <Clock3 size={16} strokeWidth={1.9} className="section-icon" />
          </div>
          <strong>GHS {formatAmount(earningsSummary.onHold)}</strong>
          <span className="muted">Settlement window</span>
        </div>
        <div className="nested summary-tile">
          <div className="row-inline">
            <span className="eyebrow-label">Queue load</span>
            <ReceiptText size={16} strokeWidth={1.9} className="section-icon" />
          </div>
          <strong style={{ color: isAtCapacity ? "#ef4444" : isNearCapacity ? "#f59e0b" : "inherit" }}>
            {currentQueueLoad} / {vendorCapacityLimit}
          </strong>
          <span className="muted">{vendorCapacityLabel(currentQueueLoad, vendorCapacityLimit)}</span>
        </div>
        <div className="nested summary-tile">
          <div className="row-inline">
            <span className="eyebrow-label">Settled</span>
            <ReceiptText size={16} strokeWidth={1.9} className="section-icon" />
          </div>
          <strong>GHS {formatAmount(earningsSummary.settled)}</strong>
          <span className="muted">Paid out</span>
        </div>
      </article>

      {/* ─── STORE AVAILABILITY ─── */}
      <article className="card full-width">
        <div className="section-title-row">
          <div>
            <p className="eyebrow-label">Kitchen status</p>
            <h2 className="heading-with-icon">
              <Store size={17} strokeWidth={1.9} />
              Store availability
            </h2>
          </div>
          <button type="button" className={isOpen ? "secondary" : ""} onClick={onToggleOpen} aria-busy={actionPending} disabled={actionPending || !isApproved}>
            <Store size={15} strokeWidth={1.9} />
            {actionPending ? "Updating..." : isOpen ? "Pause orders" : "Reopen store"}
          </button>
        </div>
        <div className="split-grid">
          <div className="surface-strip">
            <span className="eyebrow-label">Accepting orders</span>
            <strong>{isOpen ? "Open" : "Paused"}</strong>
            <span className="muted">
              {isOpen
                ? "Students can place new orders right now."
                : "Checkout is paused. Students can still browse your menu."}
            </span>
          </div>
          <div className="surface-strip">
            <span className="eyebrow-label">Active menu items</span>
            <strong>{activeMenuItems.length} active</strong>
            <span className="muted">Inactive items stay hidden until restored.</span>
          </div>
        </div>
        {!isApproved ? <p className="message info">Store controls activate after vendor approval.</p> : null}
      </article>

      {/* ─── LIVE ORDER BOARD ─── */}
      {isApproved ? (
        <article className="card full-width">
          <div className="section-heading">
            <div>
              <p className="eyebrow-label">Live queue</p>
              <h2 className="heading-with-icon">
                <UtensilsCrossed size={17} strokeWidth={1.9} />
                Kitchen & delivery board
              </h2>
            </div>
            <div className="section-heading-actions">
              {orderView !== "all" ? (
                <button type="button" className="secondary compact-button back-button" onClick={() => setOrderView("all")}>
                  <ArrowLeft size={15} strokeWidth={1.9} />
                  All queues
                </button>
              ) : null}
            </div>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="empty-state compact">
              <strong>Kitchen is clear</strong>
              <p>New student orders will appear here as they arrive.</p>
            </div>
          ) : (
            <div className="stack">
              {/* Issues panel */}
              {visibleIssues.length > 0 ? (
                <div className="surface-strip" style={{ borderLeft: "3px solid #ef4444" }}>
                  <div className="section-title-row">
                    <div>
                      <p className="eyebrow-label" style={{ color: "#ef4444" }}>Attention needed</p>
                      <h3 className="heading-with-icon">
                        <ShieldQuestion size={16} strokeWidth={1.9} />
                        Reported issues
                      </h3>
                    </div>
                    <span className="status-pill danger">{(issues ?? []).length}</span>
                  </div>
                  <div className="compact-list">
                    {visibleIssues.map((issue) => (
                      <div className="compact-row" key={issue.id}>
                        <div>
                          <strong>{issue.order?.order_code || displayOrderCode({ id: issue.order_id })}</strong>
                          <p className="muted">{formatIssueType(issue.issue_type)} — {formatIssueStatus(issue.status)}</p>
                        </div>
                        <span className="muted">{formatDateTime(issue.created_at)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {isAtCapacity ? (
                <p className="message info">Kitchen is at full capacity. New orders are paused until one clears.</p>
              ) : null}
              {isNearCapacity ? (
                <p className="message info">Queue is near capacity. Clear an active order soon.</p>
              ) : null}

              {/* Queue tabs */}
              <div className="sub-tabs">
                <button type="button" className={`tab-chip ${orderView === "all" ? "active" : ""}`} onClick={() => setOrderView("all")}>
                  <ReceiptText size={14} strokeWidth={1.9} />All
                </button>
                <button type="button" className={`tab-chip ${orderView === "kitchen" ? "active" : ""}`} onClick={() => setOrderView("kitchen")}>
                  <UtensilsCrossed size={14} strokeWidth={1.9} />
                  Kitchen {kitchenOrders.length > 0 ? `(${kitchenOrders.length})` : ""}
                </button>
                <button type="button" className={`tab-chip ${orderView === "pickup" ? "active" : ""}`} onClick={() => setOrderView("pickup")}>
                  <Bike size={14} strokeWidth={1.9} />
                  Pickup {pickupOrders.length > 0 ? `(${pickupOrders.length})` : ""}
                </button>
                <button type="button" className={`tab-chip ${orderView === "delivery" ? "active" : ""}`} onClick={() => setOrderView("delivery")}>
                  <Truck size={14} strokeWidth={1.9} />
                  Out for delivery {deliveryOrders.length > 0 ? `(${deliveryOrders.length})` : ""}
                </button>
                <button type="button" className={`tab-chip ${orderView === "scheduled" ? "active" : ""}`} onClick={() => setOrderView("scheduled")}>
                  <Clock3 size={14} strokeWidth={1.9} />
                  Scheduled {scheduledOrders.length > 0 ? `(${scheduledOrders.length})` : ""}
                </button>
              </div>

              {/* Kitchen */}
              <div className="view-pane" hidden={!showKitchen} aria-hidden={!showKitchen}>
                <div className="vendor-queue-group vendor-queue-group-new">
                  <div className="section-title-row section-title-row-tight">
                    <div>
                      <strong>New orders</strong>
                      <p className="muted">Accept to confirm — every order is Meal Credit–backed.</p>
                    </div>
                    <span className={`status-pill ${newOrders.length > 0 ? "accent" : "neutral"}`}>{newOrders.length}</span>
                  </div>
                  {newOrders.length === 0 ? (
                    <div className="empty-state compact">
                      <strong>No new orders right now</strong>
                      <p>Incoming orders will appear here for acceptance.</p>
                    </div>
                  ) : (
                    <div className="list cards">
                      {newOrders.map((order) => (
                        <OrderCard key={order.id} order={order} issue={issueByOrderId.get(order.id)} actionPending={actionPending} onTransition={onTransition} />
                      ))}
                    </div>
                  )}
                </div>
                <div className="vendor-queue-group vendor-queue-group-prep">
                  <div className="section-title-row section-title-row-tight">
                    <div>
                      <strong>Preparing</strong>
                      <p className="muted">Mark each order ready once plated and packaged.</p>
                    </div>
                    <span className="status-pill neutral">{preparingOrders.length}</span>
                  </div>
                  {preparingOrders.length === 0 ? (
                    <div className="empty-state compact">
                      <strong>Nothing in prep</strong>
                      <p>Accepted orders move here when kitchen work starts.</p>
                    </div>
                  ) : (
                    <div className="list cards">
                      {preparingOrders.map((order) => (
                        <OrderCard key={order.id} order={order} issue={issueByOrderId.get(order.id)} actionPending={actionPending} onTransition={onTransition} />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Pickup */}
              <div className="view-pane" hidden={!showPickup} aria-hidden={!showPickup}>
                <div className="vendor-queue-group vendor-queue-group-pickup">
                  <div className="section-title-row section-title-row-tight">
                    <div>
                      <strong>Ready for pickup</strong>
                      <p className="muted">Packaged and on the counter. Rider handoff in progress.</p>
                    </div>
                    <span className="status-pill neutral">{pickupOrders.length}</span>
                  </div>
                  {pickupOrders.length === 0 ? (
                    <div className="empty-state compact">
                      <strong>No orders awaiting pickup</strong>
                      <p>Orders marked ready will appear here.</p>
                    </div>
                  ) : (
                    <div className="list cards">
                      {pickupOrders.map((order) => (
                        <PickupQueueCard key={order.id} order={order} issue={issueByOrderId.get(order.id)} activeOrders={activeOrders} />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Delivery */}
              <div className="view-pane" hidden={!showDelivery} aria-hidden={!showDelivery}>
                <div className="vendor-queue-group vendor-queue-group-delivery">
                  <div className="section-title-row section-title-row-tight">
                    <div>
                      <strong>Out for delivery</strong>
                      <p className="muted">Rider collected and is en route.</p>
                    </div>
                    <span className="status-pill neutral">{deliveryOrders.length}</span>
                  </div>
                  {deliveryOrders.length === 0 ? (
                    <div className="empty-state compact">
                      <strong>No active deliveries</strong>
                      <p>Picked-up orders will appear here while in transit.</p>
                    </div>
                  ) : (
                    <div className="list cards">
                      {deliveryOrders.map((order) => (
                        <OrderCard key={order.id} order={order} issue={issueByOrderId.get(order.id)} actionPending={actionPending} onTransition={onTransition} />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Scheduled */}
              <div className="view-pane" hidden={!showScheduled} aria-hidden={!showScheduled}>
                <div className="vendor-queue-group vendor-queue-group-scheduled">
                  <div className="section-title-row section-title-row-tight">
                    <div>
                      <strong>Scheduled orders</strong>
                      <p className="muted">Pre-orders queued for a future time slot.</p>
                    </div>
                    <span className="status-pill neutral">{scheduledOrders.length}</span>
                  </div>
                  {scheduledOrders.length === 0 ? (
                    <div className="empty-state compact">
                      <strong>No scheduled orders</strong>
                      <p>Pre-ordered meals will appear here with their delivery window.</p>
                    </div>
                  ) : (
                    <div className="list cards">
                      {scheduledOrders.map((order) => (
                        <OrderCard key={order.id} order={order} issue={issueByOrderId.get(order.id)} actionPending={actionPending} onTransition={onTransition} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </article>
      ) : null}

      {/* ─── EARNINGS BREAKDOWN ─── */}
      <article className="card full-width">
        <div className="section-title-row">
          <div>
            <p className="eyebrow-label">Monetization</p>
            <h2 className="heading-with-icon">
              <WalletMinimal size={17} strokeWidth={1.9} />
              Earnings breakdown
            </h2>
          </div>
          <span className="muted">Fee: {CHOPBOX_FEE_RATE}%</span>
        </div>
        <p className="muted">Per-order view of gross value, platform fee, and your net earnings.</p>
        {(earnings ?? []).length === 0 ? (
          <div className="empty-state compact">
            <strong>No earnings yet</strong>
            <p>Completed orders will show their value, fee, and net payout here.</p>
          </div>
        ) : (
          <div className="compact-list vendor-earnings-breakdown-list">
            {(earnings ?? []).slice(0, 6).map((row) => (
              <div className="compact-row vendor-earning-row" key={row.id}>
                <div className="vendor-earning-main">
                  <div className="row-inline">
                    <strong>{row.order?.order_code || `Order ${shortOrderId(row.order_id)}`}</strong>
                    <span className={`status-pill ${row.settlement_status === "settled" ? "success" : row.settlement_status === "available" ? "accent" : "neutral"}`}>
                      {humanizeSettlementStatus(row.settlement_status)}
                    </span>
                  </div>
                  <p className="muted">{formatDateTime(row.order?.delivered_at ?? row.created_at)}</p>
                  <VendorRevenueBreakdown source={row} />
                </div>
                <strong className="vendor-earning-net">GHS {formatAmount(row.net_amount_mc)}</strong>
              </div>
            ))}
          </div>
        )}
      </article>

      {earningsSummary.total === 0 ? (
        <article className="card full-width">
          <div className="empty-state compact">
            <strong>No earnings recorded yet</strong>
            <p>Vendor earnings appear here after completed orders clear the settlement window.</p>
          </div>
        </article>
      ) : null}

      {/* ─── PAYOUTS ─── */}
      <article className="card full-width">
        <div className="section-title-row">
          <div>
            <p className="eyebrow-label">Payouts</p>
            <h2 className="heading-with-icon">
              <HandCoins size={17} strokeWidth={1.9} />
              Withdraw earnings
            </h2>
          </div>
          <button type="button" onClick={() => onRequestPayout(earningsSummary.available)} aria-busy={actionPending} disabled={actionPending || !isPayoutEligible}>
            <HandCoins size={15} strokeWidth={1.9} />
            {actionPending ? "Submitting..." : activePayoutRequest ? "Request pending" : "Request payout"}
          </button>
        </div>
        <div className="split-grid">
          <div className="surface-strip" style={{ borderLeft: "2px solid #0f9e78" }}>
            <span className="eyebrow-label">Available balance</span>
            <strong style={{ color: "#0f9e78" }}>GHS {formatAmount(earningsSummary.available)}</strong>
            <span className="muted">Withdrawable now</span>
          </div>
          <div className="surface-strip">
            <span className="eyebrow-label">Clearing</span>
            <strong>GHS {formatAmount(earningsSummary.onHold)}</strong>
            <span className="muted">Settlement window clearing</span>
          </div>
          <div className="surface-strip">
            <span className="eyebrow-label">In request</span>
            <strong>GHS {formatAmount(earningsSummary.reserved)}</strong>
            <span className="muted">
              {activePayoutRequest
                ? `${payoutStatusLabel(activePayoutRequest.status)} since ${formatDateTime(activePayoutRequest.requested_at)}`
                : "No active request"}
            </span>
          </div>
        </div>
        <p className="muted">ChopBox fee is fixed at {CHOPBOX_FEE_RATE}% per completed order.</p>
        {activePayoutRequest ? (
          <p className="message info">A payout request is in review. Submit another once this one resolves.</p>
        ) : null}
        {!emailVerified ? (
          <p className="message info">Verify your email to unlock payout requests.</p>
        ) : null}
        {earningsSummary.available === 0 && earningsSummary.onHold === 0 && earningsSummary.reserved === 0 ? (
          <div className="empty-state compact">
            <strong>No payout balance yet</strong>
            <p>Earnings appear here once completed orders clear the settlement window.</p>
          </div>
        ) : null}
        <div className="compact-list">
          {(payoutRequests ?? []).length === 0 ? (
            <div className="empty-state compact">
              <strong>No payout history</strong>
              <p>Submitted payout requests will appear here with their status.</p>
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

      {/* ─── ADD MENU ITEM ─── */}
      <article className="card">
        <div className="section-heading">
          <div>
            <p className="eyebrow-label">Menu management</p>
            <h2>Add menu item</h2>
          </div>
          <UtensilsCrossed size={18} strokeWidth={1.9} className="section-icon" />
        </div>
        {actionPending ? <p className="muted">Saving changes...</p> : null}
        {status?.message ? (
          <p className={`message ${status.type ?? "info"}`}>{status.message}</p>
        ) : null}
        <form className="stack" onSubmit={(event) => { event.preventDefault(); onCreateMenuItem(); }}>
          <div className="menu-editor-media create-menu-media">
            <MenuItemImagePreview
              name={menuForm.name || "Menu item"}
              imageUrl={createPreviewUrl}
              seed={menuForm.name || "create"}
              className="menu-editor-thumb"
            />
            <div className="menu-editor-media-copy">
              <strong>{createPreviewUrl ? "Photo ready to upload" : "Add a menu photo"}</strong>
              <p className="muted">
                {createPreviewUrl
                  ? "This will publish when you add the item."
                  : "A clear photo makes items easier to browse and more appetising."}
              </p>
              <input
                ref={createImageInputRef}
                className="profile-upload-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => onMenuFormChange("imageFile", event.target.files?.[0] ?? null)}
              />
              <div className="actions">
                <button type="button" className="secondary compact-button" onClick={() => createImageInputRef.current?.click()} disabled={actionPending}>
                  {createPreviewUrl ? "Replace photo" : "Upload photo"}
                </button>
                <button
                  type="button"
                  className="ghost compact-button"
                  onClick={() => {
                    onMenuFormChange("imageFile", null);
                    if (createImageInputRef.current) { createImageInputRef.current.value = ""; }
                  }}
                  disabled={actionPending || !createPreviewUrl}
                >
                  Clear selection
                </button>
              </div>
            </div>
          </div>
          <label>
            <span>Item name</span>
            <input value={menuForm.name} onChange={(event) => onMenuFormChange("name", event.target.value)} placeholder="Jollof Rice" required />
          </label>
          <label>
            <span>Description</span>
            <input value={menuForm.description} onChange={(event) => onMenuFormChange("description", event.target.value)} placeholder="Short item description" />
          </label>
          <label>
            <span>Price (GHS)</span>
            <input type="number" min="0.01" step="0.01" value={menuForm.price_mc} onChange={(event) => onMenuFormChange("price_mc", event.target.value)} required />
          </label>
          <button type="submit" aria-busy={actionPending} disabled={actionPending || !menuForm.name.trim() || !createPriceValid}>
            {actionPending ? "Saving..." : "Add menu item"}
          </button>
          {!menuForm.name.trim() ? <p className="muted">Name is required.</p> : null}
          {menuForm.name.trim() && !createPriceValid ? <p className="muted">Price must be greater than zero.</p> : null}
        </form>
      </article>

      {/* ─── MENU CATALOG ─── */}
      <article className="card full-width">
        <div className="section-heading">
          <div>
            <p className="eyebrow-label">Catalog</p>
            <h2>Current menu</h2>
          </div>
          <Store size={18} strokeWidth={1.9} className="section-icon" />
        </div>
        <p className="muted">Keep active items visible to students. Mark sold-out items inactive.</p>
        {actionPending ? <p className="muted">Updating menu...</p> : null}
        {menuItems.length === 0 ? (
          <p className="muted">Add your first item above to get started.</p>
        ) : (
          <div className="stack">
            <div>
              <strong>Active items ({activeMenuItems.length})</strong>
              {activeMenuItems.length === 0 ? (
                <p className="muted">No active items right now.</p>
              ) : (
                <div className="list cards">
                  {activeMenuItems.map((item) => (
                    <MenuItemEditor
                      key={item.id}
                      item={item}
                      draft={drafts[item.id] ?? { name: item.name, description: item.description ?? "", price_mc: String(item.price_mc ?? ""), image_url: item.image_url ?? null, imageFile: null }}
                      onDraftChange={(field, value) => {
                        setDrafts((current) => ({
                          ...current,
                          [item.id]: { ...(current[item.id] ?? { name: item.name, description: item.description ?? "", price_mc: String(item.price_mc ?? ""), image_url: item.image_url ?? null, imageFile: null }), [field]: value },
                        }));
                      }}
                      onSave={() => onUpdateMenuItem(item.id, drafts[item.id] ?? item)}
                      onToggle={() => onToggleMenuItem(item.id, false)}
                      actionPending={actionPending}
                    />
                  ))}
                </div>
              )}
            </div>
            <div>
              <strong>Inactive items ({inactiveMenuItems.length})</strong>
              {inactiveMenuItems.length === 0 ? (
                <p className="muted">No inactive items.</p>
              ) : (
                <div className="list cards">
                  {inactiveMenuItems.map((item) => (
                    <MenuItemEditor
                      key={item.id}
                      item={item}
                      draft={drafts[item.id] ?? { name: item.name, description: item.description ?? "", price_mc: String(item.price_mc ?? ""), image_url: item.image_url ?? null, imageFile: null }}
                      onDraftChange={(field, value) => {
                        setDrafts((current) => ({
                          ...current,
                          [item.id]: { ...(current[item.id] ?? { name: item.name, description: item.description ?? "", price_mc: String(item.price_mc ?? ""), image_url: item.image_url ?? null, imageFile: null }), [field]: value },
                        }));
                      }}
                      onSave={() => onUpdateMenuItem(item.id, drafts[item.id] ?? item)}
                      onToggle={() => onToggleMenuItem(item.id, true)}
                      actionPending={actionPending}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </article>
    </section>
  );
}
