import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { toast } from "sonner";
import { AlertTriangle, ArrowRight, CheckCircle2, Clock3, Flame, RefreshCw, X } from "lucide-react";
import useKDSOrders from "@/hooks/useKDSOrders";

const columns = [
  {
    key: "pending",
    statuses: ["placed", "accepted"],
    title: "Pending",
    eyebrow: "New",
    icon: Clock3,
    dot: "bg-orange-500",
    iconColor: "text-orange-500 dark:text-orange-400",
    button: "bg-orange-500 text-white hover:bg-orange-400",
  },
  {
    key: "preparing",
    statuses: ["preparing"],
    title: "Preparing",
    eyebrow: "In Kitchen",
    icon: Flame,
    action: "Mark as Ready",
    nextStatus: "ready_for_pickup",
    dot: "bg-sky-500",
    iconColor: "text-sky-500 dark:text-sky-400",
    button: "bg-sky-500 text-white hover:bg-sky-400",
  },
  {
    key: "ready",
    statuses: ["ready_for_pickup", "rider_assigned"],
    title: "Ready",
    eyebrow: "For Pickup",
    icon: CheckCircle2,
    action: "Awaiting Rider",
    nextStatus: null,
    dot: "bg-emerald-500",
    iconColor: "text-emerald-500 dark:text-emerald-400",
    button: "bg-lime-400 text-zinc-950 hover:bg-lime-300",
  },
];

const cancelReasons = [
  "Rider Never Arrived",
  "Out of Stock",
  "Kitchen Closed",
  "Student Requested Cancellation",
  "Other",
];

function useClockTick() {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, []);

  return now;
}

function elapsedLabel(fromTimestamp, now) {
  const startedAt = new Date(fromTimestamp ?? 0).getTime();

  if (!startedAt) return "00m";

  const elapsedSeconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  const hours = Math.floor(elapsedSeconds / 3600);
  const minutes = Math.floor((elapsedSeconds % 3600) / 60);

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, "0")}m`;
  }

  return `${String(minutes).padStart(2, "0")}m`;
}

function orderDisplayCode(order) {
  return order?.order_code || `CBX-${String(order?.id ?? "").slice(0, 8).toUpperCase()}`;
}

function orderTimestamp(order) {
  if (order?.status === "ready_for_pickup" || order?.status === "rider_assigned") {
    return order.ready_at ?? order.accepted_at ?? order.placed_at ?? order.created_at;
  }

  if (order?.status === "preparing") {
    return order.accepted_at ?? order.placed_at ?? order.created_at;
  }

  return order?.placed_at ?? order?.created_at;
}

function orderItems(order) {
  return Array.isArray(order?.order_items) ? order.order_items : [];
}

function customerLine(order) {
  const studentName = order?.student_profile?.full_name || order?.student_username || "Student";
  const location = order?.dropoff_location_name || order?.dropoff_display_address || order?.delivery_location || "Campus drop-off";

  return `${studentName} • ${location}`;
}

function pendingAction(order) {
  if (order.status === "accepted") {
    return {
      label: "Start Preparing",
      nextStatus: "preparing",
    };
  }

  return {
    label: "Accept Order",
    nextStatus: "preparing",
  };
}

function OrderTicket({
  order,
  action,
  nextStatus,
  buttonClass,
  isUpdating,
  now,
  onAdvance,
  onCancel,
}) {
  const items = orderItems(order);
  const canAdvance = Boolean(nextStatus);
  const displayCode = orderDisplayCode(order);

  return (
    <article className="relative overflow-hidden rounded-sm border border-zinc-300 bg-yellow-50 text-zinc-950 shadow-xl shadow-black/30 transition-transform duration-200 hover:-translate-y-0.5">
      <div className="absolute inset-x-0 top-0 h-1 bg-[repeating-linear-gradient(90deg,#18181b_0,#18181b_8px,transparent_8px,transparent_16px)] opacity-20" />
      <div className="border-b border-dashed border-zinc-400 px-4 pb-3 pt-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="truncate font-mono text-2xl font-black tracking-tight">#{displayCode}</p>
            <p className="mt-1 line-clamp-2 text-xs font-bold uppercase tracking-[0.16em] text-zinc-500">
              {customerLine(order)}
            </p>
          </div>
          <div className="rounded-full bg-zinc-950 px-3 py-1 font-mono text-xs font-black text-yellow-50">
            {elapsedLabel(orderTimestamp(order), now)}
          </div>
        </div>
      </div>

      <div className="space-y-3 px-4 py-4 font-mono">
        {items.length > 0 ? items.map((item) => (
          <div key={`${order.id}-${item.id ?? item.item_name}`} className="flex items-start gap-3">
            <span className="min-w-8 text-xl font-black">{Number(item.quantity ?? 1)}x</span>
            <span className="min-w-0">
              <span className="block text-base font-bold leading-tight">{item.item_name}</span>
              {item.selected_addons?.length ? (
                <span className="mt-1 block text-xs font-bold leading-5 text-zinc-500">
                  + {item.selected_addons.map((addon) => addon.name).join(", + ")}
                </span>
              ) : null}
            </span>
          </div>
        )) : (
          <div className="rounded-xl border border-dashed border-zinc-300 p-3 text-sm font-bold text-zinc-500">
            Order items loading...
          </div>
        )}
      </div>

      <div className="border-t border-dashed border-zinc-400 px-4 py-3">
        <p className="min-h-10 text-xs font-semibold leading-5 text-zinc-600">
          {order.dropoff_room_note ? `Room note: ${order.dropoff_room_note}` : "No kitchen notes attached."}
        </p>
        {["ready_for_pickup", "rider_assigned"].includes(order.status) ? (
          <div className="mt-3 rounded-xl bg-zinc-100 px-3 py-2 text-center ring-1 ring-zinc-300 dark:bg-zinc-800 dark:ring-zinc-700">
            <p className="text-[0.65rem] font-black uppercase tracking-[0.18em] text-zinc-500 dark:text-zinc-400">
              Pickup Code
            </p>
            <p className="mt-1 font-mono text-lg font-bold tracking-tight text-zinc-900 dark:text-white">
              {displayCode}
            </p>
          </div>
        ) : null}
        <button
          type="button"
          disabled={!canAdvance || isUpdating}
          onClick={() => onAdvance(order, nextStatus)}
          className={`mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-black uppercase tracking-[0.16em] transition-colors disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-500 ${buttonClass}`}
        >
          {isUpdating ? (
            <>
              <RefreshCw className="size-4 animate-spin" />
              Updating
            </>
          ) : (
            <>
              {action}
              {canAdvance ? <ArrowRight className="size-4" /> : null}
            </>
          )}
        </button>
        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onCancel(order)}
          className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 text-xs font-black uppercase tracking-[0.14em] text-red-700 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <AlertTriangle className="size-3.5" />
          Cancel / Report Issue
        </button>
      </div>
    </article>
  );
}

function CancelOrderModal({
  order,
  reason,
  customReason,
  isCancelling,
  onReasonChange,
  onCustomReasonChange,
  onClose,
  onConfirm,
}) {
  if (!order) return null;

  const displayCode = orderDisplayCode(order);
  const requiresCustomReason = reason === "Other";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 px-4 py-4 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-lg rounded-3xl border border-red-500/20 bg-zinc-950 p-5 text-zinc-50 shadow-2xl shadow-black/50">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.28em] text-red-300">
              Secure cancellation
            </p>
            <h3 className="mt-2 text-2xl font-black tracking-tight">
              Cancel #{displayCode}?
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isCancelling}
            className="flex size-10 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white disabled:opacity-60"
            aria-label="Close cancellation dialog"
          >
            <X className="size-5" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-6 text-zinc-400">
          This uses the secure order transition backend so reserved Meal Credits can be released by the database flow.
        </p>

        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="mb-2 block text-xs font-black uppercase tracking-[0.2em] text-zinc-500">
              Reason
            </span>
            <select
              value={reason}
              disabled={isCancelling}
              onChange={(event) => onReasonChange(event.target.value)}
              className="h-12 w-full rounded-2xl border border-zinc-800 bg-zinc-900 px-4 text-sm font-semibold text-zinc-100 outline-none transition-colors focus:border-red-300"
            >
              {cancelReasons.map((cancelReason) => (
                <option key={cancelReason} value={cancelReason}>
                  {cancelReason}
                </option>
              ))}
            </select>
          </label>

          {requiresCustomReason ? (
            <label className="block">
              <span className="mb-2 block text-xs font-black uppercase tracking-[0.2em] text-zinc-500">
                Details
              </span>
              <textarea
                value={customReason}
                disabled={isCancelling}
                onChange={(event) => onCustomReasonChange(event.target.value)}
                placeholder="Tell operations what happened..."
                className="min-h-28 w-full resize-none rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm leading-6 text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus:border-red-300"
              />
            </label>
          ) : null}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isCancelling}
            className="h-12 rounded-2xl border border-zinc-800 bg-zinc-900 text-sm font-black uppercase tracking-[0.16em] text-zinc-200 transition-colors hover:bg-zinc-800 disabled:opacity-60"
          >
            Keep Ticket
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isCancelling || (requiresCustomReason && !customReason.trim())}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-red-500 text-sm font-black uppercase tracking-[0.16em] text-white transition-colors hover:bg-red-400 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
          >
            {isCancelling ? <RefreshCw className="size-4 animate-spin" /> : <AlertTriangle className="size-4" />}
            Confirm Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default function KitchenDisplay() {
  const outletContext = useOutletContext();
  const vendorProfileId = outletContext?.vendor?.profile_id ?? outletContext?.vendor?.id;
  const now = useClockTick();
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState(cancelReasons[0]);
  const [customCancelReason, setCustomCancelReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);
  const {
    orders,
    isLoading,
    error,
    updatingOrderId,
    refreshOrders,
    advanceOrderStatus,
    cancelKitchenOrder,
  } = useKDSOrders(vendorProfileId);

  const ordersByColumn = useMemo(() => (
    columns.reduce((groups, column) => {
      groups[column.key] = orders.filter((order) => column.statuses.includes(order.status));
      return groups;
    }, {})
  ), [orders]);

  const handleAdvance = async (order, nextStatus) => {
    if (!nextStatus) {
      toast.info("This order is ready. Rider pickup owns the next database transition.");
      return;
    }

    const result = await advanceOrderStatus(order, nextStatus);

    if (result.success) {
      const label = nextStatus === "preparing" ? "moved to Preparing" : "marked Ready for Pickup";
      toast.success(`${orderDisplayCode(order)} ${label}.`);
    }
  };

  const openCancelModal = (order) => {
    setCancelTarget(order);
    setCancelReason(cancelReasons[0]);
    setCustomCancelReason("");
  };

  const closeCancelModal = () => {
    if (isCancelling) return;

    setCancelTarget(null);
    setCancelReason(cancelReasons[0]);
    setCustomCancelReason("");
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;

    const resolvedReason = cancelReason === "Other" ? customCancelReason.trim() : cancelReason;

    if (!resolvedReason) {
      toast.error("Please provide a cancellation reason.");
      return;
    }

    setIsCancelling(true);

    const result = await cancelKitchenOrder(cancelTarget, resolvedReason);

    setIsCancelling(false);

    if (result.success) {
      toast.success(`${orderDisplayCode(cancelTarget)} cancelled and sent through the refund release flow.`);
      closeCancelModal();
    }
  };

  return (
    <section className="mx-auto max-w-[1800px]">
      <div className="mb-5 flex flex-col gap-3 border-b border-zinc-200 pb-5 dark:border-zinc-800 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.32em] text-zinc-500">
            Live Kitchen Queue
          </p>
          <h2 className="mt-2 text-3xl font-black tracking-tight text-zinc-900 dark:text-white md:text-5xl">
            Kitchen Display System
          </h2>
        </div>
        <div className="flex flex-col gap-3 md:items-end">
          <p className="max-w-xl text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            Live orders sync from Supabase Realtime. Ready tickets remain visible until rider pickup moves them forward.
          </p>
          <button
            type="button"
            onClick={refreshOrders}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-zinc-200 bg-white px-4 text-xs font-black uppercase tracking-[0.18em] text-zinc-600 transition-colors hover:border-zinc-300 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <RefreshCw className="size-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error ? (
        <div className="mb-5 rounded-3xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-950/20 dark:text-red-200">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {columns.map((column) => {
          const columnOrders = ordersByColumn[column.key] ?? [];
          const ColumnIcon = column.icon;

          return (
            <section
              key={column.key}
              className="min-h-[32rem] rounded-3xl border border-zinc-200 bg-zinc-50/50 p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/30 md:p-4"
            >
              <div className="mb-4 flex items-center justify-between px-1 py-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full ${column.dot}`} />
                    <p className="text-[0.65rem] font-black uppercase tracking-[0.28em] text-zinc-500 dark:text-zinc-400">
                      {column.eyebrow}
                    </p>
                  </div>
                  <h3 className="mt-1 flex items-baseline gap-2 text-2xl font-black tracking-tight text-zinc-900 dark:text-white">
                    {column.title}
                    <span className="font-mono text-sm text-zinc-500 dark:text-zinc-500">{columnOrders.length}</span>
                  </h3>
                </div>
                <div className="flex size-10 items-center justify-center rounded-full bg-white text-zinc-500 shadow-sm dark:bg-zinc-950/70 dark:text-zinc-400">
                  <ColumnIcon className={`size-5 ${column.iconColor}`} />
                </div>
              </div>

              <div className="space-y-4">
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="h-44 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
                  ))
                ) : null}

                {!isLoading && columnOrders.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-zinc-200 bg-white/60 p-6 text-center text-sm font-semibold text-zinc-400 dark:border-zinc-800 dark:bg-zinc-950/20 dark:text-zinc-500">
                    No orders in this lane.
                  </div>
                ) : null}

                {!isLoading && columnOrders.map((order) => {
                  const pending = column.key === "pending" ? pendingAction(order) : null;
                  const action = pending?.label ?? column.action;
                  const nextStatus = pending?.nextStatus ?? column.nextStatus;

                  return (
                    <OrderTicket
                      key={order.id}
                      order={order}
                      action={action}
                      nextStatus={nextStatus}
                      buttonClass={column.button}
                      isUpdating={updatingOrderId === order.id}
                      now={now}
                      onAdvance={handleAdvance}
                      onCancel={openCancelModal}
                    />
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <CancelOrderModal
        order={cancelTarget}
        reason={cancelReason}
        customReason={customCancelReason}
        isCancelling={isCancelling}
        onReasonChange={setCancelReason}
        onCustomReasonChange={setCustomCancelReason}
        onClose={closeCancelModal}
        onConfirm={handleConfirmCancel}
      />
    </section>
  );
}
