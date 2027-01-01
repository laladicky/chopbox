import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import AdminActionDialog, { BUTTON, CARD, PRIMARY } from "@/components/admin/AdminActionDialog";
import { LivePageHeader, LoadError, StatusBadge } from "@/components/admin/AdminListUI";
import ContactLine from "@/components/admin/ContactLine";
import useLiveQuery from "@/hooks/useLiveQuery";
import usePageTitle from "@/hooks/usePageTitle";
import { canRun, hasLockedActions } from "@/lib/adminActions";
import { adminFlagOrderAttention, adminReleaseRiderClaim } from "@/services/api";
import { cancelAndRefundOrder, getStuckOrders } from "@/services/adminQueues";

const STATUS_LABELS = {
  placed: "Waiting for the kitchen to accept",
  accepted: "Accepted, not started",
  preparing: "Being cooked",
  ready_for_pickup: "Ready, no rider yet",
  rider_assigned: "Rider hasn't picked it up",
  picked_up: "Picked up, not on the way",
  in_transit: "On the way, not delivered",
  delivery_failed: "Delivery failed, not refunded",
};
const formatMc = (value) => `${Number(value ?? 0).toFixed(2)} MC`;
const formatDate = (value) => new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

const ACTIONS = {
  cancel: {
    title: "Cancel and refund",
    button: "Cancel order",
    fieldLabel: "Reason",
    required: true,
    copy: (order) => `${formatMc(order.total_amount_mc)} goes back to the student's wallet and the order closes. The kitchen and rider aren't paid for it. ${
      order.status === "in_transit" ? "Only do this if the food never arrived. " : ""}It can't be undone.`,
    run: cancelAndRefundOrder,
    done: "Order cancelled and refunded.",
  },
  release: {
    title: "Free up the rider",
    button: "Release rider",
    fieldLabel: "Note (optional)",
    copy: () => "The order goes back to the job list so another rider can take it.",
    run: (order, note) => adminReleaseRiderClaim({ order_id: order.id, note: note || null }),
    done: "Rider released. The order is back on the job list.",
  },
  message: {
    title: "Message the student",
    button: "Send message",
    fieldLabel: "Message",
    required: true,
    copy: () => "The student gets this as a notification, word for word. The order is also flagged for admins.",
    run: (order, note) => adminFlagOrderAttention({ order_id: order.id, needs_attention: true, note }),
    done: "Message sent to the student.",
  },
};

function actionsFor(order, role) {
  const actions = [];
  if (order.status === "rider_assigned" && canRun("releaseRider", role)) actions.push("release");
  if (order.status === "in_transit" ? canRun("refundOnTheWay", role) : order.status !== "picked_up" && canRun("cancelOrder", role)) actions.push("cancel");
  if (canRun("messageStudent", role)) actions.push("message");
  return actions;
}

export default function StuckOrders() {
  usePageTitle("ChopBox Admin | Stuck orders");
  const { role } = useOutletContext();
  const query = useLiveQuery(getStuckOrders);
  const [dialog, setDialog] = useState(null);

  return (
    <div className="mx-auto max-w-7xl">
      <LivePageHeader eyebrow="Needs attention" title="Stuck orders" copy="Orders waiting too long at one step, oldest first." query={query} />
      <LoadError query={query} />
      {hasLockedActions(role) ? (
        <p className={`${CARD} mb-6 text-sm font-semibold`}>
          Super admins can cancel an order here until it's picked up. After that, call the rider or the student.
        </p>
      ) : null}
      {query.data?.length === 0 ? <p className={`${CARD} text-sm text-zinc-500 dark:text-zinc-400`}>No stuck orders.</p> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {query.data?.map((order) => (
          <article key={order.id} className={CARD}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-base font-black tracking-tight">{order.order_code}</p>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">Placed {formatDate(order.placed_at)}</p>
              </div>
              <p className="font-black tabular-nums">{formatMc(order.total_amount_mc)}</p>
            </div>
            <div className="mt-3"><StatusBadge active>{STATUS_LABELS[order.status] ?? order.status}</StatusBadge></div>
            <dl className="mt-4 space-y-2 text-sm">
              <ContactLine label="Student" person={order.student} />
              <ContactLine label="Kitchen" person={order.vendor} />
              <ContactLine label="Rider" person={order.rider} emptyText="None yet" />
              <ContactLine label="Drop-off" text={order.dropoff_location_name ?? "Not given"} />
            </dl>
            {order.admin_attention_note ? (
              <p className="mt-4 break-words rounded-2xl bg-zinc-100 px-4 py-3 text-sm dark:bg-zinc-800">{order.admin_attention_note}</p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              {actionsFor(order, role).map((action, index) => (
                <button key={action} type="button" onClick={() => setDialog({ order, action })} className={index === 0 ? PRIMARY : BUTTON}>
                  {ACTIONS[action].title}
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>

      <p className="mt-8 text-sm"><Link to="/admin/dashboard" className="font-black underline underline-offset-4">Back to dashboard</Link></p>

      {dialog ? (
        <AdminActionDialog
          {...ACTIONS[dialog.action]}
          title={`${ACTIONS[dialog.action].title}: ${dialog.order.order_code}`}
          copy={ACTIONS[dialog.action].copy(dialog.order)}
          run={(text) => ACTIONS[dialog.action].run(dialog.order, text)}
          onClose={() => {
            setDialog(null);
            query.refresh();
          }}
          onDone={() => {
            setDialog(null);
            query.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
