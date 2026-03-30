import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  ChevronDown,
  CreditCard,
  LifeBuoy,
  LogOut,
  ReceiptText,
  RefreshCw,
  Search,
  Settings,
  ShieldQuestion,
  ShoppingBag,
  Store,
  Truck,
  WalletMinimal,
} from "lucide-react";
import ProfileAvatar from "./ProfileAvatar.jsx";
import {
  formatDropoffMeta,
  formatDropoffSelectionPreview,
  formatDropoffTitle,
} from "../lib/dropoff.js";
import {
  formatIssueStatus,
  formatIssueType,
  isActiveOrderIssue,
  ORDER_ISSUE_TYPES,
} from "../lib/issues.js";
import { AppShell, Badge, Button, Card, SectionContainer } from "./ui/index.js";
import { cx } from "./ui/cx.js";

const MENU_FILTERS = ["all", "meals", "rice", "drinks", "snacks"];
const TOP_UP_SUGGESTIONS = ["20", "50", "100"];
const HISTORY_STORAGE_KEY = "chopbox-cleared-history";
const DELIVERY_CELEBRATION_STORAGE_KEY = "chopbox-seen-delivery-celebrations.v1";

function noop() {}
async function noopAsync() {
  return false;
}

function formatAmount(value) {
  return Number(value ?? 0).toFixed(2);
}

function formatGhs(value) {
  return `GHS ${formatAmount(value)}`;
}

function truncateCopy(value, maxLength = 88) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function selectedItemCount(cart) {
  return Object.values(cart ?? {}).reduce((sum, quantity) => sum + Number(quantity ?? 0), 0);
}

function toDatetimeLocalValue(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  const localDate = new Date(date.getTime() - (offset * 60 * 1000));
  return localDate.toISOString().slice(0, 16);
}

function formatDateTime(value) {
  if (!value) return "n/a";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "n/a";
  return date.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getMinimumScheduledValue(leadTimeMinutes) {
  const target = new Date(Date.now() + (Number(leadTimeMinutes ?? 0) * 60 * 1000));
  return toDatetimeLocalValue(target.toISOString());
}

function canStudentCancelOrder(order) {
  return order?.status === "placed";
}

function hasActiveDeliveryPin(order) {
  if (order?.status !== "in_transit") return false;
  if (!order?.delivery_pin_plaintext || !order?.delivery_pin_expires_at) return false;
  return new Date(order.delivery_pin_expires_at).getTime() > Date.now();
}

function isOrderHoldingReservation(order) {
  return [
    "placed",
    "accepted",
    "preparing",
    "ready_for_pickup",
    "rider_assigned",
    "picked_up",
    "in_transit",
    "delivery_failed",
  ].includes(order?.status);
}

function deliveredMealSpendThisWeek(orders) {
  const weekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);

  return (orders ?? []).reduce((sum, order) => {
    if (order?.status !== "delivered") return sum;

    const completedAt = new Date(order.delivered_at ?? order.updated_at ?? order.created_at ?? 0).getTime();
    if (Number.isNaN(completedAt) || completedAt < weekAgo) return sum;

    return sum + Number(order.total_amount_mc ?? 0);
  }, 0);
}

function topupStatusLabel(request) {
  if (request?.status === "succeeded") return "Completed";
  if (request?.status === "failed" && request?.metadata?.expired) return "Expired";
  if (request?.status === "pending") return "Pending";
  if (request?.status === "failed") return "Failed";
  return request?.status || "Unknown";
}

function shortOrderId(orderId) {
  if (!orderId) return "";
  return String(orderId).replace(/-/g, "").slice(0, 8).toUpperCase();
}

function displayOrderCode(order) {
  return order?.order_code || `CBX-${shortOrderId(order?.id)}`;
}

function vendorDisplayName(vendor) {
  return vendor?.business_name || vendor?.full_name || `Vendor ${shortOrderId(vendor?.id)}`;
}

function studentOrderStatusHint(order) {
  if (!order) return "No active order";
  if (order.status === "placed") return order.scheduled_for ? "Scheduled" : "Waiting for vendor";
  if (order.status === "accepted") return "Accepted";
  if (order.status === "preparing") return "Being prepared";
  if (order.status === "ready_for_pickup") return "Ready for pickup";
  if (order.status === "rider_assigned") return "Rider assigned";
  if (order.status === "picked_up") return "Picked up";
  if (order.status === "in_transit") return "On the way";
  if (order.status === "delivered") return "Delivered";
  if (order.status === "cancelled") return "Cancelled";
  if (order.status === "rejected") return "Rejected";
  if (order.status === "delivery_failed") return "Needs support";
  return order.status || "Unknown";
}

function isActiveStudentOrder(order) {
  return !["delivered", "cancelled", "rejected"].includes(order?.status);
}

function canReportIssue(order) {
  return Boolean(order) && !["cancelled", "rejected"].includes(order?.status);
}

function orderStatusTone(status) {
  if (["delivered"].includes(status)) return "success";
  if (["cancelled", "rejected", "delivery_failed"].includes(status)) return "danger";
  if (["accepted", "preparing", "ready_for_pickup", "rider_assigned", "picked_up", "in_transit"].includes(status)) return "warning";
  return "neutral";
}

function firstName(name) {
  return String(name ?? "").trim().split(" ")[0] || "there";
}

function greetingForTime() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function visualSeed(value) {
  return String(value ?? "")
    .split("")
    .reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function initials(value) {
  return String(value ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "CB";
}

function formatDateLabel(value) {
  if (!value) return "Unknown date";
  return new Date(value).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function groupHistoryOrders(orders) {
  return (orders ?? []).reduce((groups, order) => {
    const key = formatDateLabel(order.delivered_at ?? order.updated_at ?? order.placed_at ?? order.created_at);
    groups[key] = groups[key] ?? [];
    groups[key].push(order);
    return groups;
  }, {});
}

function orderCompletedAt(order) {
  return new Date(order?.delivered_at ?? order?.updated_at ?? order?.created_at ?? 0).getTime();
}

function canQuickReorder(order) {
  return Boolean(order?.vendor_profile_id) && Array.isArray(order?.order_items) && order.order_items.length > 0;
}

function normalizeMenuReference(value) {
  return String(value ?? "").trim().toLowerCase();
}

function buildVendorOrderCounts(orders) {
  return (orders ?? []).reduce((counts, order) => {
    if (order?.status !== "delivered" || !order?.vendor_profile_id) return counts;
    counts.set(order.vendor_profile_id, (counts.get(order.vendor_profile_id) ?? 0) + 1);
    return counts;
  }, new Map());
}

function buildMenuItemOrderCounts(orders) {
  const counts = new Map();

  for (const order of orders ?? []) {
    if (order?.status !== "delivered") continue;

    for (const item of order.order_items ?? []) {
      const key = item?.menu_item_id ?? normalizeMenuReference(item?.item_name);
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + Number(item?.quantity ?? 0));
    }
  }

  return counts;
}

function isLowMealBalance(balanceMc, deliveryFeeMc) {
  const balance = Number(balanceMc ?? 0);
  const threshold = Math.max(20, Number(deliveryFeeMc ?? 0) + 12);
  return balance > 0 && balance < threshold;
}

function readSeenDeliveryCelebrations() {
  if (typeof window === "undefined") return {};

  try {
    const value = window.localStorage.getItem(DELIVERY_CELEBRATION_STORAGE_KEY);
    const parsed = value ? JSON.parse(value) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeSeenDeliveryCelebrations(value) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DELIVERY_CELEBRATION_STORAGE_KEY, JSON.stringify(value));
}

function markDeliveryCelebrationSeen(orderId) {
  if (!orderId || typeof window === "undefined") return;

  const nextValue = {
    ...readSeenDeliveryCelebrations(),
    [orderId]: true,
  };

  writeSeenDeliveryCelebrations(nextValue);
}

function readClearedHistory() {
  if (typeof window === "undefined") return [];

  try {
    const value = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    return value ? JSON.parse(value) : [];
  } catch {
    return [];
  }
}

function writeClearedHistory(ids) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(ids));
}

function filterMatches(item, searchTerm, category) {
  const haystack = `${item?.name ?? ""} ${item?.description ?? ""}`.toLowerCase();
  const search = String(searchTerm ?? "").trim().toLowerCase();

  if (search && !haystack.includes(search)) {
    return false;
  }

  if (category === "all") return true;
  if (category === "rice") return /rice|jollof|waakye|fried rice/.test(haystack);
  if (category === "drinks") return /drink|juice|water|soda|malt|tea|coffee/.test(haystack);
  if (category === "snacks") return /snack|cake|pie|roll|chips|fries/.test(haystack);
  if (category === "meals") {
    return !/drink|juice|water|soda|malt|tea|coffee|snack|cake|pie|roll|chips|fries/.test(haystack);
  }

  return true;
}

function isPopularItem(itemId, itemName, recentItemCounts) {
  const count = recentItemCounts.get(itemId) ?? recentItemCounts.get(normalizeMenuReference(itemName)) ?? 0;
  return count >= 3;
}

function statusBadgeVariant(status) {
  return orderStatusTone(status) === "warning" ? "trust" : "status";
}

function orderProgressIndex(status) {
  if (status === "placed") return 0;
  if (status === "accepted" || status === "preparing") return 1;
  if (status === "ready_for_pickup" || status === "rider_assigned") return 2;
  if (status === "picked_up" || status === "in_transit") return 3;
  if (status === "delivered") return 4;
  if (status === "cancelled" || status === "rejected" || status === "delivery_failed") return 3;
  return 0;
}

function imageUrlForItem(item) {
  return item?.image_url || item?.photo_url || item?.thumbnail_url || "";
}

function imageUrlForVendor(vendor) {
  return vendor?.image_url || vendor?.cover_image_url || vendor?.logo_url || vendor?.avatar_url || "";
}

function MediaThumb({
  src,
  label,
  seedValue,
  size = "md",
  fallback = "",
  badge = null,
}) {
  const tone = (visualSeed(seedValue) % 4) + 1;

  return (
    <div className={cx("cbx-student-media", `cbx-student-media--${size}`, `cbx-student-media--tone-${tone}`)} aria-hidden="true">
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : (
        <span className="cbx-student-media__fallback">{fallback || initials(label)}</span>
      )}
      {badge ? <span className="cbx-student-media__badge">{badge}</span> : null}
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  copy,
  compact = false,
  action = null,
}) {
  return (
    <div className={cx("cbx-student-empty", compact && "cbx-student-empty--compact")}>
      {Icon ? (
        <div className="cbx-student-empty__icon" aria-hidden="true">
          <Icon size={18} strokeWidth={1.9} />
        </div>
      ) : null}
      <div className="cbx-stack-xs">
        <strong>{title}</strong>
        <p className="cbx-small">{copy}</p>
      </div>
      {action ? <div className="cbx-student-empty__action">{action}</div> : null}
    </div>
  );
}

function PanelHeading({ eyebrow, title, description, action = null }) {
  return (
    <div className="cbx-student-panel-heading">
      <div className="cbx-stack-xs">
        {eyebrow ? <span className="cbx-eyebrow">{eyebrow}</span> : null}
        <h2 className="cbx-h3">{title}</h2>
        {description ? <p className="cbx-body">{description}</p> : null}
      </div>
      {action ? <div className="cbx-student-panel-heading__action">{action}</div> : null}
    </div>
  );
}

function OrderTimeline({ order }) {
  const progressIndex = orderProgressIndex(order?.status);
  const failed = ["cancelled", "rejected", "delivery_failed"].includes(order?.status);
  const steps = [
    { id: "placed", label: "Placed" },
    { id: "preparing", label: "Kitchen" },
    { id: "ready", label: "Pickup" },
    { id: "transit", label: "Transit" },
    { id: "delivered", label: "Delivered" },
  ];

  return (
    <ol className="cbx-student-timeline" aria-label="Order progress">
      {steps.map((step, index) => {
        let state = "upcoming";
        if (index < progressIndex) state = "complete";
        if (index === progressIndex) state = failed ? "danger" : "current";
        if (order?.status === "delivered" && index <= progressIndex) state = "complete";

        return (
          <li className="cbx-student-timeline__step" data-state={state} key={step.id}>
            <span className="cbx-student-timeline__dot" />
            <span className="cbx-student-timeline__label">{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function OrderTrackerCard({
  order,
  issue,
  actionPending,
  onCancelScheduledOrder,
  onReportIssue,
}) {
  if (!order) {
    return (
      <Card variant="default">
        <EmptyState
          icon={ReceiptText}
          title="No active order"
          copy="When you place a meal order, live progress and support actions will appear here."
        />
      </Card>
    );
  }

  const dropoffTitle = formatDropoffTitle(order);
  const dropoffMeta = formatDropoffMeta(order, { includeCode: false });
  const tone = orderStatusTone(order.status);
  const reportDisabled = actionPending || Boolean(issue && isActiveOrderIssue(issue));

  return (
    <Card variant="elevated" className={cx("cbx-student-order-card", `cbx-student-order-card--${tone}`)}>
      <div className="cbx-student-order-card__header">
        <div className="cbx-student-order-card__identity">
          <MediaThumb
            src={imageUrlForItem(order?.order_items?.[0])}
            label={order?.order_items?.[0]?.item_name || displayOrderCode(order)}
            seedValue={order?.id || order?.order_code}
            badge={(order?.order_items ?? []).reduce((sum, item) => sum + Number(item?.quantity ?? 0), 0) || null}
          />
          <div className="cbx-stack-xs">
            <Badge variant={statusBadgeVariant(order.status)} state={tone}>
              {studentOrderStatusHint(order)}
            </Badge>
            <div>
              <h3 className="cbx-h3">{displayOrderCode(order)}</h3>
              <p className="cbx-small">{vendorDisplayName(order?.vendor_profile)}</p>
            </div>
          </div>
        </div>
        <Badge variant="mc">Total {formatGhs(order.total_amount_mc)}</Badge>
      </div>

      {order?.needs_admin_attention ? (
        <p className="cbx-student-alert cbx-student-alert--warning">
          {order.admin_attention_note || "Our team is reviewing this order."}
        </p>
      ) : null}

      {issue ? (
        <p className="cbx-student-alert cbx-student-alert--warning">
          {formatIssueType(issue.issue_type)} issue {formatIssueStatus(issue.status).toLowerCase()}.
          {issue.resolution_note ? ` ${issue.resolution_note}` : ""}
        </p>
      ) : null}

      <OrderTimeline order={order} />

      <div className="cbx-student-order-summary">
        <div className="cbx-student-detail">
          <span className="cbx-eyebrow">Status</span>
          <strong>{studentOrderStatusHint(order)}</strong>
        </div>
        {order?.scheduled_for ? (
          <div className="cbx-student-detail">
            <span className="cbx-eyebrow">Scheduled</span>
            <strong>{formatDateTime(order.scheduled_for)}</strong>
          </div>
        ) : null}
        {dropoffTitle ? (
          <div className="cbx-student-detail">
            <span className="cbx-eyebrow">Drop-off</span>
            <strong>{dropoffTitle}</strong>
            {dropoffMeta ? <span className="cbx-small">{dropoffMeta}</span> : null}
          </div>
        ) : null}
      </div>

      {hasActiveDeliveryPin(order) ? (
        <div className="cbx-student-pin">
          <span className="cbx-eyebrow">Delivery PIN</span>
          <strong>{order.delivery_pin_plaintext}</strong>
          <p className="cbx-small">Show this code to your rider on arrival.</p>
        </div>
      ) : null}

      {(order?.order_items ?? []).length > 0 ? (
        <div className="cbx-student-order-items">
          {(order.order_items ?? []).map((item, index) => (
            <div className="cbx-student-order-item" key={item.id ?? `${item.item_name}-${index}`}>
              <div className="cbx-student-order-item__copy">
                <strong>{item.item_name}</strong>
                <span className="cbx-small">x {item.quantity}</span>
              </div>
              <strong>{formatGhs(item.line_total_mc)}</strong>
            </div>
          ))}
        </div>
      ) : null}

      <div className="cbx-student-order-actions">
        {canReportIssue(order) ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onReportIssue(order)}
            disabled={reportDisabled}
          >
            <ShieldQuestion size={14} strokeWidth={1.9} />
            {issue && isActiveOrderIssue(issue) ? "Issue Open" : "Report Issue"}
          </Button>
        ) : null}
        {canStudentCancelOrder(order) ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onCancelScheduledOrder(order.id)}
            disabled={actionPending}
          >
            Cancel Order
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

function OrderListItem({
  order,
  issue,
  actionPending,
  onTrack,
  onReportIssue,
  onCancel,
  onOrderAgain,
  reorderPending = false,
  history = false,
}) {
  const tone = orderStatusTone(order?.status);

  return (
    <div className="cbx-student-list-item">
      <div className="cbx-student-list-item__main">
        <MediaThumb
          src={imageUrlForItem(order?.order_items?.[0])}
          label={order?.order_items?.[0]?.item_name || displayOrderCode(order)}
          seedValue={order?.id || order?.order_code}
          size="sm"
          badge={(order?.order_items ?? []).reduce((sum, item) => sum + Number(item?.quantity ?? 0), 0) || null}
        />
        <div className="cbx-stack-xs">
          <div className="cbx-student-list-item__topline">
            <Badge variant={statusBadgeVariant(order.status)} state={tone}>
              {studentOrderStatusHint(order)}
            </Badge>
            <strong>{displayOrderCode(order)}</strong>
          </div>
          <p className="cbx-small">
            {history
              ? formatDateTime(order.delivered_at ?? order.updated_at ?? order.placed_at ?? order.created_at)
              : order.scheduled_for
                ? formatDateTime(order.scheduled_for)
                : "Live order"}
          </p>
          {issue ? (
            <p className="cbx-small">
              {formatIssueType(issue.issue_type)} issue {formatIssueStatus(issue.status).toLowerCase()}.
            </p>
          ) : null}
        </div>
      </div>
      <div className="cbx-student-list-item__side">
        <strong>{formatGhs(order.total_amount_mc)}</strong>
        <div className="cbx-student-list-item__actions">
          {history ? (
            canQuickReorder(order) ? (
              <Button
                variant="secondary"
                size="sm"
                state={reorderPending ? "loading" : "default"}
                onClick={() => onOrderAgain(order)}
                disabled={actionPending || reorderPending}
              >
                <ShoppingBag size={14} strokeWidth={1.9} />
                Order Again
              </Button>
            ) : null
          ) : (
            <Button variant="secondary" size="sm" onClick={() => onTrack(order.id)}>
              <Truck size={14} strokeWidth={1.9} />
              Track
            </Button>
          )}
          {canReportIssue(order) ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onReportIssue(order)}
              disabled={actionPending || Boolean(issue && isActiveOrderIssue(issue))}
            >
              <ShieldQuestion size={14} strokeWidth={1.9} />
              {issue && isActiveOrderIssue(issue) ? "Issue Open" : "Report"}
            </Button>
          ) : null}
          {!history && canStudentCancelOrder(order) ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onCancel(order.id)}
              disabled={actionPending}
            >
              Cancel
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function TopupHistoryCard({ topupRequests }) {
  return (
    <Card variant="soft">
      <PanelHeading
        eyebrow="Wallet Activity"
        title="Top-up history"
        description="Recent Meal Credit funding requests and approvals."
      />
      {topupRequests.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          compact
          title="No top-ups yet"
          copy="When you fund your Meal Credits, approvals and expiries will appear here."
        />
      ) : (
        <div className="cbx-student-list">
          {topupRequests.slice(0, 6).map((request) => (
            <div className="cbx-student-list-item" key={request.id}>
              <div className="cbx-stack-xs">
                <strong>{topupStatusLabel(request)}</strong>
                <p className="cbx-small">{formatDateTime(request.created_at)}</p>
              </div>
              <strong>{formatGhs(request.credits_issued_mc)}</strong>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function ModalFrame({ title, subtitle = "", children, actions }) {
  return (
    <Card variant="elevated" className="cbx-student-modal">
      <div className="cbx-stack-sm">
        <div className="cbx-stack-xs">
          <h3 className="cbx-h3">{title}</h3>
          {subtitle ? <p className="cbx-body">{subtitle}</p> : null}
        </div>
        {children}
        <div className="cbx-student-modal__actions">{actions}</div>
      </div>
    </Card>
  );
}

export default function StudentDashboard({
  profileName,
  studentName,
  wallet,
  orders = [],
  issues = [],
  topupRequests = [],
  topupAmountGhs = "",
  vendors = [],
  dropoffLocations = [],
  menuItems = [],
  cart = {},
  vendorProfileId = "",
  deliveryFeeMc = 0,
  availableBalanceMc,
  firstEntryActive = false,
  emailVerified = true,
  insufficientBalance,
  scheduledLeadTimeMinutes = 45,
  scheduleMode = "now",
  scheduledFor = "",
  selectedDropoffLocationId = "",
  dropoffRoomNote = "",
  onScheduleModeChange = noop,
  onScheduledForChange = noop,
  onDropoffLocationChange = noop,
  onDropoffRoomNoteChange = noop,
  onVendorChange = noop,
  onQuantityChange = noop,
  onPlaceOrder = noop,
  onReorder = noopAsync,
  onCancelScheduledOrder = noop,
  onReportIssue = noopAsync,
  onTopupAmountChange = noop,
  onRequestTopup = noop,
  actionPending = false,
  orderConfirmation = null,
  onDismissOrderConfirmation = noop,
  unreadNotificationCount = 0,
  notificationsOpen = false,
  onToggleNotifications = noop,
  onRefresh = noop,
  refreshPending = false,
  profileUsername = "",
  profileAvatarUrl = "",
  onOpenProfile = noop,
  onOpenSupport = noop,
  onOpenTerms = noop,
  onSignOut = noop,
  mcBalance,
}) {
  const resolvedProfileName = profileName || studentName || "Student";
  const normalizedWallet = useMemo(() => ({
    available_balance_mc: Number(wallet?.available_balance_mc ?? availableBalanceMc ?? mcBalance ?? 0),
    reserved_balance_mc: Number(wallet?.reserved_balance_mc ?? 0),
  }), [availableBalanceMc, mcBalance, wallet]);

  const resolvedOrders = Array.isArray(orders) ? orders : [];
  const resolvedIssues = Array.isArray(issues) ? issues : [];
  const resolvedTopupRequests = Array.isArray(topupRequests) ? topupRequests : [];
  const resolvedVendors = Array.isArray(vendors) ? vendors : [];
  const resolvedDropoffLocations = Array.isArray(dropoffLocations) ? dropoffLocations : [];
  const resolvedMenuItems = Array.isArray(menuItems) ? menuItems : [];
  const resolvedCart = cart && typeof cart === "object" ? cart : {};

  const [activeView, setActiveView] = useState(() => (firstEntryActive ? "menu" : "home"));
  const [ordersView, setOrdersView] = useState("active");
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [trackedOrderId, setTrackedOrderId] = useState("");
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [clearedHistoryIds, setClearedHistoryIds] = useState([]);
  const [issueModalOrder, setIssueModalOrder] = useState(null);
  const [issueType, setIssueType] = useState("missing_item");
  const [issueDescription, setIssueDescription] = useState("");
  const [quantityFeedbackItemId, setQuantityFeedbackItemId] = useState("");
  const [mobileProfileMenuOpen, setMobileProfileMenuOpen] = useState(false);
  const [deliveryCelebrationOrderId, setDeliveryCelebrationOrderId] = useState("");
  const [reorderPendingOrderId, setReorderPendingOrderId] = useState("");

  const mobileProfileMenuRef = useRef(null);
  const quantityFeedbackTimeoutRef = useRef(null);
  const deferredSearchTerm = useDeferredValue(searchTerm);

  const currentOrder = resolvedOrders[0] ?? null;
  const subtotalMc = resolvedMenuItems.reduce(
    (sum, item) => sum + (Number(item.price_mc ?? 0) * Number(resolvedCart[item.id] ?? 0)),
    0,
  );
  const totalAmountMc = subtotalMc + (subtotalMc > 0 ? Number(deliveryFeeMc ?? 0) : 0);
  const minimumScheduledValue = getMinimumScheduledValue(scheduledLeadTimeMinutes);
  const reservationOrders = resolvedOrders.filter((order) => isOrderHoldingReservation(order));
  const selectedVendor = resolvedVendors.find((vendor) => vendor.id === vendorProfileId) ?? null;
  const vendorIsClosed = selectedVendor?.is_open === false;
  const availableBalance = Number(normalizedWallet.available_balance_mc ?? 0);
  const walletEmpty = availableBalance <= 0;
  const lowBalance = isLowMealBalance(availableBalance, deliveryFeeMc);
  const weeklyMealSpendMc = useMemo(() => deliveredMealSpendThisWeek(resolvedOrders), [resolvedOrders]);
  const deliveredOrders = useMemo(
    () => resolvedOrders.filter((order) => order?.status === "delivered"),
    [resolvedOrders],
  );
  const vendorOrderCounts = useMemo(() => buildVendorOrderCounts(resolvedOrders), [resolvedOrders]);
  const prioritizedVendors = useMemo(() => {
    const indexedVendors = resolvedVendors.map((vendor, index) => ({ vendor, index }));

    indexedVendors.sort((left, right) => {
      const leftCount = vendorOrderCounts.get(left.vendor.id) ?? 0;
      const rightCount = vendorOrderCounts.get(right.vendor.id) ?? 0;

      if (rightCount !== leftCount) return rightCount - leftCount;
      if ((left.vendor.is_open === false) !== (right.vendor.is_open === false)) {
        return left.vendor.is_open === false ? 1 : -1;
      }

      return left.index - right.index;
    });

    return indexedVendors.map(({ vendor }) => vendor);
  }, [resolvedVendors, vendorOrderCounts]);
  const vendorPreview = prioritizedVendors.slice(0, 4);
  const recentItemCounts = useMemo(() => buildMenuItemOrderCounts(deliveredOrders), [deliveredOrders]);
  const resolvedInsufficientBalance = insufficientBalance ?? (subtotalMc > 0 && totalAmountMc > availableBalance);
  const canSubmitOrder = !vendorIsClosed
    && emailVerified
    && !actionPending
    && Boolean(vendorProfileId)
    && subtotalMc > 0
    && !resolvedInsufficientBalance
    && Boolean(selectedDropoffLocationId);

  const filteredMenuItems = useMemo(() => {
    const filtered = resolvedMenuItems.filter((item) => filterMatches(item, deferredSearchTerm, categoryFilter));
    const originalIndex = new Map(resolvedMenuItems.map((item, index) => [item.id, index]));

    filtered.sort((left, right) => {
      const leftCount = recentItemCounts.get(left.id) ?? recentItemCounts.get(normalizeMenuReference(left.name)) ?? 0;
      const rightCount = recentItemCounts.get(right.id) ?? recentItemCounts.get(normalizeMenuReference(right.name)) ?? 0;

      if (rightCount !== leftCount) return rightCount - leftCount;
      return (originalIndex.get(left.id) ?? 0) - (originalIndex.get(right.id) ?? 0);
    });

    return filtered;
  }, [resolvedMenuItems, recentItemCounts, deferredSearchTerm, categoryFilter]);

  const familiarVendor = useMemo(
    () => prioritizedVendors.find((vendor) => (vendorOrderCounts.get(vendor.id) ?? 0) > 0 && vendor.is_open !== false) ?? null,
    [prioritizedVendors, vendorOrderCounts],
  );
  const activeOrders = useMemo(
    () => resolvedOrders.filter((order) => isActiveStudentOrder(order)),
    [resolvedOrders],
  );
  const trackedOrder = activeOrders.find((order) => order.id === trackedOrderId) ?? activeOrders[0] ?? currentOrder;
  const visibleHistoryOrders = useMemo(
    () => resolvedOrders.filter((order) => !isActiveStudentOrder(order) && !clearedHistoryIds.includes(order.id)),
    [resolvedOrders, clearedHistoryIds],
  );
  const historyGroups = useMemo(
    () => Object.entries(groupHistoryOrders(visibleHistoryOrders)),
    [visibleHistoryOrders],
  );
  const confirmationOrder = useMemo(
    () => (orderConfirmation?.orderId
      ? resolvedOrders.find((order) => order.id === orderConfirmation.orderId) ?? null
      : null),
    [orderConfirmation, resolvedOrders],
  );
  const recentVendorItems = useMemo(() => {
    if (!selectedVendor) return [];

    const menuItemsById = new Map(resolvedMenuItems.map((item) => [item.id, item]));
    const menuItemsByName = new Map(resolvedMenuItems.map((item) => [normalizeMenuReference(item.name), item]));
    const seenIds = new Set();
    const matches = [];

    for (const order of deliveredOrders) {
      if (order.vendor_profile_id !== selectedVendor.id) continue;

      for (const orderedItem of order.order_items ?? []) {
        const matchedItem = menuItemsById.get(orderedItem.menu_item_id)
          ?? menuItemsByName.get(normalizeMenuReference(orderedItem.item_name));

        if (!matchedItem || seenIds.has(matchedItem.id)) continue;

        seenIds.add(matchedItem.id);
        matches.push(matchedItem);
      }

      if (matches.length >= 3) break;
    }

    return matches.slice(0, 3);
  }, [deliveredOrders, resolvedMenuItems, selectedVendor]);
  const deliveryCelebrationOrder = useMemo(
    () => (deliveryCelebrationOrderId
      ? resolvedOrders.find((order) => order.id === deliveryCelebrationOrderId) ?? null
      : null),
    [deliveryCelebrationOrderId, resolvedOrders],
  );
  const lunchtimePromptVisible = useMemo(() => {
    const hour = new Date().getHours();
    return hour >= 11 && hour < 15 && activeOrders.length === 0;
  }, [activeOrders.length]);
  const issueByOrderId = useMemo(() => {
    const map = new Map();

    for (const issue of resolvedIssues) {
      const current = map.get(issue.order_id);
      if (!current || new Date(issue.created_at ?? 0).getTime() > new Date(current.created_at ?? 0).getTime()) {
        map.set(issue.order_id, issue);
      }
    }

    return map;
  }, [resolvedIssues]);
  const cartItemCount = selectedItemCount(resolvedCart);
  const topupAmountIsValid = Number.isInteger(Number(topupAmountGhs)) && Number(topupAmountGhs) > 0;
  const selectedDropoffLocation = resolvedDropoffLocations.find((location) => location.id === selectedDropoffLocationId) ?? null;
  const selectedDropoffPreview = formatDropoffSelectionPreview(selectedDropoffLocation, dropoffRoomNote);

  useEffect(() => {
    setClearedHistoryIds(readClearedHistory());
  }, []);

  useEffect(() => {
    if (!trackedOrderId && activeOrders[0]?.id) {
      setTrackedOrderId(activeOrders[0].id);
    }
  }, [activeOrders, trackedOrderId]);

  useEffect(() => {
    if (firstEntryActive) {
      setActiveView("menu");
    }
  }, [firstEntryActive]);

  useEffect(() => {
    const seen = readSeenDeliveryCelebrations();
    const nextCelebrationOrder = [...deliveredOrders]
      .sort((left, right) => orderCompletedAt(right) - orderCompletedAt(left))
      .find((order) => {
        const completedAt = orderCompletedAt(order);
        return Number.isFinite(completedAt)
          && completedAt > 0
          && (Date.now() - completedAt) <= (12 * 60 * 60 * 1000)
          && !seen[order.id];
      });

    if (nextCelebrationOrder && !deliveryCelebrationOrderId) {
      setDeliveryCelebrationOrderId(nextCelebrationOrder.id);
    }
  }, [deliveryCelebrationOrderId, deliveredOrders]);

  useEffect(() => {
    if (!mobileProfileMenuOpen) return undefined;

    function handlePointerDown(event) {
      if (!mobileProfileMenuRef.current?.contains(event.target)) {
        setMobileProfileMenuOpen(false);
      }
    }

    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [mobileProfileMenuOpen]);

  useEffect(() => {
    if (!notificationsOpen) return;
    setMobileProfileMenuOpen(false);
  }, [notificationsOpen]);

  useEffect(() => () => {
    if (quantityFeedbackTimeoutRef.current) {
      window.clearTimeout(quantityFeedbackTimeoutRef.current);
    }
  }, []);

  function openIssueModal(order) {
    setIssueModalOrder(order);
    setIssueType("missing_item");
    setIssueDescription("");
  }

  function handleQuantityAdjust(itemId, nextQuantity) {
    onQuantityChange(itemId, Math.max(0, nextQuantity));
    setQuantityFeedbackItemId(itemId);

    if (quantityFeedbackTimeoutRef.current) {
      window.clearTimeout(quantityFeedbackTimeoutRef.current);
    }

    quantityFeedbackTimeoutRef.current = window.setTimeout(() => {
      setQuantityFeedbackItemId("");
    }, 260);
  }

  function dismissDeliveryCelebration() {
    if (!deliveryCelebrationOrderId) return;
    markDeliveryCelebrationSeen(deliveryCelebrationOrderId);
    setDeliveryCelebrationOrderId("");
  }

  async function handleOrderAgain(order) {
    if (!order?.id || reorderPendingOrderId === order.id) return;

    setReorderPendingOrderId(order.id);
    const reordered = await onReorder(order);
    setReorderPendingOrderId("");

    if (!reordered) return;
    if (deliveryCelebrationOrderId === order?.id) {
      dismissDeliveryCelebration();
    }

    setActiveView("menu");
    setOrdersView("history");
  }

  function closeProfileMenu() {
    setMobileProfileMenuOpen(false);
  }

  return (
    <AppShell variant="surface" contentWidth="wide" className="cbx-student-page">
      <div className="cbx-student-page__stack">
        <header className="cbx-student-header">
          <div className="cbx-student-header__brand">
            <span className="cbx-eyebrow">ChopBox Student</span>
            <div className="cbx-stack-xs">
              <h1 className="cbx-h3">{greetingForTime()}, {firstName(resolvedProfileName)}</h1>
              <p className="cbx-body">
                Protected Meal Credits for campus food access, without losing your spending clarity.
              </p>
            </div>
            <div className="cbx-student-header__badges">
              <Badge variant="mc">MC {formatAmount(normalizedWallet.available_balance_mc)}</Badge>
              <Badge variant="trust" state={emailVerified ? "neutral" : "warning"}>
                {emailVerified ? "Campus Ready" : "Verify Email"}
              </Badge>
              {refreshPending ? <Badge variant="trust">Syncing</Badge> : null}
            </div>
          </div>

          <div className="cbx-student-header__actions" aria-label="Student utilities">
            <button
              type="button"
              className={cx("cbx-student-icon-button", notificationsOpen && "is-active")}
              aria-label="Notifications"
              onClick={() => {
                closeProfileMenu();
                onToggleNotifications();
              }}
            >
              <Bell size={18} strokeWidth={1.9} />
              {unreadNotificationCount > 0 ? (
                <span className="cbx-student-icon-button__count">{unreadNotificationCount}</span>
              ) : null}
            </button>
            <button
              type="button"
              className="cbx-student-icon-button"
              aria-label="Refresh data"
              onClick={() => {
                closeProfileMenu();
                onRefresh();
              }}
              disabled={refreshPending}
            >
              <RefreshCw size={18} strokeWidth={1.9} className={refreshPending ? "cbx-student-spin" : undefined} />
            </button>
            <div className="cbx-student-profile" ref={mobileProfileMenuRef}>
              <button
                type="button"
                className={cx("cbx-student-profile__trigger", mobileProfileMenuOpen && "is-open")}
                onClick={() => setMobileProfileMenuOpen((current) => !current)}
                aria-label="Account menu"
              >
                <ProfileAvatar
                  src={profileAvatarUrl}
                  name={profileUsername || resolvedProfileName}
                  size="sm"
                />
                <span className="cbx-student-profile__name">{firstName(profileUsername || resolvedProfileName)}</span>
                <ChevronDown size={16} strokeWidth={2} />
              </button>
              {mobileProfileMenuOpen ? (
                <Card variant="default" className="cbx-student-profile__menu">
                  <button type="button" className="cbx-student-profile__item" onClick={() => { closeProfileMenu(); onOpenProfile(); }}>
                    <Settings size={16} strokeWidth={1.9} />
                    <span>Settings</span>
                  </button>
                  <button type="button" className="cbx-student-profile__item" onClick={() => { closeProfileMenu(); onOpenSupport(); }}>
                    <LifeBuoy size={16} strokeWidth={1.9} />
                    <span>Support</span>
                  </button>
                  <button type="button" className="cbx-student-profile__item" onClick={() => { closeProfileMenu(); onOpenTerms(); }}>
                    <ReceiptText size={16} strokeWidth={1.9} />
                    <span>Terms</span>
                  </button>
                  <button type="button" className="cbx-student-profile__item is-danger" onClick={() => { closeProfileMenu(); onSignOut(); }}>
                    <LogOut size={16} strokeWidth={1.9} />
                    <span>Sign out</span>
                  </button>
                </Card>
              ) : null}
            </div>
          </div>
        </header>

        <nav className="cbx-student-view-tabs" aria-label="Student navigation">
          {[
            { id: "home", label: "Home", icon: WalletMinimal },
            { id: "menu", label: "Menu", icon: ShoppingBag, badge: cartItemCount > 0 ? cartItemCount : null },
            { id: "orders", label: "Orders", icon: ReceiptText, badge: activeOrders.length > 0 ? activeOrders.length : null },
          ].map((view) => {
            const Icon = view.icon;
            return (
              <button
                key={view.id}
                type="button"
                className={cx("cbx-student-view-tab", activeView === view.id && "is-active")}
                onClick={() => {
                  closeProfileMenu();
                  setActiveView(view.id);
                }}
              >
                <Icon size={16} strokeWidth={1.9} />
                <span>{view.label}</span>
                {view.badge ? <span className="cbx-student-view-tab__badge">{view.badge}</span> : null}
              </button>
            );
          })}
        </nav>

        <SectionContainer
          as="section"
          state="tight"
          className="cbx-student-view"
          hidden={activeView !== "home"}
          aria-hidden={activeView !== "home"}
        >
          <div className="cbx-student-home-grid">
            <Card variant="elevated" className="cbx-student-balance-card cbx-surface-dark rounded-[3rem] bg-chop-moss text-white">
              <div className="cbx-student-balance-card__top">
                <div className="cbx-stack-sm">
                  <span className="cbx-eyebrow text-chop-sage">Locked Meal Credit</span>
                  <div className="cbx-stack-xs">
                    <h2 className="cbx-h2 italic">{formatGhs(normalizedWallet.available_balance_mc)}</h2>
                    <p className="cbx-body italic font-bold">
                      1.00 MC = 1.00 GHS. Premium, food-only credit tightly locked for UCC campus meals.
                    </p>
                  </div>
                </div>
                <Badge variant="mc">Meal Credits</Badge>
              </div>

              <div className="cbx-student-balance-card__badges">
                <Badge variant="trust">Food-only spend</Badge>
                <Badge variant="trust">Campus kitchens</Badge>
                <Badge variant="trust" state={lowBalance ? "warning" : "neutral"}>
                  {lowBalance ? "Low balance" : "Protected budget"}
                </Badge>
              </div>

              <div className="cbx-student-balance-stats">
                <div className="cbx-student-stat">
                  <span className="cbx-small">Reserved</span>
                  <strong>{formatGhs(normalizedWallet.reserved_balance_mc)}</strong>
                </div>
                <div className="cbx-student-stat">
                  <span className="cbx-small">This week</span>
                  <strong>{weeklyMealSpendMc > 0 ? formatGhs(weeklyMealSpendMc) : "No spend yet"}</strong>
                </div>
              </div>

              <div className="cbx-student-balance-card__actions">
                <Button variant="primary" onClick={() => setActiveView("menu")}>
                  <ShoppingBag size={16} strokeWidth={1.9} />
                  Order Food
                </Button>
                <Button
                  variant="secondary"
                  onClick={onRequestTopup}
                  disabled={actionPending || !topupAmountIsValid}
                >
                  <CreditCard size={16} strokeWidth={1.9} />
                  {actionPending ? "Opening..." : "Top Up"}
                </Button>
              </div>

              {reservationOrders.length > 0 ? (
                <div className="cbx-student-reservation-list">
                  {reservationOrders.slice(0, 3).map((order) => (
                    <div className="cbx-student-reservation-list__item" key={order.id}>
                      <div className="cbx-stack-xs">
                        <strong>{displayOrderCode(order)}</strong>
                        <span className="cbx-small">{studentOrderStatusHint(order)}</span>
                      </div>
                      <strong>{formatGhs(order.total_amount_mc)}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="cbx-student-balance-card__empty">
                  <p className="cbx-small">
                    {walletEmpty
                      ? "Your wallet is empty. Top up to place your first meal order."
                      : "No Meal Credits are reserved right now."}
                  </p>
                </div>
              )}
            </Card>

            <div className="cbx-student-home-stack">
              {walletEmpty || lowBalance ? (
                <Card variant="default">
                  <PanelHeading
                    eyebrow={walletEmpty ? "Empty Balance" : "Running Low"}
                    title={walletEmpty ? "Add funds to start ordering" : "Top up before your next meal"}
                    description={walletEmpty
                      ? "Meal Credits stay locked for campus food, so adding funds keeps your next meal within reach."
                      : "A quick top-up keeps checkout fast when you are ready to order."}
                    action={(
                      <Button variant="secondary" size="sm" onClick={onRequestTopup} disabled={actionPending}>
                        <CreditCard size={14} strokeWidth={1.9} />
                        Top Up
                      </Button>
                    )}
                  />
                </Card>
              ) : null}

              {!walletEmpty && familiarVendor ? (
                <Card variant="default">
                  <PanelHeading
                    eyebrow="Open Now"
                    title={vendorDisplayName(familiarVendor)}
                    description="Your familiar kitchen is available right now. Jump straight back into the menu."
                    action={(
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          onVendorChange(familiarVendor.id);
                          setActiveView("menu");
                        }}
                      >
                        <Store size={14} strokeWidth={1.9} />
                        See Menu
                      </Button>
                    )}
                  />
                </Card>
              ) : lunchtimePromptVisible ? (
                <Card variant="default">
                  <PanelHeading
                    eyebrow="Lunch Window"
                    title="Grab your meal before queues build"
                    description="Campus kitchens are active right now. Browse meals while delivery coverage is strong."
                    action={(
                      <Button variant="secondary" size="sm" onClick={() => setActiveView("menu")}>
                        <ShoppingBag size={14} strokeWidth={1.9} />
                        Browse Meals
                      </Button>
                    )}
                  />
                </Card>
              ) : null}

              <Card variant="default">
                <PanelHeading
                  eyebrow="Fund Wallet"
                  title="Prepare your next meal budget"
                  description="Choose a top-up amount in GHS. Credits stay locked to campus food only."
                />
                <div className="cbx-student-topup">
                  <label className="cbx-student-form-field">
                    <span>Top-up amount</span>
                    <input
                      className="cbx-student-input"
                      type="number"
                      min="0"
                      step="1"
                      value={topupAmountGhs}
                      onChange={(event) => onTopupAmountChange(event.target.value)}
                      placeholder="20"
                    />
                  </label>
                  <div className="cbx-student-suggestion-row">
                    {TOP_UP_SUGGESTIONS.map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        className="cbx-student-suggestion-chip"
                        onClick={() => onTopupAmountChange(amount)}
                      >
                        {formatGhs(amount)}
                      </button>
                    ))}
                  </div>
                  <Button
                    variant="primary"
                    state={actionPending ? "loading" : "default"}
                    onClick={onRequestTopup}
                    disabled={!topupAmountIsValid}
                  >
                    <CreditCard size={16} strokeWidth={1.9} />
                    Request Top-Up
                  </Button>
                </div>
              </Card>
            </div>

            <Card variant="default">
              <PanelHeading
                eyebrow="Campus Kitchens"
                title="Choose a trusted vendor"
                description="Your most-used and currently open kitchens stay closest to the top."
                action={(
                  <Button variant="ghost" size="sm" onClick={() => setActiveView("menu")}>
                    View Full Menu
                  </Button>
                )}
              />
              {vendorPreview.length === 0 ? (
                <EmptyState
                  icon={Store}
                  compact
                  title={refreshPending ? "Refreshing kitchens" : "No kitchens yet"}
                  copy="Approved campus vendors will appear here as they come online."
                />
              ) : (
                <div className="cbx-student-vendor-list">
                  {vendorPreview.map((vendor) => (
                    <button
                      type="button"
                      key={vendor.id}
                      className={cx("cbx-student-vendor-card", vendor.id === vendorProfileId && "is-selected")}
                      onClick={() => {
                        onVendorChange(vendor.id);
                        setActiveView("menu");
                      }}
                    >
                      <MediaThumb
                        src={imageUrlForVendor(vendor)}
                        label={vendorDisplayName(vendor)}
                        seedValue={vendor.id}
                        size="sm"
                      />
                      <span className="cbx-student-vendor-card__copy">
                        <strong>{vendorDisplayName(vendor)}</strong>
                        <span>{truncateCopy(vendor.campus || vendor.description || "Campus kitchen", 42)}</span>
                        <span className={cx("cbx-student-vendor-card__status", vendor.is_open === false && "is-closed")}>
                          {vendor.is_open === false ? "Temporarily closed" : "Open now"}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </Card>

            <OrderTrackerCard
              order={trackedOrder}
              issue={issueByOrderId.get(trackedOrder?.id)}
              actionPending={actionPending}
              onCancelScheduledOrder={onCancelScheduledOrder}
              onReportIssue={openIssueModal}
            />

            <TopupHistoryCard topupRequests={resolvedTopupRequests} />
          </div>
        </SectionContainer>

        <SectionContainer
          as="section"
          state="tight"
          className="cbx-student-view"
          hidden={activeView !== "menu"}
          aria-hidden={activeView !== "menu"}
        >
          <div className="cbx-student-menu-layout">
            <div className="cbx-student-menu-stack">
              {firstEntryActive ? (
                <Card variant="default">
                  <PanelHeading
                    eyebrow="Getting Started"
                    title={walletEmpty ? "Top up to start ordering" : "Browse campus meals"}
                    description={walletEmpty
                      ? "Add Meal Credits first, then build your bag with campus meals."
                      : "Pick a kitchen, choose your items, and check out with protected Meal Credits."}
                    action={walletEmpty ? (
                      <Button variant="secondary" size="sm" onClick={onRequestTopup} disabled={actionPending}>
                        <CreditCard size={14} strokeWidth={1.9} />
                        Top Up Wallet
                      </Button>
                    ) : null}
                  />
                </Card>
              ) : null}

              <Card variant="default">
                <PanelHeading
                  eyebrow="Menu Browser"
                  title="Search meals and pick a kitchen"
                  description="A cleaner browse flow for quick student ordering on mobile."
                />
                <div className="cbx-student-menu-toolbar">
                  <label className="cbx-student-search">
                    <Search size={16} strokeWidth={1.8} />
                    <input
                      type="search"
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                      placeholder="Search meals"
                    />
                  </label>

                  <div className="cbx-student-filter-row">
                    {MENU_FILTERS.map((filter) => (
                      <button
                        key={filter}
                        type="button"
                        className={cx("cbx-student-filter-chip", categoryFilter === filter && "is-active")}
                        onClick={() => setCategoryFilter(filter)}
                      >
                        {filter === "all" ? "All" : filter[0].toUpperCase() + filter.slice(1)}
                      </button>
                    ))}
                  </div>

                  <div className="cbx-student-vendor-picker">
                    <div className="cbx-student-vendor-picker__heading">
                      <span className="cbx-eyebrow">Kitchen</span>
                      <span className="cbx-small">
                        {selectedVendor ? vendorDisplayName(selectedVendor) : "Choose a kitchen"}
                      </span>
                    </div>
                    <div className="cbx-student-vendor-scroller">
                      {prioritizedVendors.map((vendor) => (
                        <button
                          key={vendor.id}
                          type="button"
                          className={cx(
                            "cbx-student-vendor-picker__item",
                            vendor.id === vendorProfileId && "is-selected",
                            vendor.is_open === false && "is-closed",
                          )}
                          onClick={() => onVendorChange(vendor.id)}
                        >
                          <strong>{vendorDisplayName(vendor)}</strong>
                          <span>{vendor.is_open === false ? "Closed" : "Open now"}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </Card>

              <Card variant="default">
                <PanelHeading
                  eyebrow="Available Meals"
                  title={`Meals${cartItemCount > 0 ? ` · ${cartItemCount} in bag` : ""}`}
                  description={selectedVendor
                    ? `${vendorDisplayName(selectedVendor)} selected for checkout.`
                    : "Select a kitchen before placing your order."}
                />

                {selectedVendor ? (
                  <div className="cbx-student-menu-spotlight">
                    <div className="cbx-stack-xs">
                      <span className="cbx-eyebrow">{vendorIsClosed ? "Kitchen paused" : "Serving now"}</span>
                      <h3 className="cbx-h3">{vendorDisplayName(selectedVendor)}</h3>
                      <p className="cbx-small">{filteredMenuItems.length} menu items available in this view.</p>
                    </div>
                    <div className="cbx-student-menu-spotlight__badges">
                      <Badge variant={vendorIsClosed ? "status" : "trust"} state={vendorIsClosed ? "warning" : "neutral"}>
                        {vendorIsClosed ? "Closed" : "Open now"}
                      </Badge>
                      <Badge variant="mc">{formatGhs(availableBalance)} ready</Badge>
                    </div>
                  </div>
                ) : null}

                {recentVendorItems.length > 0 ? (
                  <div className="cbx-student-repeat-row">
                    {recentVendorItems.map((item) => (
                      <button
                        type="button"
                        key={item.id}
                        className="cbx-student-repeat-chip"
                        onClick={() => handleQuantityAdjust(item.id, Math.max(1, Number(resolvedCart[item.id] ?? 0) + 1))}
                        disabled={actionPending || vendorIsClosed}
                      >
                        <span className="cbx-stack-xs">
                          <strong>{item.name}</strong>
                          <span>{formatGhs(item.price_mc)}</span>
                        </span>
                        <span className="cbx-student-repeat-chip__action">+ Add</span>
                      </button>
                    ))}
                  </div>
                ) : null}

                {vendorIsClosed ? (
                  <p className="cbx-student-alert cbx-student-alert--warning">
                    This kitchen is temporarily closed. You can still browse, but new orders are paused.
                  </p>
                ) : null}

                {filteredMenuItems.length === 0 ? (
                  <EmptyState
                    icon={ShoppingBag}
                    compact
                    title={refreshPending ? "Loading meals" : "Nothing matching that yet"}
                    copy="Try a different search, category, or kitchen."
                  />
                ) : (
                  <div className="cbx-student-menu-grid">
                    {filteredMenuItems.map((item) => {
                      const inCart = Number(resolvedCart[item.id] ?? 0);
                      const popular = isPopularItem(item.id, item.name, recentItemCounts);
                      const unavailable = item.is_available === false;
                      const quantityFeedback = quantityFeedbackItemId === item.id;

                      return (
                        <Card
                          key={item.id}
                          variant={inCart > 0 ? "elevated" : "soft"}
                          className={cx("cbx-student-menu-card", inCart > 0 && "is-selected")}
                        >
                          <div className="cbx-student-menu-card__header">
                            <MediaThumb
                              src={imageUrlForItem(item)}
                              label={item.name}
                              seedValue={item.id}
                              size="lg"
                              fallback={initials(item.name)}
                              badge={popular ? "Popular" : null}
                            />
                            <div className="cbx-stack-xs">
                              <div className="cbx-student-menu-card__topline">
                                <h3 className="cbx-h3">{item.name}</h3>
                                <Badge variant="mc">{formatGhs(item.price_mc)}</Badge>
                              </div>
                              <p className="cbx-body">{truncateCopy(item.description || "Campus meal", 108)}</p>
                              <div className="cbx-student-menu-card__meta">
                                {popular ? <Badge variant="trust">Popular</Badge> : null}
                                {unavailable ? <Badge variant="status" state="warning">Unavailable</Badge> : null}
                                {quantityFeedback ? <Badge variant="trust">Updated</Badge> : null}
                              </div>
                            </div>
                          </div>

                          <div className="cbx-student-menu-card__footer">
                            {inCart > 0 ? (
                              <div className="cbx-student-quantity">
                                <button
                                  type="button"
                                  className="cbx-student-quantity__button"
                                  onClick={() => handleQuantityAdjust(item.id, Math.max(0, inCart - 1))}
                                  disabled={actionPending}
                                >
                                  -
                                </button>
                                <span className="cbx-student-quantity__value">{inCart}</span>
                                <button
                                  type="button"
                                  className="cbx-student-quantity__button"
                                  onClick={() => handleQuantityAdjust(item.id, inCart + 1)}
                                  disabled={actionPending || unavailable || vendorIsClosed}
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => handleQuantityAdjust(item.id, 1)}
                                disabled={actionPending || unavailable || vendorIsClosed}
                              >
                                <ShoppingBag size={14} strokeWidth={1.9} />
                                Add
                              </Button>
                            )}
                            <span className="cbx-small">
                              {inCart > 0 ? `${inCart} selected` : "Ready to add"}
                            </span>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>

            <Card variant="elevated" className="cbx-student-checkout-card">
              <PanelHeading
                eyebrow="Checkout"
                title="Review and place your order"
                description="All food spend is charged from your protected Meal Credit balance."
              />

              <div className="cbx-student-checkout-summary">
                <div className="cbx-student-detail">
                  <span className="cbx-eyebrow">Bag total</span>
                  <strong>{formatGhs(subtotalMc)}</strong>
                </div>
                <div className="cbx-student-detail">
                  <span className="cbx-eyebrow">Delivery</span>
                  <strong>{subtotalMc > 0 ? formatGhs(deliveryFeeMc) : formatGhs(0)}</strong>
                </div>
                <div className="cbx-student-detail">
                  <span className="cbx-eyebrow">To pay</span>
                  <strong>{formatGhs(totalAmountMc)}</strong>
                </div>
              </div>

              <div className="cbx-student-form-grid">
                <label className="cbx-student-form-field">
                  <span>Drop-off location</span>
                  <select
                    className="cbx-student-select"
                    value={selectedDropoffLocationId}
                    onChange={(event) => onDropoffLocationChange(event.target.value)}
                    disabled={actionPending}
                  >
                    <option value="">Choose a location</option>
                    {resolvedDropoffLocations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.name}
                      </option>
                    ))}
                  </select>
                  {selectedDropoffPreview ? <span className="cbx-small">{selectedDropoffPreview}</span> : null}
                </label>

                <label className="cbx-student-form-field">
                  <span>Room note</span>
                  <input
                    className="cbx-student-input"
                    type="text"
                    value={dropoffRoomNote}
                    onChange={(event) => onDropoffRoomNoteChange(event.target.value)}
                    placeholder="Block, hall, room or landmark"
                    disabled={actionPending}
                  />
                </label>
              </div>

              <div className="cbx-student-schedule">
                <div className="cbx-student-schedule__header">
                  <span className="cbx-eyebrow">Timing</span>
                  <span className="cbx-small">{scheduleMode === "later" ? "Scheduled" : "ASAP"}</span>
                </div>
                <div className="cbx-student-toggle-row">
                  <button
                    type="button"
                    className={cx("cbx-student-toggle", scheduleMode === "now" && "is-active")}
                    onClick={() => onScheduleModeChange("now")}
                    disabled={actionPending}
                  >
                    Order now
                  </button>
                  <button
                    type="button"
                    className={cx("cbx-student-toggle", scheduleMode === "later" && "is-active")}
                    onClick={() => onScheduleModeChange("later")}
                    disabled={actionPending}
                  >
                    Schedule later
                  </button>
                </div>
              </div>

              {scheduleMode === "later" ? (
                <label className="cbx-student-form-field">
                  <span>Pick a time</span>
                  <input
                    className="cbx-student-input"
                    type="datetime-local"
                    value={toDatetimeLocalValue(scheduledFor)}
                    onChange={(event) => onScheduledForChange(event.target.value)}
                    min={minimumScheduledValue}
                    disabled={actionPending}
                  />
                </label>
              ) : null}

              {!emailVerified ? (
                <p className="cbx-student-alert cbx-student-alert--warning">
                  Verify your email before placing an order.
                </p>
              ) : null}

              {resolvedInsufficientBalance ? (
                <p className="cbx-student-alert cbx-student-alert--warning">
                  You need {formatGhs(totalAmountMc)}. Available balance is {formatGhs(availableBalance)}.
                </p>
              ) : null}

              {!selectedDropoffLocationId ? (
                <p className="cbx-student-alert">
                  Choose a drop-off point before checkout.
                </p>
              ) : null}

              <Button
                variant="primary"
                state={actionPending ? "loading" : "default"}
                onClick={onPlaceOrder}
                disabled={!canSubmitOrder}
              >
                <ShoppingBag size={16} strokeWidth={1.9} />
                {!emailVerified
                  ? "Verify Email To Order"
                  : vendorIsClosed
                    ? "Kitchen Closed"
                    : resolvedInsufficientBalance
                      ? "Top Up To Order"
                      : `Place Order · ${formatGhs(totalAmountMc)}`}
              </Button>

              <p className="cbx-small">
                Credits are reserved once you place the order and released if the order is cancelled.
              </p>
            </Card>
          </div>
        </SectionContainer>

        <SectionContainer
          as="section"
          state="tight"
          className="cbx-student-view"
          hidden={activeView !== "orders"}
          aria-hidden={activeView !== "orders"}
        >
          <div className="cbx-student-orders-layout">
            <Card variant="default">
              <PanelHeading
                eyebrow="Order Centre"
                title="Track active and past orders"
                description="Order history, issue reporting, and quick reorder all stay in one place."
                action={(
                  <div className="cbx-student-filter-row">
                    <button
                      type="button"
                      className={cx("cbx-student-filter-chip", ordersView === "active" && "is-active")}
                      onClick={() => setOrdersView("active")}
                    >
                      Active
                    </button>
                    <button
                      type="button"
                      className={cx("cbx-student-filter-chip", ordersView === "history" && "is-active")}
                      onClick={() => setOrdersView("history")}
                    >
                      History
                    </button>
                  </div>
                )}
              />

              <div hidden={ordersView !== "active"} aria-hidden={ordersView !== "active"}>
                {activeOrders.length === 0 ? (
                  <EmptyState
                    icon={Truck}
                    compact
                    title="No active orders"
                    copy={walletEmpty
                      ? "Top up and place your first meal order."
                      : "Your next order will appear here once it is placed."}
                  />
                ) : (
                  <div className="cbx-student-list">
                    {activeOrders.map((order) => (
                      <OrderListItem
                        key={order.id}
                        order={order}
                        issue={issueByOrderId.get(order.id)}
                        actionPending={actionPending}
                        onTrack={(orderId) => setTrackedOrderId(orderId)}
                        onReportIssue={openIssueModal}
                        onCancel={onCancelScheduledOrder}
                        onOrderAgain={handleOrderAgain}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div hidden={ordersView !== "history"} aria-hidden={ordersView !== "history"} className="cbx-stack-md">
                <div className="cbx-student-history-toolbar">
                  <span className="cbx-small">{visibleHistoryOrders.length} orders</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setHistoryModalOpen(true)}
                    disabled={visibleHistoryOrders.length === 0}
                  >
                    Clear History
                  </Button>
                </div>

                {historyGroups.length === 0 ? (
                  <EmptyState
                    icon={ReceiptText}
                    compact
                    title="No history yet"
                    copy="Completed and cancelled orders will appear here."
                  />
                ) : (
                  <div className="cbx-stack-lg">
                    {historyGroups.map(([dateLabel, dateOrders]) => (
                      <div className="cbx-stack-sm" key={dateLabel}>
                        <span className="cbx-eyebrow">{dateLabel}</span>
                        <div className="cbx-student-list">
                          {dateOrders.map((order) => (
                            <OrderListItem
                              key={order.id}
                              order={order}
                              issue={issueByOrderId.get(order.id)}
                              actionPending={actionPending}
                              onTrack={(orderId) => setTrackedOrderId(orderId)}
                              onReportIssue={openIssueModal}
                              onCancel={onCancelScheduledOrder}
                              onOrderAgain={handleOrderAgain}
                              reorderPending={reorderPendingOrderId === order.id}
                              history
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>

            <div className="cbx-student-orders-side">
              <OrderTrackerCard
                order={trackedOrder}
                issue={issueByOrderId.get(trackedOrder?.id)}
                actionPending={actionPending}
                onCancelScheduledOrder={onCancelScheduledOrder}
                onReportIssue={openIssueModal}
              />
              <TopupHistoryCard topupRequests={resolvedTopupRequests} />
            </div>
          </div>
        </SectionContainer>
      </div>

      {historyModalOpen ? (
        <div className="cbx-student-modal-overlay" onClick={() => setHistoryModalOpen(false)}>
          <div onClick={(event) => event.stopPropagation()}>
            <ModalFrame
              title="Clear order history?"
              subtitle="This hides past orders on this device only."
              actions={(
                <>
                  <Button
                    variant="primary"
                    onClick={() => {
                      const nextIds = [
                        ...new Set([
                          ...clearedHistoryIds,
                          ...resolvedOrders.filter((order) => !isActiveStudentOrder(order)).map((order) => order.id),
                        ]),
                      ];
                      setClearedHistoryIds(nextIds);
                      writeClearedHistory(nextIds);
                      setHistoryModalOpen(false);
                    }}
                  >
                    Clear History
                  </Button>
                  <Button variant="secondary" onClick={() => setHistoryModalOpen(false)}>
                    Cancel
                  </Button>
                </>
              )}
            >
              <p className="cbx-small">Active orders and wallet data are not affected.</p>
            </ModalFrame>
          </div>
        </div>
      ) : null}

      {issueModalOrder ? (
        <div className="cbx-student-modal-overlay" onClick={() => { if (!actionPending) setIssueModalOrder(null); }}>
          <div onClick={(event) => event.stopPropagation()}>
            <ModalFrame
              title="Report an issue"
              subtitle={`${displayOrderCode(issueModalOrder)} · ${formatDropoffTitle(issueModalOrder) || "Drop-off not set"}`}
              actions={(
                <>
                  <Button
                    variant="primary"
                    state={actionPending ? "loading" : "default"}
                    onClick={async () => {
                      const result = await onReportIssue(issueModalOrder.id, issueType, issueDescription);
                      if (!result) return;
                      setIssueModalOrder(null);
                      setIssueType("missing_item");
                      setIssueDescription("");
                    }}
                    disabled={actionPending}
                  >
                    Submit Issue
                  </Button>
                  <Button variant="secondary" onClick={() => setIssueModalOrder(null)} disabled={actionPending}>
                    Cancel
                  </Button>
                </>
              )}
            >
              <div className="cbx-stack-md">
                <label className="cbx-student-form-field">
                  <span>What went wrong?</span>
                  <select className="cbx-student-select" value={issueType} onChange={(event) => setIssueType(event.target.value)}>
                    {ORDER_ISSUE_TYPES.map((value) => (
                      <option key={value} value={value}>
                        {formatIssueType(value)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="cbx-student-form-field">
                  <span>Additional details</span>
                  <textarea
                    className="cbx-student-textarea"
                    rows={4}
                    maxLength={500}
                    value={issueDescription}
                    onChange={(event) => setIssueDescription(event.target.value)}
                    placeholder="Add a short note for our team."
                  />
                </label>
              </div>
            </ModalFrame>
          </div>
        </div>
      ) : null}

      {orderConfirmation ? (
        <div className="cbx-student-modal-overlay" onClick={onDismissOrderConfirmation}>
          <div onClick={(event) => event.stopPropagation()}>
            <ModalFrame
              title={orderConfirmation.scheduled ? "Scheduled order placed" : "Order sent to kitchen"}
              subtitle={orderConfirmation.scheduled
                ? `${formatGhs(orderConfirmation.amountMc ?? confirmationOrder?.total_amount_mc)} reserved for your scheduled meal.`
                : `${formatGhs(orderConfirmation.amountMc ?? confirmationOrder?.total_amount_mc)} reserved and ready for vendor acceptance.`}
              actions={(
                <>
                  <Button
                    variant="primary"
                    onClick={() => {
                      setTrackedOrderId(orderConfirmation.orderId || activeOrders[0]?.id || "");
                      setOrdersView("active");
                      setActiveView("orders");
                      onDismissOrderConfirmation();
                    }}
                  >
                    <Truck size={15} strokeWidth={1.9} />
                    Track Order
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setActiveView("menu");
                      onDismissOrderConfirmation();
                    }}
                  >
                    <ShoppingBag size={15} strokeWidth={1.9} />
                    Back To Menu
                  </Button>
                </>
              )}
            >
              {confirmationOrder ? (
                <div className="cbx-student-confirmation-summary">
                  <div className="cbx-student-detail">
                    <span className="cbx-eyebrow">Order</span>
                    <strong>{displayOrderCode(confirmationOrder)}</strong>
                  </div>
                  <div className="cbx-student-detail">
                    <span className="cbx-eyebrow">Total</span>
                    <strong>{formatGhs(confirmationOrder.total_amount_mc)}</strong>
                  </div>
                </div>
              ) : null}
            </ModalFrame>
          </div>
        </div>
      ) : null}

      {deliveryCelebrationOrder ? (
        <div className="cbx-student-modal-overlay" onClick={dismissDeliveryCelebration}>
          <div onClick={(event) => event.stopPropagation()}>
            <ModalFrame
              title="Meal delivered. Enjoy!"
              subtitle={`That meal made it to ${formatDropoffTitle(deliveryCelebrationOrder) || "your drop-off point"}.`}
              actions={(
                <>
                  <Button
                    variant="primary"
                    state={reorderPendingOrderId === deliveryCelebrationOrder.id ? "loading" : "default"}
                    onClick={() => handleOrderAgain(deliveryCelebrationOrder)}
                    disabled={actionPending || reorderPendingOrderId === deliveryCelebrationOrder.id}
                  >
                    <ShoppingBag size={16} strokeWidth={1.9} />
                    Order Again
                  </Button>
                  <Button variant="secondary" onClick={dismissDeliveryCelebration}>
                    Done
                  </Button>
                </>
              )}
            >
              <div className="cbx-student-confirmation-summary">
                <div className="cbx-student-detail">
                  <span className="cbx-eyebrow">Order</span>
                  <strong>{displayOrderCode(deliveryCelebrationOrder)}</strong>
                </div>
                <div className="cbx-student-detail">
                  <span className="cbx-eyebrow">Vendor</span>
                  <strong>{vendorDisplayName(deliveryCelebrationOrder.vendor_profile)}</strong>
                </div>
                <div className="cbx-student-detail">
                  <span className="cbx-eyebrow">Total</span>
                  <strong>{formatGhs(deliveryCelebrationOrder.total_amount_mc)}</strong>
                </div>
              </div>
            </ModalFrame>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
