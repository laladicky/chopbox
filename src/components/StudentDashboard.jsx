import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  Clock3,
  CreditCard,
  Flame,
  GraduationCap,
  LifeBuoy,
  LogOut,
  MapPin,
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
import DropoffLocationPicker from "./DropoffLocationPicker.jsx";
import {
  formatDropoffMeta,
  formatDropoffTitle,
} from "../lib/dropoff.js";
import {
  formatIssueStatus,
  formatIssueType,
  isActiveOrderIssue,
  latestOrderIssueForOrder,
  ORDER_ISSUE_TYPES,
} from "../lib/issues.js";
import OrderFoodThumb from "./OrderFoodThumb.jsx";
import ProfileAvatar from "./ProfileAvatar.jsx";

const MENU_FILTERS = ["all", "meals", "rice", "drinks", "snacks"];
const TOP_UP_SUGGESTIONS = ["20", "50", "100"];
const HISTORY_STORAGE_KEY = "chopbox-cleared-history";
const DELIVERY_CELEBRATION_STORAGE_KEY = "chopbox-seen-delivery-celebrations.v1";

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

function AmountDisplay({ value, detail }) {
  return (
    <span>
      GHS {formatAmount(value)}
      {detail ? <span className="muted"> {detail}</span> : null}
    </span>
  );
}

function selectedItemCount(cart) {
  return Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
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
  return new Date(value).toLocaleString();
}

function getMinimumScheduledValue(leadTimeMinutes) {
  const target = new Date(Date.now() + (leadTimeMinutes * 60 * 1000));
  return toDatetimeLocalValue(target.toISOString());
}

function canStudentCancelOrder(order) {
  return order?.status === "placed";
}

function hasActiveDeliveryPin(order) {
  if (order?.status !== "in_transit") {
    return false;
  }

  if (!order?.delivery_pin_plaintext || !order?.delivery_pin_expires_at) {
    return false;
  }

  return new Date(order.delivery_pin_expires_at).getTime() > Date.now();
}

function isOrderHoldingReservation(order) {
  return ["placed", "accepted", "preparing", "ready_for_pickup", "rider_assigned", "picked_up", "in_transit", "delivery_failed"].includes(order?.status);
}

function deliveredMealSpendThisWeek(orders) {
  const weekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);

  return orders.reduce((sum, order) => {
    if (order?.status !== "delivered") {
      return sum;
    }

    const completedAt = new Date(order.delivered_at ?? order.updated_at ?? order.created_at ?? 0).getTime();
    if (Number.isNaN(completedAt) || completedAt < weekAgo) {
      return sum;
    }

    return sum + Number(order.total_amount_mc ?? 0);
  }, 0);
}

function topupStatusLabel(request) {
  if (request.status === "succeeded") return "Completed";
  if (request.status === "failed" && request.metadata?.expired) return "Expired";
  if (request.status === "pending") return "Pending";
  if (request.status === "failed") return "Failed";
  return request.status;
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
  if (order.status === "ready_for_pickup") return "Finding rider";
  if (order.status === "rider_assigned") return "Rider assigned";
  if (order.status === "picked_up") return "Picked up";
  if (order.status === "in_transit") return "On the way";
  if (order.status === "delivered") return "Delivered";
  if (order.status === "cancelled") return "Cancelled";
  if (order.status === "rejected") return "Rejected";
  if (order.status === "delivery_failed") return "Needs support";
  return order.status;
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
  if (["in_transit", "picked_up", "rider_assigned", "ready_for_pickup"].includes(status)) return "accent";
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
  return orders.reduce((groups, order) => {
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
  return orders.reduce((counts, order) => {
    if (order?.status !== "delivered" || !order?.vendor_profile_id) {
      return counts;
    }

    counts.set(order.vendor_profile_id, (counts.get(order.vendor_profile_id) ?? 0) + 1);
    return counts;
  }, new Map());
}

function buildMenuItemOrderCounts(orders) {
  const counts = new Map();

  for (const order of orders) {
    if (order?.status !== "delivered") {
      continue;
    }

    for (const item of order.order_items ?? []) {
      const key = item?.menu_item_id ?? normalizeMenuReference(item?.item_name);
      if (!key) {
        continue;
      }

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
  if (!orderId || typeof window === "undefined") {
    return;
  }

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
  const haystack = `${item.name ?? ""} ${item.description ?? ""}`.toLowerCase();
  const search = searchTerm.trim().toLowerCase();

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

function StudentOrderCard({
  order,
  issue,
  canCancel,
  hasActiveDeliveryPin,
  actionPending,
  onCancelScheduledOrder,
  onReportIssue,
}) {
  const dropoffTitle = formatDropoffTitle(order);
  const dropoffMeta = formatDropoffMeta(order, { includeCode: false });

  if (!order) {
    return (
      <article className="mobile-card student-order-card student-order-card-empty">
        <div className="student-order-empty-inner">
          <div className="student-order-empty-icon">
            <ReceiptText size={22} strokeWidth={1.6} />
          </div>
          <div>
            <h3>No active order</h3>
            <p className="muted">Top up and browse campus meals to place your first order.</p>
          </div>
        </div>
      </article>
    );
  }

  const tone = orderStatusTone(order.status);
  const isMoving = ["in_transit", "picked_up", "rider_assigned", "ready_for_pickup"].includes(order.status);

  return (
    <article className={`mobile-card student-order-card student-order-card-${tone}`}>
      <div className="student-order-card-header">
        <div className="student-order-card-hero">
          <OrderFoodThumb order={order} />
          <div className="student-order-card-identity">
            <span className={`status-pill student-status-pill ${tone} ${isMoving ? "student-status-pill-moving" : ""}`}>
              {isMoving ? "🛵 " : ""}{studentOrderStatusHint(order)}
            </span>
            <div className="student-order-card-code">
              <h3>{displayOrderCode(order)}</h3>
              <p className="muted">Order reference</p>
            </div>
          </div>
        </div>
      </div>

      {order.needs_admin_attention ? (
        <p className="message info student-order-alert">
          {order.admin_attention_note || "We're looking into something with this order."}
        </p>
      ) : null}

      {issue ? (
        <p className="message info student-order-alert">
          {formatIssueType(issue.issue_type)} issue {formatIssueStatus(issue.status).toLowerCase()}.
          {issue.resolution_note ? ` ${issue.resolution_note}` : ""}
        </p>
      ) : null}

      {!order.needs_admin_attention && order.status === "ready_for_pickup" ? (
        <p className="muted student-order-hint">Your meal is ready — finding a rider to bring it to you.</p>
      ) : null}

      <div className="student-order-summary-grid">
        <div className="student-order-summary-cell">
          <span className="eyebrow-label">Total</span>
          <strong>GHS {formatAmount(order.total_amount_mc)}</strong>
        </div>
        {order.scheduled_for ? (
          <div className="student-order-summary-cell">
            <span className="eyebrow-label">Scheduled</span>
            <strong>{formatDateTime(order.scheduled_for)}</strong>
          </div>
        ) : null}
        {dropoffTitle ? (
          <div className="student-order-summary-cell student-order-summary-destination">
            <span className="eyebrow-label">Drop-off</span>
            <strong>{dropoffTitle}</strong>
            {dropoffMeta ? <span className="muted">{dropoffMeta}</span> : null}
          </div>
        ) : null}
      </div>

      {hasActiveDeliveryPin ? (
        <div className="pin-panel">
          <span className="eyebrow-label">Delivery PIN</span>
          <strong>{order.delivery_pin_plaintext}</strong>
          <p className="muted">Show this code to your rider on arrival.</p>
        </div>
      ) : null}

      {order.order_items?.length ? (
        <div className="student-order-item-list">
          {order.order_items.map((item) => (
            <div className="student-order-item-row" key={item.id}>
              <div className="student-order-item-copy">
                <strong>{item.item_name}</strong>
                <span className="muted">× {item.quantity}</span>
              </div>
              <strong className="student-order-item-amount">GHS {formatAmount(item.line_total_mc)}</strong>
            </div>
          ))}
        </div>
      ) : null}

      {!canCancel && isActiveStudentOrder(order) ? (
        <p className="muted student-order-lock-note">
          Orders can only be cancelled before the vendor accepts.
        </p>
      ) : null}

      {order ? (
        <div className="actions student-order-actions">
          {canReportIssue(order) ? (
            <button
              type="button"
              className="subtle"
              onClick={() => onReportIssue(order)}
              disabled={actionPending || Boolean(issue && isActiveOrderIssue(issue))}
            >
              <ShieldQuestion size={14} strokeWidth={1.9} />
              {issue && isActiveOrderIssue(issue) ? "Issue reported" : "Report issue"}
            </button>
          ) : null}
          {canCancel ? (
            <button
              type="button"
              className="ghost"
              onClick={() => onCancelScheduledOrder(order.id)}
              disabled={actionPending}
            >
              Cancel and release credits
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export default function StudentDashboard({
  profileName,
  wallet,
  orders,
  issues,
  topupRequests,
  topupAmountGhs,
  vendors,
  dropoffLocations,
  menuItems,
  cart,
  vendorProfileId,
  deliveryFeeMc,
  availableBalanceMc,
  firstEntryActive = false,
  emailVerified,
  insufficientBalance,
  scheduledLeadTimeMinutes,
  scheduleMode,
  scheduledFor,
  selectedDropoffLocationId,
  dropoffRoomNote,
  onScheduleModeChange,
  onScheduledForChange,
  onDropoffLocationChange,
  onDropoffRoomNoteChange,
  onVendorChange,
  onQuantityChange,
  onPlaceOrder,
  onReorder,
  onCancelScheduledOrder,
  onReportIssue,
  onTopupAmountChange,
  onRequestTopup,
  actionPending,
  orderConfirmation,
  onDismissOrderConfirmation,
  unreadNotificationCount,
  notificationsOpen,
  onToggleNotifications,
  onRefresh,
  refreshPending,
  profileUsername,
  profileAvatarUrl,
  onOpenProfile,
  onOpenSupport,
  onOpenTerms,
  onSignOut,
}) {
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
  const currentOrder = orders[0] ?? null;
  const subtotalMc = menuItems.reduce((sum, item) => sum + (item.price_mc * (cart[item.id] ?? 0)), 0);
  const totalAmountMc = subtotalMc + (subtotalMc > 0 ? deliveryFeeMc : 0);
  const minimumScheduledValue = getMinimumScheduledValue(scheduledLeadTimeMinutes);
  const currentOrderCanCancel = canStudentCancelOrder(currentOrder);
  const currentOrderHasActiveDeliveryPin = hasActiveDeliveryPin(currentOrder);
  const reservationOrders = orders.filter((order) => isOrderHoldingReservation(order));
  const selectedVendor = vendors.find((vendor) => vendor.id === vendorProfileId) ?? null;
  const vendorIsClosed = selectedVendor?.is_open === false;
  const availableBalance = Number(wallet?.available_balance_mc ?? 0);
  const walletEmpty = availableBalance <= 0;
  const lowBalance = isLowMealBalance(availableBalance, deliveryFeeMc);
  const weeklyMealSpendMc = useMemo(
    () => deliveredMealSpendThisWeek(orders),
    [orders],
  );
  const deliveredOrders = useMemo(
    () => orders.filter((order) => order?.status === "delivered"),
    [orders],
  );
  const vendorOrderCounts = useMemo(
    () => buildVendorOrderCounts(orders),
    [orders],
  );
  const prioritizedVendors = useMemo(() => {
    const indexedVendors = vendors.map((vendor, index) => ({ vendor, index }));

    indexedVendors.sort((left, right) => {
      const leftCount = vendorOrderCounts.get(left.vendor.id) ?? 0;
      const rightCount = vendorOrderCounts.get(right.vendor.id) ?? 0;

      if (rightCount !== leftCount) {
        return rightCount - leftCount;
      }

      if ((left.vendor.is_open === false) !== (right.vendor.is_open === false)) {
        return left.vendor.is_open === false ? 1 : -1;
      }

      return left.index - right.index;
    });

    return indexedVendors.map(({ vendor }) => vendor);
  }, [vendorOrderCounts, vendors]);
  const vendorPreview = prioritizedVendors.slice(0, 4);
  const recentItemCounts = useMemo(
    () => buildMenuItemOrderCounts(deliveredOrders),
    [deliveredOrders],
  );
  const canSubmitOrder = !vendorIsClosed
    && emailVerified
    && !actionPending
    && Boolean(vendorProfileId)
    && subtotalMc > 0
    && !insufficientBalance
    && Boolean(selectedDropoffLocationId);

  const filteredMenuItems = useMemo(() => {
    const filtered = menuItems.filter((item) => filterMatches(item, searchTerm, categoryFilter));
    const originalIndex = new Map(menuItems.map((item, index) => [item.id, index]));

    filtered.sort((left, right) => {
      const leftCount = recentItemCounts.get(left.id) ?? recentItemCounts.get(normalizeMenuReference(left.name)) ?? 0;
      const rightCount = recentItemCounts.get(right.id) ?? recentItemCounts.get(normalizeMenuReference(right.name)) ?? 0;

      if (rightCount !== leftCount) {
        return rightCount - leftCount;
      }

      return (originalIndex.get(left.id) ?? 0) - (originalIndex.get(right.id) ?? 0);
    });

    return filtered;
  }, [menuItems, recentItemCounts, searchTerm, categoryFilter]);
  const familiarVendor = useMemo(
    () => prioritizedVendors.find((vendor) => (vendorOrderCounts.get(vendor.id) ?? 0) > 0 && vendor.is_open !== false) ?? null,
    [prioritizedVendors, vendorOrderCounts],
  );
  const activeOrders = useMemo(
    () => orders.filter((order) => isActiveStudentOrder(order)),
    [orders],
  );
  const trackedOrder = activeOrders.find((order) => order.id === trackedOrderId) ?? activeOrders[0] ?? currentOrder;
  const visibleHistoryOrders = useMemo(
    () => orders.filter((order) => !isActiveStudentOrder(order) && !clearedHistoryIds.includes(order.id)),
    [orders, clearedHistoryIds],
  );
  const historyGroups = useMemo(
    () => Object.entries(groupHistoryOrders(visibleHistoryOrders)),
    [visibleHistoryOrders],
  );
  const confirmationOrder = useMemo(
    () => (orderConfirmation?.orderId
      ? orders.find((order) => order.id === orderConfirmation.orderId) ?? null
      : null),
    [orderConfirmation, orders],
  );
  const recentVendorItems = useMemo(() => {
    if (!selectedVendor) {
      return [];
    }

    const menuItemsById = new Map(menuItems.map((item) => [item.id, item]));
    const menuItemsByName = new Map(menuItems.map((item) => [normalizeMenuReference(item.name), item]));
    const seenIds = new Set();
    const matches = [];

    for (const order of deliveredOrders) {
      if (order.vendor_profile_id !== selectedVendor.id) {
        continue;
      }

      for (const orderedItem of order.order_items ?? []) {
        const matchedItem = menuItemsById.get(orderedItem.menu_item_id)
          ?? menuItemsByName.get(normalizeMenuReference(orderedItem.item_name));

        if (!matchedItem || seenIds.has(matchedItem.id)) {
          continue;
        }

        seenIds.add(matchedItem.id);
        matches.push(matchedItem);
      }

      if (matches.length >= 3) {
        break;
      }
    }

    return matches.slice(0, 3);
  }, [deliveredOrders, menuItems, selectedVendor]);
  const deliveryCelebrationOrder = useMemo(
    () => (deliveryCelebrationOrderId
      ? orders.find((order) => order.id === deliveryCelebrationOrderId) ?? null
      : null),
    [deliveryCelebrationOrderId, orders],
  );
  const lunchtimePromptVisible = useMemo(() => {
    const hour = new Date().getHours();
    return hour >= 11 && hour < 15 && activeOrders.length === 0;
  }, [activeOrders.length]);
  const issueByOrderId = useMemo(() => {
    const map = new Map();

    for (const issue of issues ?? []) {
      const current = map.get(issue.order_id);
      if (!current || new Date(issue.created_at ?? 0).getTime() > new Date(current.created_at ?? 0).getTime()) {
        map.set(issue.order_id, issue);
      }
    }

    return map;
  }, [issues]);
  const cartItemCount = selectedItemCount(cart);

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
  }, [deliveredOrders, deliveryCelebrationOrderId]);

  useEffect(() => {
    if (!mobileProfileMenuOpen) return undefined;

    function handlePointerDown(event) {
      if (!mobileProfileMenuRef.current?.contains(event.target)) {
        setMobileProfileMenuOpen(false);
      }
    }

    window.addEventListener("pointerdown", handlePointerDown);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
    };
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
    onQuantityChange(itemId, nextQuantity);
    setQuantityFeedbackItemId(itemId);

    if (quantityFeedbackTimeoutRef.current) {
      window.clearTimeout(quantityFeedbackTimeoutRef.current);
    }

    quantityFeedbackTimeoutRef.current = window.setTimeout(() => {
      setQuantityFeedbackItemId("");
    }, 260);
  }

  function dismissDeliveryCelebration() {
    if (!deliveryCelebrationOrderId) {
      return;
    }

    markDeliveryCelebrationSeen(deliveryCelebrationOrderId);
    setDeliveryCelebrationOrderId("");
  }

  async function handleOrderAgain(order) {
    if (!order?.id || reorderPendingOrderId === order.id) {
      return;
    }

    setReorderPendingOrderId(order.id);
    const reordered = await onReorder(order);
    setReorderPendingOrderId("");

    if (!reordered) {
      return;
    }

    if (deliveryCelebrationOrderId === order?.id) {
      dismissDeliveryCelebration();
    }

    setActiveView("menu");
    setOrdersView("history");
  }

  return (
    <section className="student-shell">
      <div className={mobileProfileMenuOpen ? "student-mobile-shell menu-open" : "student-mobile-shell"}>
        <div className="student-mobile-header">
          <div className="student-mobile-brand">
            <div className="student-mobile-brand-copy">
              <span className="student-mobile-brand-name">ChopBox</span>
              <div className="student-mobile-role-row">
                <span className="student-mobile-role-icon" aria-hidden="true">
                  <GraduationCap size={16} strokeWidth={2} />
                </span>
                <h1>Student</h1>
              </div>
            </div>
          </div>

          <div className="student-mobile-actions" aria-label="Student utilities">
            <button
              type="button"
              className={notificationsOpen ? "student-mobile-action active" : "student-mobile-action"}
              title="Notifications"
              onClick={() => {
                setMobileProfileMenuOpen(false);
                onToggleNotifications();
              }}
            >
              <Bell size={18} strokeWidth={1.9} />
              {unreadNotificationCount > 0 ? (
                <span className="notification-count">{unreadNotificationCount}</span>
              ) : null}
            </button>
            <button
              type="button"
              className="student-mobile-action"
              title="Refresh"
              onClick={() => {
                setMobileProfileMenuOpen(false);
                onRefresh();
              }}
              disabled={refreshPending}
            >
              <RefreshCw size={18} strokeWidth={1.9} />
            </button>
            <div
              className={mobileProfileMenuOpen ? "student-mobile-profile open" : "student-mobile-profile"}
              ref={mobileProfileMenuRef}
            >
              <button
                type="button"
                className={mobileProfileMenuOpen ? "student-mobile-action active student-mobile-profile-trigger" : "student-mobile-action student-mobile-profile-trigger"}
                title="Account"
                onClick={() => setMobileProfileMenuOpen((current) => !current)}
              >
                <ProfileAvatar
                  src={profileAvatarUrl}
                  name={profileUsername || profileName}
                  size="sm"
                />
                <ChevronDown size={15} strokeWidth={2} />
              </button>
              {mobileProfileMenuOpen ? (
                <div className="student-mobile-profile-menu">
                  <button
                    type="button"
                    className="student-mobile-profile-item"
                    onClick={() => {
                      setMobileProfileMenuOpen(false);
                      onOpenProfile();
                    }}
                  >
                    <Settings size={16} strokeWidth={1.9} />
                    <span className="student-mobile-profile-label">Settings</span>
                  </button>
                  <button
                    type="button"
                    className="student-mobile-profile-item"
                    onClick={() => {
                      setMobileProfileMenuOpen(false);
                      onOpenSupport();
                    }}
                  >
                    <LifeBuoy size={16} strokeWidth={1.9} />
                    <span className="student-mobile-profile-label">Help</span>
                  </button>
                  <button
                    type="button"
                    className="student-mobile-profile-item"
                    onClick={() => {
                      setMobileProfileMenuOpen(false);
                      onOpenTerms();
                    }}
                  >
                    <ReceiptText size={16} strokeWidth={1.9} />
                    <span className="student-mobile-profile-label">Terms</span>
                  </button>
                  <button
                    type="button"
                    className="student-mobile-profile-item danger"
                    onClick={() => {
                      setMobileProfileMenuOpen(false);
                      onSignOut();
                    }}
                  >
                    <LogOut size={16} strokeWidth={1.9} />
                    <span className="student-mobile-profile-label">Sign out</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <nav
          className={[
            "mobile-tabs",
            "student-mobile-tabs",
            mobileProfileMenuOpen ? "menu-dimmed" : "",
            firstEntryActive ? "student-first-entry-nav" : "",
          ].filter(Boolean).join(" ")}
          aria-label="Student navigation"
        >
          {[
            { id: "home", label: "Home", icon: WalletMinimal },
            { id: "menu", label: "Menu", icon: ShoppingBag },
            { id: "orders", label: "Orders", icon: ReceiptText },
          ].map((view) => {
            const Icon = view.icon;
            const showCartBadge = view.id === "menu" && cartItemCount > 0;

            return (
              <button
                key={view.id}
                type="button"
                className={[
                  activeView === view.id ? "tab-chip active" : "tab-chip",
                  firstEntryActive && view.id !== "menu" ? "student-first-entry-secondary-tab" : "",
                  firstEntryActive && view.id === "menu" ? "student-first-entry-primary-tab" : "",
                ].filter(Boolean).join(" ")}
                onClick={() => {
                  setMobileProfileMenuOpen(false);
                  setActiveView(view.id);
                }}
              >
                <Icon size={15} strokeWidth={1.9} />
                {view.label}
                {showCartBadge ? (
                  <span className="student-tab-cart-badge">{cartItemCount}</span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* ── HOME VIEW ── */}
      <div className="mobile-stack view-pane" hidden={activeView !== "home"} aria-hidden={activeView !== "home"}>
        <article className="mobile-hero student-home-hero">
          <div className="student-home-hero-top">
            <div>
              <p className="eyebrow">{greetingForTime()}, {firstName(profileName)}</p>
              <h2>Pick today's meal</h2>
              <p className="student-home-hero-caption">Meal Credits stay locked for food, so your next order stays within reach.</p>
            </div>
            <div className="student-balance-chip">
              <span className="student-balance-chip-label">MC balance</span>
              <strong className={walletEmpty ? "student-balance-chip-amount empty" : lowBalance ? "student-balance-chip-amount low" : "student-balance-chip-amount"}>
                {formatGhs(wallet?.available_balance_mc)}
              </strong>
            </div>
          </div>
          <div className="student-home-hero-pills">
            <span className="student-home-hero-pill">
              <WalletMinimal size={14} strokeWidth={1.9} />
              Food-only MC
            </span>
            <span className="student-home-hero-pill">
              <Store size={14} strokeWidth={1.9} />
              Campus kitchens
            </span>
            <span className="student-home-hero-pill">
              <Flame size={14} strokeWidth={1.9} />
              Hot meals fast
            </span>
          </div>
          <div className="hero-actions compact">
            <button type="button" onClick={() => setActiveView("menu")}>
              <ShoppingBag size={16} strokeWidth={1.9} />
              Order Food
            </button>
            <button
              type="button"
              className="secondary"
              onClick={onRequestTopup}
              disabled={actionPending || !Number.isInteger(Number(topupAmountGhs)) || Number(topupAmountGhs) <= 0}
            >
              <CreditCard size={16} strokeWidth={1.9} />
              {actionPending ? "Opening..." : "Top Up"}
            </button>
          </div>
        </article>

        {walletEmpty || lowBalance ? (
          <article className={walletEmpty ? "mobile-card student-retention-prompt wallet-empty" : "mobile-card student-retention-prompt"}>
            <div className="student-retention-copy">
              <p className="eyebrow-label">{walletEmpty ? "Empty balance" : "Running low"}</p>
              <h3>{walletEmpty ? "Add funds to start ordering" : "Your meal balance is getting low"}</h3>
              <p className="muted">
                {walletEmpty
                  ? "Top up your Meal Credits and you're ready to order."
                  : "Top up before your next meal so checkout stays quick."}
              </p>
            </div>
            <button type="button" className="secondary" onClick={onRequestTopup} disabled={actionPending}>
              <CreditCard size={16} strokeWidth={1.9} />
              {actionPending ? "Opening..." : "Top up"}
            </button>
          </article>
        ) : null}

        {!walletEmpty && familiarVendor ? (
          <article className="mobile-card student-retention-prompt student-familiar-vendor-prompt">
            <div className="student-retention-copy">
              <p className="eyebrow-label student-eyebrow-open">Open now</p>
              <h3>{vendorDisplayName(familiarVendor)}</h3>
              <p className="muted">Your usual kitchen is available. Order something familiar.</p>
            </div>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                onVendorChange(familiarVendor.id);
                setActiveView("menu");
              }}
            >
              <Store size={16} strokeWidth={1.9} />
              See menu
            </button>
          </article>
        ) : lunchtimePromptVisible ? (
          <article className="mobile-card student-retention-prompt student-lunchtime-prompt">
            <div className="student-retention-copy">
              <p className="eyebrow-label student-eyebrow-warm">Lunch window</p>
              <h3>Grab your meal before queues build</h3>
              <p className="muted">Vendors are active right now. Browse and order while you can.</p>
            </div>
            <button type="button" className="secondary" onClick={() => setActiveView("menu")}>
              <ShoppingBag size={16} strokeWidth={1.9} />
              Browse meals
            </button>
          </article>
        ) : null}

        {/* MC Balance Card */}
        <article className="mobile-card student-wallet-card">
          <div className="section-title-row">
            <h3 className="heading-with-icon">
              <WalletMinimal size={16} strokeWidth={1.9} />
              Meal Credits ready
            </h3>
          </div>
          <div className="student-wallet-row">
            <div className="student-wallet-stat">
              <span className="student-wallet-stat-label">Available</span>
              <strong className={walletEmpty ? "student-wallet-stat-value empty" : lowBalance ? "student-wallet-stat-value low" : "student-wallet-stat-value"}>{formatGhs(wallet?.available_balance_mc)}</strong>
            </div>
            <div className="student-wallet-divider" />
            <div className="student-wallet-stat">
              <span className="student-wallet-stat-label">Reserved</span>
              <strong className="student-wallet-stat-value reserved">{formatGhs(wallet?.reserved_balance_mc)}</strong>
            </div>
          </div>
          <p className="student-wallet-note">Food-only balance. No cash-out.</p>
          {weeklyMealSpendMc > 0 ? (
            <p className="student-wallet-weekly">
              <ReceiptText size={13} strokeWidth={1.8} />
              {formatGhs(weeklyMealSpendMc)} spent on meals this week
            </p>
          ) : null}
          {reservationOrders.length ? (
            <div className="compact-list">
              {reservationOrders.map((order) => (
                <div className="compact-row" key={order.id}>
                  <div>
                    <strong>{displayOrderCode(order)}</strong>
                    <p className="muted">{studentOrderStatusHint(order)}</p>
                  </div>
                  <strong>GHS {formatAmount(order.total_amount_mc)}</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state compact">
              <strong>No credits reserved</strong>
              <p>{walletEmpty ? "Top up and place a meal order to get started." : "Active order reservations will show here."}</p>
            </div>
          )}
        </article>

        {/* Top Up Card */}
        <article className="mobile-card">
          <div className="section-title-row">
            <h3 className="heading-with-icon">
              <CreditCard size={16} strokeWidth={1.9} />
              Add Meal Credits
            </h3>
            <span className="muted">via Paystack</span>
          </div>
          <div className="topup-inline">
            <label>
              <span>Amount (GHS)</span>
              <input
                type="number"
                min="1"
                step="1"
                value={topupAmountGhs}
                onChange={(event) => onTopupAmountChange(event.target.value)}
                disabled={actionPending}
              />
            </label>
            <button
              type="button"
              onClick={onRequestTopup}
              disabled={actionPending || !Number.isInteger(Number(topupAmountGhs)) || Number(topupAmountGhs) <= 0}
            >
              <CreditCard size={15} strokeWidth={1.9} />
              {actionPending ? "Opening..." : "Top Up"}
            </button>
          </div>
          <div className="topup-quick-amounts">
            {TOP_UP_SUGGESTIONS.map((value) => (
              <button
                key={value}
                type="button"
                className={topupAmountGhs === value ? "filter-chip active" : "filter-chip"}
                onClick={() => onTopupAmountChange(value)}
                disabled={actionPending}
              >
                GHS {value}
              </button>
            ))}
          </div>
          <p className="muted">Credits land after payment clears.</p>
        </article>

        {/* Vendors Card */}
        <article className="mobile-card">
          <div className="section-title-row">
            <h3 className="heading-with-icon">
              <Store size={16} strokeWidth={1.9} />
              Open kitchens
            </h3>
            <button type="button" className="secondary compact-button" onClick={() => setActiveView("menu")}>
              <ShoppingBag size={15} strokeWidth={1.9} />
              Order now
            </button>
          </div>
          {vendorPreview.length === 0 ? (
            <div className="empty-state compact">
              <strong>No kitchens yet</strong>
              <p>Campus vendors will appear here as they come online.</p>
            </div>
          ) : (
            <div className="vendor-preview-list">
              {vendorPreview.map((vendor) => (
                <button
                  key={vendor.id}
                  type="button"
                  className={[
                    "vendor-chip",
                    vendor.id === vendorProfileId ? "active" : "",
                    vendor.is_open === false ? "closed" : "",
                  ].filter(Boolean).join(" ")}
                  onClick={() => {
                    onVendorChange(vendor.id);
                    setActiveView("menu");
                  }}
                >
                  <span className={`vendor-thumb tone-${(visualSeed(vendor.id) % 4) + 1}`}>
                    {initials(vendor.full_name || vendor.id)}
                  </span>
                  <span className="vendor-card-copy">
                    <strong>{vendorDisplayName(vendor)}</strong>
                    <span>{vendor.campus || "Campus kitchen"}</span>
                    {vendor.is_open === false ? (
                      <span className="vendor-chip-status">Temporarily closed</span>
                    ) : (
                      <span className="vendor-chip-open">Open now</span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}
        </article>

        <StudentOrderCard
          order={currentOrder}
          issue={issueByOrderId.get(currentOrder?.id)}
          canCancel={currentOrderCanCancel}
          hasActiveDeliveryPin={currentOrderHasActiveDeliveryPin}
          actionPending={actionPending}
          onCancelScheduledOrder={onCancelScheduledOrder}
          onReportIssue={openIssueModal}
        />

        {/* Top-up history */}
        <article className="mobile-card">
          <div className="section-title-row topup-history-header">
            <h3 className="heading-with-icon">
              <CreditCard size={16} strokeWidth={1.9} />
              Top-up history
            </h3>
            <span className="status-pill neutral topup-history-count">
              {topupRequests.length} {topupRequests.length === 1 ? "entry" : "entries"}
            </span>
          </div>
          {topupRequests.length === 0 ? (
            <div className="empty-state compact">
              <strong>No top-ups yet</strong>
              <p>Top up to build your meal balance. Approvals will show here.</p>
            </div>
          ) : (
            <div className="compact-list">
              {topupRequests.slice(0, 6).map((request) => (
                <div className="compact-row topup-history-row" key={request.id}>
                  <div>
                    <strong>{topupStatusLabel(request)}</strong>
                    <p className="muted">{formatDateTime(request.created_at)}</p>
                  </div>
                  <strong>GHS {formatAmount(request.credits_issued_mc)}</strong>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>

      {/* ── MENU VIEW ── */}
      <div className="mobile-stack student-menu-layout view-pane" hidden={activeView !== "menu"} aria-hidden={activeView !== "menu"}>
        {firstEntryActive ? (
          <article className={walletEmpty ? "mobile-card student-first-entry-callout wallet-empty" : "mobile-card student-first-entry-callout"}>
            <div className="student-first-entry-copy">
              <p className="eyebrow-label">Getting started</p>
              <h3>{walletEmpty ? "Top up to start ordering" : "Browse campus meals"}</h3>
              <p className="muted">
                {walletEmpty
                  ? "Add Meal Credits first, then build your bag."
                  : "Pick a kitchen, choose your meal, and check out."}
              </p>
            </div>
            {walletEmpty ? (
              <button
                type="button"
                className="secondary"
                onClick={onRequestTopup}
                disabled={actionPending}
              >
                <CreditCard size={16} strokeWidth={1.9} />
                {actionPending ? "Opening..." : "Top up wallet"}
              </button>
            ) : null}
          </article>
        ) : null}

        {/* Menu toolbar */}
        <article className="mobile-card student-menu-shell">
          <div className="student-menu-toolbar">
            <div className="search-shell">
              <Search size={16} strokeWidth={1.8} className="search-icon" />
              <input
                type="search"
                placeholder="Search meals"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>

            <div className="filter-row">
              {MENU_FILTERS.map((filter) => (
                <button
                  key={filter}
                  type="button"
                  className={categoryFilter === filter ? "filter-chip active" : "filter-chip"}
                  onClick={() => setCategoryFilter(filter)}
                >
                  {filter === "all" ? "All" : filter[0].toUpperCase() + filter.slice(1)}
                </button>
              ))}
            </div>

            <div className="student-chip-group">
              <div className="student-chip-group-header">
                <span className="eyebrow-label">Kitchen</span>
                <span className="muted">
                  {selectedVendor ? vendorDisplayName(selectedVendor) : "Choose one"}
                </span>
              </div>
              <div className="vendor-chip-row">
                {prioritizedVendors.map((vendor) => (
                  <button
                    key={vendor.id}
                    type="button"
                    className={[
                      "vendor-chip",
                      vendor.id === vendorProfileId ? "active" : "",
                      vendor.is_open === false ? "closed" : "",
                    ].filter(Boolean).join(" ")}
                    onClick={() => onVendorChange(vendor.id)}
                  >
                    <span className="vendor-chip-copy">
                      <strong>{vendorDisplayName(vendor)}</strong>
                      {vendor.is_open === false ? <span className="vendor-chip-status">Closed</span> : <span className="vendor-chip-open-inline">Open</span>}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </article>

        {/* Menu items */}
        <article className="mobile-card student-menu-list-card">
          <div className="section-title-row">
            <h3 className="heading-with-icon">
              <ShoppingBag size={16} strokeWidth={1.9} />
              Meals
              {cartItemCount > 0 ? (
                <span className="student-menu-cart-count">{cartItemCount} in bag</span>
              ) : null}
            </h3>
          </div>

          {selectedVendor ? (
            <div className="student-menu-spotlight">
              <div className="student-menu-spotlight-copy">
                <span className="eyebrow-label">{vendorIsClosed ? "Kitchen paused" : "Serving now"}</span>
                <h4>{vendorDisplayName(selectedVendor)}</h4>
                <p>{filteredMenuItems.length} picks ready for this kitchen.</p>
              </div>
              <div className="student-menu-spotlight-stats">
                <span className={`status-pill ${vendorIsClosed ? "neutral" : "accent"}`}>{vendorIsClosed ? "Closed" : "Open now"}</span>
                <span className="status-pill neutral">{formatGhs(availableBalanceMc)} ready</span>
              </div>
            </div>
          ) : null}

          {recentVendorItems.length > 0 ? (
            <div className="student-repeat-strip">
              <div className="student-repeat-strip-header">
                <span className="eyebrow-label">Order again</span>
                <span className="muted">Fast repeat</span>
              </div>
              <div className="student-repeat-chip-row">
                {recentVendorItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="student-repeat-chip"
                    onClick={() => handleQuantityAdjust(item.id, Math.max(1, (cart[item.id] ?? 0) + 1))}
                    disabled={actionPending || vendorIsClosed}
                  >
                    <span>
                      <strong>{item.name}</strong>
                      <span>{formatGhs(item.price_mc)}</span>
                    </span>
                    <span className="student-repeat-chip-action">+ Add</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {vendorIsClosed ? (
            <p className="message info student-vendor-closed-message">
              This kitchen is temporarily closed. Browse the menu, but new orders are paused.
            </p>
          ) : null}

          {!vendorProfileId ? (
            <div className="empty-state compact student-food-empty">
              <strong>Choose a kitchen above to see their menu</strong>
              <p>Pick a campus vendor to browse what&apos;s available today.</p>
            </div>
          ) : filteredMenuItems.length === 0 ? (
            <div className="empty-state compact student-food-empty">
              <strong>Nothing matching that yet</strong>
              <p>Try a different search, category, or vendor.</p>
            </div>
          ) : (
            <div className="compact-list student-product-list">
              {filteredMenuItems.map((item) => {
                const inCart = cart[item.id] ?? 0;
                const popular = isPopularItem(item.id, item.name, recentItemCounts);

                return (
                  <div className={`menu-item-row student-product-card ${inCart > 0 ? "student-product-card-selected" : ""}`} key={item.id}>
                    <div className="student-product-media">
                      <div className="student-product-media-frame">
                        {item.image_url ? (
                          <div className="food-thumb menu-photo-thumb student-food-photo student-food-photo-large">
                            <img src={item.image_url} alt={item.name ? `${item.name}` : "Menu item"} loading="lazy" />
                            {popular ? <span className="student-food-tag student-food-tag-popular">Popular</span> : null}
                          </div>
                        ) : (
                          <div className="student-food-thumb-wrap student-food-thumb-wrap-large">
                            <span className={`food-thumb tone-${(visualSeed(item.id) % 4) + 1} student-food-thumb-fallback`}>
                              {initials(item.name)}
                            </span>
                            {popular ? <span className="student-food-tag student-food-tag-popular">Popular</span> : null}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="student-product-body">
                      <div className="student-product-header">
                        <div className="student-product-copy">
                          <div className="student-product-topline">
                            <strong>{item.name}</strong>
                          </div>
                          {item.description ? <p className="muted student-product-meta">{truncateCopy(item.description)}</p> : null}
                        </div>
                        <strong className="student-product-price-value">GHS {formatAmount(item.price_mc)}</strong>
                      </div>
                      <div className="student-product-detail-row">
                        <span className="student-product-detail-pill">
                          <Flame size={13} strokeWidth={1.9} />
                          {popular ? "Popular pick" : "Fresh pick"}
                        </span>
                        <span className="student-product-detail-pill">
                          <WalletMinimal size={13} strokeWidth={1.9} />
                          Meal Credits
                        </span>
                      </div>
                    </div>
                    <div className="menu-item-actions student-product-actions">
                      <div className={quantityFeedbackItemId === item.id ? "quantity-row student-quantity-row quantity-feedback" : "quantity-row student-quantity-row"}>
                        <button
                          type="button"
                          className="ghost"
                          onClick={() => handleQuantityAdjust(item.id, Math.max(0, (cart[item.id] ?? 0) - 1))}
                          disabled={actionPending || (cart[item.id] ?? 0) === 0}
                        >
                          −
                        </button>
                        <span className={quantityFeedbackItemId === item.id ? "quantity-value quantity-feedback" : "quantity-value"}>{cart[item.id] ?? 0}</span>
                        <button
                          type="button"
                          onClick={() => handleQuantityAdjust(item.id, (cart[item.id] ?? 0) + 1)}
                          disabled={actionPending || vendorIsClosed}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        {/* Checkout */}
        <article className="mobile-card checkout-card student-checkout-card">
          <div className="student-checkout-summary">
            <div className="student-checkout-heading">
              <span className="section-icon-badge">
                <ReceiptText size={16} strokeWidth={1.9} />
              </span>
              <div>
                <span className="eyebrow-label">Your order</span>
                <h3>Ready to place</h3>
                <p className="muted">{selectedVendor ? vendorDisplayName(selectedVendor) : "Choose a kitchen and a drop-off point."}</p>
              </div>
            </div>
            <div className="student-checkout-total">
              <span>Total</span>
              <strong>GHS {formatAmount(totalAmountMc)}</strong>
            </div>
          </div>
          <div className="student-checkout-meta">
            <span className="student-checkout-meta-pill">
              <WalletMinimal size={13} strokeWidth={1.9} />
              {formatGhs(availableBalanceMc)} ready
            </span>
            <span className="student-checkout-meta-pill">
              <ShoppingBag size={13} strokeWidth={1.9} />
              {cartItemCount} item{cartItemCount === 1 ? "" : "s"}
            </span>
          </div>

          <div className="detail-list student-checkout-totals">
            <div className="detail-row">
              <span>Subtotal</span>
              <strong>GHS {formatAmount(subtotalMc)}</strong>
            </div>
            <div className="detail-row">
              <span>Delivery</span>
              <strong>GHS {formatAmount(subtotalMc > 0 ? deliveryFeeMc : 0)}</strong>
            </div>
            <div className="detail-row total">
              <span>Total</span>
              <strong>GHS {formatAmount(totalAmountMc)}</strong>
            </div>
          </div>

          <div className="student-checkout-section">
            <div className="student-checkout-section-header">
              <span className="icon-label eyebrow-icon-label">
                <MapPin size={14} strokeWidth={1.9} />
                <span className="eyebrow-label">Drop-off point</span>
              </span>
              <span className="muted">
                {selectedDropoffLocationId ? "Set for this order" : "Required"}
              </span>
            </div>
            <DropoffLocationPicker
              locations={dropoffLocations}
              selectedLocationId={selectedDropoffLocationId}
              roomNote={dropoffRoomNote}
              onLocationChange={onDropoffLocationChange}
              onRoomNoteChange={onDropoffRoomNoteChange}
              actionPending={actionPending}
            />
          </div>

          <div className="student-checkout-section">
            <div className="student-checkout-section-header">
              <span className="icon-label eyebrow-icon-label">
                <Clock3 size={14} strokeWidth={1.9} />
                <span className="eyebrow-label">Timing</span>
              </span>
              <span className="muted">{scheduleMode === "later" ? "Scheduled" : "ASAP"}</span>
            </div>
            <div className="filter-row timing-row student-timing-row">
              <button
                type="button"
                className={scheduleMode === "now" ? "filter-chip active" : "filter-chip"}
                onClick={() => onScheduleModeChange("now")}
                disabled={actionPending}
              >
                Order now
              </button>
              <button
                type="button"
                className={scheduleMode === "later" ? "filter-chip active" : "filter-chip"}
                onClick={() => onScheduleModeChange("later")}
                disabled={actionPending}
              >
                Schedule for later
              </button>
            </div>
          </div>

          {scheduleMode === "later" ? (
            <label className="student-checkout-schedule">
              <span>Pick a time</span>
              <input
                type="datetime-local"
                value={toDatetimeLocalValue(scheduledFor)}
                onChange={(event) => onScheduledForChange(event.target.value)}
                min={minimumScheduledValue}
                disabled={actionPending}
              />
            </label>
          ) : null}

          {insufficientBalance ? (
            <p className="message info">
              You need GHS {formatAmount(totalAmountMc)} — available balance is GHS {formatAmount(availableBalanceMc)}.
            </p>
          ) : null}
          {vendorIsClosed ? (
            <p className="message info student-vendor-closed-message">
              This kitchen is closed. Your balance stays untouched until you place a new order.
            </p>
          ) : null}
          {!emailVerified ? (
            <p className="message info student-vendor-closed-message">
              Verify your email to unlock ordering.
            </p>
          ) : null}

          <div className="student-checkout-footer">
            <button
              type="button"
              className="cta-wide student-checkout-submit"
              onClick={onPlaceOrder}
              aria-busy={actionPending}
              disabled={!canSubmitOrder}
            >
              <ShoppingBag size={16} strokeWidth={1.9} />
              {actionPending ? "Placing order..." : !emailVerified ? "Verify email to order" : vendorIsClosed ? "Kitchen closed" : insufficientBalance ? "Top up to order" : `Place Order · GHS ${formatAmount(totalAmountMc)}`}
            </button>
            <p className="muted student-checkout-note">
              Credits are reserved when you place — released if the order is cancelled.
            </p>
          </div>
        </article>
      </div>

      {/* ── ORDERS VIEW ── */}
      <div className="mobile-stack view-pane" hidden={activeView !== "orders"} aria-hidden={activeView !== "orders"}>
        <article className="mobile-card">
          <div className="section-title-row">
            <h3 className="heading-with-icon">
              <ReceiptText size={16} strokeWidth={1.9} />
              Orders
            </h3>
            <div className="sub-tabs">
              <button
                type="button"
                className={ordersView === "active" ? "filter-chip active" : "filter-chip"}
                onClick={() => setOrdersView("active")}
              >
                <Truck size={14} strokeWidth={1.9} />
                Active
              </button>
              <button
                type="button"
                className={ordersView === "history" ? "filter-chip active" : "filter-chip"}
                onClick={() => setOrdersView("history")}
              >
                <ReceiptText size={14} strokeWidth={1.9} />
                History
              </button>
            </div>
          </div>

          <div className="view-pane" hidden={ordersView !== "active"} aria-hidden={ordersView !== "active"}>
            {activeOrders.length === 0 ? (
              <div className="empty-state compact">
                <strong>No active orders</strong>
                <p>{walletEmpty ? "Top up and place your first meal order." : "Your next order will appear here once placed."}</p>
              </div>
            ) : (
              <div className="compact-list">
                {activeOrders.map((order) => (
                  <div className="compact-row order-history-row" key={order.id}>
                    <div className="student-order-listing-main order-history-main">
                      <OrderFoodThumb order={order} compact />
                      <div className="student-order-listing-copy-block">
                        <div className="student-order-listing-topline">
                          <span className={`status-pill student-status-pill ${orderStatusTone(order.status)}`}>
                            {studentOrderStatusHint(order)}
                          </span>
                          <strong className="student-order-listing-code">{displayOrderCode(order)}</strong>
                        </div>
                        <div className="student-order-listing-copy">
                          <p className="muted">Order reference</p>
                        </div>
                        {order.scheduled_for ? <p className="muted">{formatDateTime(order.scheduled_for)}</p> : null}
                        {issueByOrderId.get(order.id) ? (
                          <p className="muted">
                            {formatIssueType(issueByOrderId.get(order.id).issue_type)} issue {formatIssueStatus(issueByOrderId.get(order.id).status).toLowerCase()}.
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <div className="row-action-group student-order-listing-side">
                      <div className="student-order-listing-amount">
                        <span className="eyebrow-label">Total</span>
                        <strong>GHS {formatAmount(order.total_amount_mc)}</strong>
                      </div>
                      <div className="row-inline student-order-listing-actions">
                        <button
                          type="button"
                          className="compact-button"
                          onClick={() => setTrackedOrderId(order.id)}
                        >
                          <Truck size={14} strokeWidth={1.9} />
                          Track
                        </button>
                        {canReportIssue(order) ? (
                          <button
                            type="button"
                            className="subtle compact-button"
                            onClick={() => openIssueModal(order)}
                            disabled={actionPending || Boolean(issueByOrderId.get(order.id) && isActiveOrderIssue(issueByOrderId.get(order.id)))}
                          >
                            <ShieldQuestion size={14} strokeWidth={1.9} />
                            {issueByOrderId.get(order.id) && isActiveOrderIssue(issueByOrderId.get(order.id)) ? "Issue open" : "Report issue"}
                          </button>
                        ) : null}
                        {canStudentCancelOrder(order) ? (
                          <button
                            type="button"
                            className="ghost compact-button"
                            onClick={() => onCancelScheduledOrder(order.id)}
                            disabled={actionPending}
                          >
                            Cancel
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="view-pane" hidden={ordersView !== "history"} aria-hidden={ordersView !== "history"}>
            <div className="section-title-row section-title-row-tight">
              <span className="muted">{visibleHistoryOrders.length} orders</span>
              <button
                type="button"
                className="secondary compact-button"
                onClick={() => setHistoryModalOpen(true)}
                disabled={visibleHistoryOrders.length === 0}
              >
                Clear history
              </button>
            </div>
            {historyGroups.length === 0 ? (
              <div className="empty-state compact">
                <strong>No history yet</strong>
                <p>Completed and cancelled orders will appear here.</p>
              </div>
            ) : (
              <div className="history-groups">
                {historyGroups.map(([dateLabel, dateOrders]) => (
                  <div className="history-group" key={dateLabel}>
                    <p className="history-date-label">{dateLabel}</p>
                    <div className="compact-list">
                      {dateOrders.map((order) => (
                        <div className="compact-row order-history-row" key={order.id}>
                          <div className="student-order-listing-main order-history-main">
                            <OrderFoodThumb order={order} compact />
                            <div className="student-order-listing-copy-block">
                              <div className="student-order-listing-topline">
                                <span className={`status-pill student-status-pill ${orderStatusTone(order.status)}`}>
                                  {studentOrderStatusHint(order)}
                                </span>
                                <strong className="student-order-listing-code">{displayOrderCode(order)}</strong>
                              </div>
                              <p className="muted">{formatDateTime(order.delivered_at ?? order.updated_at ?? order.placed_at)}</p>
                              {issueByOrderId.get(order.id) ? (
                                <p className="muted">
                                  {formatIssueType(issueByOrderId.get(order.id).issue_type)} issue {formatIssueStatus(issueByOrderId.get(order.id).status).toLowerCase()}.
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <div className="row-action-group student-order-listing-side">
                            <div className="student-order-listing-amount">
                              <span className="eyebrow-label">Total</span>
                              <strong>GHS {formatAmount(order.total_amount_mc)}</strong>
                            </div>
                            <div className="row-inline student-order-listing-actions">
                              {canQuickReorder(order) ? (
                                <button
                                  type="button"
                                  className="compact-button"
                                  onClick={() => handleOrderAgain(order)}
                                  disabled={actionPending || reorderPendingOrderId === order.id}
                                >
                                  <ShoppingBag size={14} strokeWidth={1.9} />
                                  {reorderPendingOrderId === order.id ? "Loading..." : "Order again"}
                                </button>
                              ) : null}
                              {canReportIssue(order) ? (
                                <button
                                  type="button"
                                  className="subtle compact-button"
                                  onClick={() => openIssueModal(order)}
                                  disabled={actionPending || Boolean(issueByOrderId.get(order.id) && isActiveOrderIssue(issueByOrderId.get(order.id)))}
                                >
                                  <ShieldQuestion size={14} strokeWidth={1.9} />
                                  {issueByOrderId.get(order.id) && isActiveOrderIssue(issueByOrderId.get(order.id)) ? "Issue open" : "Report issue"}
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </article>

        <div className="view-pane" hidden={ordersView !== "active"} aria-hidden={ordersView !== "active"}>
          <StudentOrderCard
            order={trackedOrder}
            issue={issueByOrderId.get(trackedOrder?.id)}
            canCancel={canStudentCancelOrder(trackedOrder)}
            hasActiveDeliveryPin={hasActiveDeliveryPin(trackedOrder)}
            actionPending={actionPending}
            onCancelScheduledOrder={onCancelScheduledOrder}
            onReportIssue={openIssueModal}
          />
        </div>

        <article className="mobile-card">
          <div className="section-title-row topup-history-header">
            <h3 className="heading-with-icon">
              <CreditCard size={16} strokeWidth={1.9} />
              Top-up history
            </h3>
            <span className="status-pill neutral topup-history-count">
              {topupRequests.length} {topupRequests.length === 1 ? "entry" : "entries"}
            </span>
          </div>
          {topupRequests.length === 0 ? (
            <div className="empty-state compact">
              <strong>No top-ups yet</strong>
              <p>Top up to build your meal balance. New top-ups and approvals will show here.</p>
            </div>
          ) : (
            <div className="compact-list">
              {topupRequests.slice(0, 6).map((request) => (
                <div className="compact-row topup-history-row" key={request.id}>
                  <div>
                    <strong>{topupStatusLabel(request)}</strong>
                    <p className="muted">{formatDateTime(request.created_at)}</p>
                  </div>
                  <strong>GHS {formatAmount(request.credits_issued_mc)}</strong>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>

      {/* ── MODALS ── */}
      {historyModalOpen ? (
        <div className="modal-overlay" onClick={() => setHistoryModalOpen(false)}>
          <div className="confirm-modal" onClick={(event) => event.stopPropagation()}>
            <h3>Clear order history?</h3>
            <p className="muted">This hides past orders on this device.</p>
            <div className="actions">
              <button
                type="button"
                onClick={() => {
                  const nextIds = [...new Set([...clearedHistoryIds, ...orders.filter((order) => !isActiveStudentOrder(order)).map((order) => order.id)])];
                  setClearedHistoryIds(nextIds);
                  writeClearedHistory(nextIds);
                  setHistoryModalOpen(false);
                }}
              >
                Clear history
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setHistoryModalOpen(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {issueModalOrder ? (
        <div
          className="modal-overlay"
          onClick={() => {
            if (!actionPending) {
              setIssueModalOrder(null);
            }
          }}
        >
          <div className="confirm-modal issue-report-modal" onClick={(event) => event.stopPropagation()}>
            <h3>Report an issue</h3>
            <p className="muted">{displayOrderCode(issueModalOrder)} · {formatDropoffTitle(issueModalOrder) || "Drop-off not set"}</p>
            <div className="stack">
              <label>
                <span>What went wrong?</span>
                <select value={issueType} onChange={(event) => setIssueType(event.target.value)}>
                  {ORDER_ISSUE_TYPES.map((value) => (
                    <option key={value} value={value}>
                      {formatIssueType(value)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Additional details (optional)</span>
                <textarea
                  rows={4}
                  maxLength={500}
                  value={issueDescription}
                  onChange={(event) => setIssueDescription(event.target.value)}
                  placeholder="Add a short note for our team."
                />
              </label>
            </div>
            <div className="actions">
              <button
                type="button"
                onClick={async () => {
                  const result = await onReportIssue(issueModalOrder.id, issueType, issueDescription);
                  if (!result) return;
                  setIssueModalOrder(null);
                  setIssueType("missing_item");
                  setIssueDescription("");
                }}
                aria-busy={actionPending}
                disabled={actionPending}
              >
                {actionPending ? "Submitting..." : "Submit issue"}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setIssueModalOrder(null)}
                disabled={actionPending}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {orderConfirmation ? (
        <div className="modal-overlay" onClick={onDismissOrderConfirmation}>
          <div className="confirm-modal order-success-modal" onClick={(event) => event.stopPropagation()}>
            <div className="order-success-emblem" aria-hidden="true">
              <CheckCircle2 size={24} strokeWidth={2} />
            </div>
            <div className="order-success-badge">Order placed</div>
            <h3>{orderConfirmation.scheduled ? "Scheduled order placed" : "Order sent to kitchen"}</h3>
            <p className="muted">
              {orderConfirmation.scheduled
                ? `${formatGhs(orderConfirmation.amountMc ?? confirmationOrder?.total_amount_mc)} reserved for your scheduled meal. Credits stay locked until delivery or cancellation.`
                : `${formatGhs(orderConfirmation.amountMc ?? confirmationOrder?.total_amount_mc)} reserved. The vendor can now accept your meal.`}
            </p>
            {confirmationOrder ? (
              <div className="surface-strip order-success-summary">
                <div className="detail-row">
                  <span>Order</span>
                  <strong>{displayOrderCode(confirmationOrder)}</strong>
                </div>
                <div className="detail-row">
                  <span>Total</span>
                  <strong>GHS {formatAmount(confirmationOrder.total_amount_mc)}</strong>
                </div>
              </div>
            ) : null}
            <div className="actions order-success-actions">
              <button
                type="button"
                onClick={() => {
                  setTrackedOrderId(orderConfirmation.orderId || activeOrders[0]?.id || "");
                  setOrdersView("active");
                  setActiveView("orders");
                  onDismissOrderConfirmation();
                }}
              >
                <Truck size={15} strokeWidth={1.9} />
                Track order
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setActiveView("menu");
                  onDismissOrderConfirmation();
                }}
              >
                <ShoppingBag size={15} strokeWidth={1.9} />
                Back to menu
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {deliveryCelebrationOrder ? (
        <div className="modal-overlay" onClick={dismissDeliveryCelebration}>
          <div className="confirm-modal order-success-modal delivery-celebration-modal" onClick={(event) => event.stopPropagation()}>
            <div className="order-success-emblem delivery-celebration-emblem" aria-hidden="true">
              <CheckCircle2 size={24} strokeWidth={2} />
            </div>
            <div className="order-success-badge">Delivered</div>
            <h3>Meal delivered. Enjoy!</h3>
            <p className="muted">That meal made it to {formatDropoffTitle(deliveryCelebrationOrder) || "your drop-off point"}. Want to order the same again?</p>
            <div className="mobile-card order-success-summary">
              <strong>{displayOrderCode(deliveryCelebrationOrder)}</strong>
              <p className="muted">{vendorDisplayName(deliveryCelebrationOrder.vendor_profile)}</p>
              <p className="muted">Total {formatGhs(deliveryCelebrationOrder.total_amount_mc)}</p>
            </div>
            <div className="actions order-success-actions">
              <button
                type="button"
                onClick={() => handleOrderAgain(deliveryCelebrationOrder)}
                disabled={actionPending || reorderPendingOrderId === deliveryCelebrationOrder.id}
              >
                <ShoppingBag size={16} strokeWidth={1.9} />
                {reorderPendingOrderId === deliveryCelebrationOrder.id ? "Loading..." : "Order again"}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={dismissDeliveryCelebration}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
