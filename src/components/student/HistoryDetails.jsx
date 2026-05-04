import { Copy, Phone, ReceiptText, X } from "lucide-react";
import { toast } from "sonner";

export const orderStatusStyles = {
  placed: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
  delivered: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  accepted: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  preparing: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  ready_for_pickup: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  in_transit: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  rider_assigned: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  picked_up: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  cancelled: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  rejected: "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300",
  pending: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
};

export const transactionStatusStyles = {
  succeeded: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  pending: "bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  failed: "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300",
  reversed: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
};

export function formatMc(value) {
  return Number(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function formatDateTime(value) {
  const timestamp = new Date(value ?? 0);

  if (Number.isNaN(timestamp.getTime())) {
    return "Pending";
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(timestamp);
}

export function formatStatus(status) {
  return String(status ?? "pending").replaceAll("_", " ");
}

export function formatOrderStatus(status) {
  const labels = {
    pending: "Pending",
    placed: "Pending",
    accepted: "Preparing",
    preparing: "Preparing",
    ready_for_pickup: "Ready",
    rider_assigned: "Ready",
    picked_up: "On the way",
    in_transit: "On the way",
    delivered: "Completed",
    cancelled: "Cancelled",
    rejected: "Rejected",
  };

  return labels[status] ?? formatStatus(status);
}

export function formatOrderCode(order) {
  if (order?.order_code) {
    return order.order_code.startsWith("#") ? order.order_code : `#${order.order_code}`;
  }

  return `#${String(order?.id ?? "CBX").slice(0, 8).toUpperCase()}`;
}

export function formatReference(value) {
  const reference = String(value ?? "").trim();

  if (!reference) {
    return "unavailable";
  }

  if (reference.length <= 24) {
    return reference;
  }

  return `${reference.slice(0, 18)}...${reference.slice(-4)}`;
}

export function transactionTitle(transaction) {
  return transaction?.metadata?.paystack_topup ? "Paystack Top-Up" : "Manual Top-Up";
}

export function orderItems(order) {
  return Array.isArray(order?.order_items) ? order.order_items : [];
}

export function foodSummary(order) {
  const names = orderItems(order)
    .map((item) => item.item_name || item.menu_item?.name)
    .filter(Boolean);

  if (names.length === 0) {
    return "ChopBox Order";
  }

  if (names.length === 1) {
    return names[0];
  }

  if (names.length === 2) {
    return `${names[0]} & ${names[1]}`;
  }

  return `${names[0]} & ${names.length - 1} more`;
}

export function vendorName(order) {
  return order?.vendor_profile?.business_name
    || order?.vendor_profile?.full_name
    || order?.vendor_profile?.username
    || "Campus Kitchen";
}

export function dropoffLabel(order) {
  return order?.dropoff_display_address
    || [order?.dropoff_location_name, order?.dropoff_zone].filter(Boolean).join(" - ")
    || order?.delivery_location
    || "Campus drop-off";
}

export function riderName(order) {
  if (order?.rider_profile?.username) {
    return `@${order.rider_profile.username}`;
  }

  return order?.rider_profile?.full_name || order?.rider_username || "Assigned rider";
}

export function riderInitial(order) {
  return riderName(order).replace("@", "").slice(0, 1).toUpperCase() || "R";
}

export function isOrderActive(order) {
  return ["pending", "placed", "accepted", "preparing", "ready_for_pickup", "rider_assigned"].includes(order?.status);
}

export function isOrderCompleted(order) {
  return order?.status === "delivered";
}

function shouldShowDeliveryPin(order) {
  return Boolean(order?.delivery_pin_plaintext)
    && ["rider_assigned", "picked_up", "in_transit"].includes(order?.status);
}

function ModalShell({ children, onClose }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-end bg-zinc-950/60 px-3 pb-3 pt-16 backdrop-blur-sm md:items-center md:justify-center md:p-6">
      <div className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-[2rem] border border-zinc-200 bg-white text-zinc-950 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 dark:text-white">
        <div className="sticky top-0 z-10 flex justify-end bg-white/90 px-5 pt-5 backdrop-blur dark:bg-zinc-950/90">
          <button
            type="button"
            onClick={onClose}
            className="flex size-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-950 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            aria-label="Close details"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="px-5 pb-6 pt-1 md:px-6 md:pb-7">{children}</div>
      </div>
    </div>
  );
}

function DetailRow({ label, value, strong = false }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <span className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">{label}</span>
      <span className={`text-right text-sm ${strong ? "font-black text-zinc-950 dark:text-white" : "font-bold text-zinc-800 dark:text-zinc-200"}`}>
        {value}
      </span>
    </div>
  );
}

export function TransactionDetailModal({ transaction, onClose }) {
  if (!transaction) {
    return null;
  }

  const status = transaction.status ?? "pending";
  const reference = transaction.external_reference || transaction.id;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(reference);
      toast.success("Reference copied");
    } catch {
      toast.error("Could not copy reference");
    }
  }

  return (
    <ModalShell onClose={onClose}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-black uppercase tracking-[0.18em] text-orange-500">Transaction</p>
          <h2 className="mt-2 text-3xl font-black tracking-tight">{transactionTitle(transaction)}</h2>
          <p className="mt-2 text-sm font-semibold text-zinc-500 dark:text-zinc-400">
            {formatDateTime(transaction.completed_at ?? transaction.created_at)}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1.5 text-xs font-black capitalize ${transactionStatusStyles[status] ?? transactionStatusStyles.pending}`}>
          {formatStatus(status)}
        </span>
      </div>

      <div className="mt-6 rounded-[1.5rem] bg-zinc-50 p-4 dark:bg-zinc-900">
        <DetailRow label="Credits issued" value={`${formatMc(transaction.credits_issued_mc ?? transaction.gross_amount_ghs)} MC`} strong />
        <DetailRow label="Amount paid" value={`GHS ${formatMc(transaction.gross_amount_ghs)}`} />
        <DetailRow label="Date" value={formatDateTime(transaction.completed_at ?? transaction.created_at)} />
        <DetailRow label="Status" value={formatStatus(status)} />
      </div>

      <div className="mt-4 rounded-[1.5rem] border border-zinc-200 p-4 dark:border-zinc-800">
        <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-400">Dispute reference</p>
        <button
          type="button"
          onClick={handleCopy}
          className="mt-3 flex w-full items-center justify-between gap-3 rounded-2xl bg-zinc-50 px-4 py-3 text-left transition hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800"
        >
          <span className="min-w-0 truncate font-mono text-xs font-bold text-zinc-700 dark:text-zinc-200">{reference}</span>
          <Copy className="size-4 shrink-0 text-zinc-400" />
        </button>
      </div>
    </ModalShell>
  );
}

export function OrderDetailModal({ order, onClose }) {
  if (!order) {
    return null;
  }

  const items = orderItems(order);
  const riderPhone = order.rider_profile?.phone;
  const hasRider = Boolean(order.rider_profile_id || order.rider_profile || order.rider_username);

  return (
    <ModalShell onClose={onClose}>
      <div>
        <p className="text-sm font-black uppercase tracking-[0.18em] text-orange-500">Order ticket</p>
        <h2 className="mt-2 text-3xl font-black tracking-tight">{foodSummary(order)}</h2>
        <p className="mt-2 font-mono text-xs font-bold text-zinc-400">{formatOrderCode(order)}</p>
      </div>

      <div className="mt-5 flex items-center justify-between rounded-[1.5rem] bg-zinc-50 p-4 dark:bg-zinc-900">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-400">Status</p>
          <p className="mt-1 text-lg font-black">{formatOrderStatus(order.status)}</p>
        </div>
        <span className={`rounded-full px-3 py-1.5 text-xs font-black capitalize ${orderStatusStyles[order.status] ?? orderStatusStyles.pending}`}>
          {formatStatus(order.status)}
        </span>
      </div>

      {shouldShowDeliveryPin(order) ? (
        <div className="mt-5 rounded-[1.5rem] border border-orange-200 bg-orange-50 p-5 text-center shadow-sm dark:border-orange-500/30 dark:bg-orange-950/30">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-orange-700 dark:text-orange-300">
            Give this PIN to your rider
          </p>
          <p className="mt-3 font-mono text-4xl font-black tracking-[0.18em] text-zinc-950 dark:text-white">
            {order.delivery_pin_plaintext}
          </p>
          <p className="mt-3 text-xs font-semibold leading-5 text-orange-800/80 dark:text-orange-200/80">
            Share this only when the rider arrives with your order.
          </p>
        </div>
      ) : null}

      <div className="mt-5 space-y-3">
        {items.length > 0 ? items.map((item) => (
          <div key={item.id ?? item.menu_item_id} className="flex justify-between gap-4 rounded-2xl border border-zinc-100 p-4 dark:border-zinc-800">
            <div className="min-w-0">
              <p className="truncate text-sm font-black">{item.item_name || item.menu_item?.name || "Food item"}</p>
              {item.selected_addons?.length ? (
                <p className="mt-1 truncate text-xs font-semibold text-orange-600 dark:text-orange-300">
                  + {item.selected_addons.map((addon) => addon.name).join(", + ")}
                </p>
              ) : null}
              <p className="mt-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                Qty {item.quantity ?? 1} x {formatMc(item.unit_price_mc)} MC
              </p>
            </div>
            <p className="shrink-0 text-sm font-black">{formatMc(item.line_total_mc ?? (Number(item.quantity ?? 1) * Number(item.unit_price_mc ?? 0)))} MC</p>
          </div>
        )) : (
          <div className="rounded-2xl border border-zinc-100 p-4 text-sm font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            Item details are still syncing for this order.
          </div>
        )}
      </div>

      <div className="mt-5 rounded-[1.5rem] bg-zinc-50 p-4 dark:bg-zinc-900">
        <DetailRow label="Vendor" value={vendorName(order)} />
        <DetailRow label="Drop-off" value={dropoffLabel(order)} />
        <DetailRow label="Placed" value={formatDateTime(order.placed_at ?? order.created_at)} />
      </div>

      {hasRider ? (
        <div className="mt-5 rounded-[1.5rem] border border-zinc-200 p-4 dark:border-zinc-800">
          <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-400">Rider</p>
          <div className="mt-3 flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              {order.rider_profile?.avatar_url ? (
                <img
                  src={order.rider_profile.avatar_url}
                  alt=""
                  className="size-11 rounded-full object-cover"
                />
              ) : (
                <span className="flex size-11 items-center justify-center rounded-full bg-orange-100 text-sm font-black text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                  {riderInitial(order)}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-black">{riderName(order)}</p>
                <p className="truncate text-xs font-semibold text-zinc-500 dark:text-zinc-400">{riderPhone || "Phone unavailable"}</p>
              </div>
            </div>
            {riderPhone ? (
              <a
                href={`tel:${riderPhone}`}
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-zinc-950 px-4 text-sm font-black text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                <Phone className="size-4" />
                Call
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-5 rounded-[1.5rem] border border-zinc-200 p-4 dark:border-zinc-800">
        <p className="mb-3 text-xs font-black uppercase tracking-[0.16em] text-zinc-400">Timeline</p>
        {[
          ["Placed", order.placed_at ?? order.created_at],
          ["Accepted", order.accepted_at],
          ["Ready", order.ready_at],
          ["Picked up", order.picked_up_at],
          ["Delivered", order.delivered_at],
        ].map(([label, timestamp]) => (
          <div key={label} className="flex items-center gap-3 py-2">
            <span className={`size-2.5 rounded-full ${timestamp ? "bg-orange-500" : "bg-zinc-200 dark:bg-zinc-800"}`} />
            <span className="w-24 text-sm font-black text-zinc-800 dark:text-zinc-200">{label}</span>
            <span className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">{timestamp ? formatDateTime(timestamp) : "Pending"}</span>
          </div>
        ))}
      </div>

      {isOrderCompleted(order) ? (
        <div className="mt-5 rounded-[1.5rem] bg-zinc-950 p-4 text-white dark:bg-white dark:text-zinc-950">
          <div className="mb-3 flex items-center gap-2">
            <ReceiptText className="size-4" />
            <p className="text-sm font-black">Receipt summary</p>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="opacity-70">Subtotal</span><span className="font-black">{formatMc(order.subtotal_mc ?? order.total_amount_mc)} MC</span></div>
            <div className="flex justify-between"><span className="opacity-70">Delivery</span><span className="font-black">{formatMc(order.delivery_fee_mc)} MC</span></div>
            <div className="flex justify-between border-t border-white/15 pt-2 text-base dark:border-zinc-950/15"><span>Total</span><span className="font-black">{formatMc(order.total_amount_mc)} MC</span></div>
          </div>
        </div>
      ) : null}

      {isOrderActive(order) ? (
        <a
          href={`mailto:support@chopbox.club?subject=${encodeURIComponent(`Issue with ${formatOrderCode(order)}`)}`}
          className="mt-5 flex h-12 w-full items-center justify-center rounded-full border border-zinc-200 text-sm font-black text-zinc-950 transition hover:bg-zinc-50 dark:border-zinc-800 dark:text-white dark:hover:bg-zinc-900"
        >
          Report Issue
        </a>
      ) : null}
    </ModalShell>
  );
}
