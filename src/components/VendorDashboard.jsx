import { useEffect, useState } from "react";
import { ReceiptText, Store, UtensilsCrossed } from "lucide-react";

function formatAmount(value) {
  return Number(value ?? 0).toFixed(2);
}

function AmountDisplay({ value }) {
  return (
    <span>
      GHS {formatAmount(value)}
      <br />
      <span className="muted">({formatAmount(value)} Meal Credits)</span>
    </span>
  );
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

    if (leftRank !== rightRank) {
      return leftRank - rightRank;
    }

    return new Date(right.placed_at ?? 0).getTime() - new Date(left.placed_at ?? 0).getTime();
  });
}

function nextVendorStep(order) {
  if (order.status === "placed") return "Accept next.";
  if (order.status === "accepted") return "Prepare next.";
  if (order.status === "preparing") return "Mark ready next.";
  if (order.status === "ready_for_pickup") return "Waiting for rider.";
  if (order.status === "rider_assigned") return "Rider assigned.";
  if (order.status === "picked_up" || order.status === "in_transit") return "Delivery in progress.";
  if (order.status === "delivered") return "Completed.";
  if (order.status === "cancelled" || order.status === "rejected") return "Closed.";
  if (order.status === "delivery_failed") return "Needs support.";
  return "No action.";
}

function vendorStatusHint(order) {
  if (order.status === "placed") return "New order.";
  if (order.status === "accepted") return "Kitchen started.";
  if (order.status === "preparing") return "Almost ready.";
  if (order.status === "ready_for_pickup") return "Live in rider market.";
  if (order.status === "rider_assigned") return "Prep for handoff.";
  if (order.status === "picked_up") return "Picked up.";
  if (order.status === "in_transit") return "On the way.";
  if (order.status === "delivery_failed") return "Delivery issue.";
  if (order.status === "delivered") return "Delivered.";
  if (order.status === "cancelled" || order.status === "rejected") return "Closed.";
  return "Check status.";
}

function formatDateTime(value) {
  if (!value) return "n/a";
  return new Date(value).toLocaleString();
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
  return order.rider_username || (order.rider_profile_id ? `Rider ${shortOrderId(order.rider_profile_id)}` : "Awaiting rider");
}

function getInitialDrafts(menuItems) {
  return menuItems.reduce((drafts, item) => {
    drafts[item.id] = {
      name: item.name ?? "",
      description: item.description ?? "",
      price_mc: String(item.price_mc ?? ""),
    };
    return drafts;
  }, {});
}

function MenuItemEditor({ item, draft, onDraftChange, onSave, onToggle, actionPending }) {
  const trimmedName = draft.name.trim();
  const numericPrice = Number(draft.price_mc);
  const isPriceValid = Number.isFinite(numericPrice) && numericPrice > 0;
  const canSave = trimmedName && isPriceValid && !actionPending;

  return (
    <div className="card nested">
      <div className="card-header">
        <div>
          <strong>{item.name}</strong>
          <p className="muted">{item.is_active ? "Active item" : "Inactive item"}</p>
        </div>
        <AmountDisplay value={item.price_mc} />
      </div>

      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <label>
          <span>Item name</span>
          <input
            value={draft.name}
            onChange={(event) => onDraftChange("name", event.target.value)}
            placeholder="Jollof Rice"
            required
          />
        </label>

        <label>
          <span>Description</span>
          <input
            value={draft.description}
            onChange={(event) => onDraftChange("description", event.target.value)}
            placeholder="Simple meal description"
          />
        </label>

        <label>
          <span>Price (GHS / Meal Credits)</span>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={draft.price_mc}
            onChange={(event) => onDraftChange("price_mc", event.target.value)}
            required
          />
        </label>

        {!trimmedName ? <p className="muted">Name is required.</p> : null}
        {trimmedName && !isPriceValid ? <p className="muted">Price must be greater than zero.</p> : null}

        <div className="actions">
          <button type="submit" disabled={!canSave}>
            {actionPending ? "Saving..." : "Save changes"}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={onToggle}
            disabled={actionPending}
          >
            {item.is_active ? "Mark inactive" : "Mark active"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function VendorDashboard({
  approvalStatus,
  approvalNote,
  isApproved,
  orders,
  onTransition,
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
  const scheduledOrders = visibleOrders.filter((order) => isOrderScheduledLater(order));
  const activeOrders = visibleOrders.filter((order) => !isOrderScheduledLater(order) && !["delivered", "cancelled", "rejected"].includes(order.status));
  const [drafts, setDrafts] = useState(() => getInitialDrafts(menuItems));

  useEffect(() => {
    setDrafts(getInitialDrafts(menuItems));
  }, [menuItems]);

  const activeMenuItems = menuItems.filter((item) => item.is_active);
  const inactiveMenuItems = menuItems.filter((item) => !item.is_active);
  const createPriceValid = Number(menuForm.price_mc) > 0;
  const kitchenOrders = activeOrders.filter((order) => ["placed", "accepted", "preparing"].includes(order.status));
  const pickupOrders = activeOrders.filter((order) => ["ready_for_pickup", "rider_assigned"].includes(order.status));
  const deliveryOrders = activeOrders.filter((order) => ["picked_up", "in_transit", "delivery_failed"].includes(order.status));
  const actionOrders = kitchenOrders;
  const statusLabel = approvalStatus === "rejected" ? "rejected" : approvalStatus === "approved" ? "approved" : "pending";
  const statusMessage = approvalStatus === "rejected"
    ? (approvalNote || "Your vendor profile was rejected. Contact support or admin for review.")
    : approvalStatus === "approved"
      ? "Your vendor account is approved."
      : "Your vendor profile is pending approval. Orders will start once approved.";

  return (
    <section className="grid-role">
      <article className="card hero-card full-width">
        <p className="eyebrow">Vendor console</p>
        <div className="section-heading">
          <div>
            <h1>{actionOrders.length}</h1>
            <p className="muted">orders need action now</p>
          </div>
          <div className="pill-row">
            <span className="pill">{statusLabel}</span>
            <span className="pill">{scheduledOrders.length} scheduled</span>
            <span className="pill">{activeMenuItems.length} active items</span>
          </div>
        </div>
        <div className="order-flow">
          <span><ReceiptText size={14} strokeWidth={1.9} />Accept</span>
          <span><UtensilsCrossed size={14} strokeWidth={1.9} />Prepare</span>
          <span><Store size={14} strokeWidth={1.9} />Ready</span>
        </div>
      </article>

      {!isApproved ? (
        <article className="card full-width">
          <div className="section-heading">
            <div>
              <p className="eyebrow-label">Approval</p>
              <h2>Vendor approval {statusLabel}</h2>
            </div>
          </div>
          <p className={approvalStatus === "rejected" ? "message error" : "message info"}>
            {statusMessage}
          </p>
        </article>
      ) : null}

      {isApproved ? (
        <article className="card full-width">
        <div className="section-heading">
          <div>
            <p className="eyebrow-label">Orders</p>
            <h2>Vendor orders</h2>
          </div>
          <ReceiptText size={18} strokeWidth={1.9} className="section-icon" />
        </div>
        {visibleOrders.length === 0 ? (
          <p className="muted">No vendor orders yet. New student orders will appear here automatically.</p>
        ) : (
          <div className="stack">
            <div>
              <strong>Kitchen queue ({kitchenOrders.length})</strong>
              {kitchenOrders.length === 0 ? (
                <p className="muted">No kitchen orders right now. Check rider pickup below or wait for a new order.</p>
              ) : (
                <div className="list cards">
                  {kitchenOrders.map((order) => (
                    <div className="card nested" key={order.id}>
                      <div className="card-header">
                        <div>
                          <strong>{order.status}</strong>
                          <p className="muted">{displayOrderCode(order)}</p>
                          {order.scheduled_for ? <p className="muted">Scheduled for {formatDateTime(order.scheduled_for)}</p> : null}
                        </div>
                        <AmountDisplay value={order.total_amount_mc} />
                      </div>

                      <p className="muted">{nextVendorStep(order)}</p>
                      <p className="muted">{vendorStatusHint(order)}</p>
                      <div className="detail-list compact">
                        <div className="detail-row">
                          <span>Order code</span>
                          <strong>{displayOrderCode(order)}</strong>
                        </div>
                        <div className="detail-row">
                          <span>Customer</span>
                          <strong>{customerLabel(order)}</strong>
                        </div>
                        {order.delivery_location ? (
                          <div className="detail-row">
                            <span>Delivery</span>
                            <strong>{order.delivery_location}</strong>
                          </div>
                        ) : null}
                        <div className="detail-row">
                          <span>Total</span>
                          <strong>GHS {formatAmount(order.total_amount_mc)}</strong>
                        </div>
                      </div>
                      {order.order_items?.length ? (
                        <div className="compact-list">
                          {order.order_items.map((item) => (
                            <div className="compact-row" key={item.id}>
                              <span>{item.item_name} x {item.quantity}</span>
                              <strong>GHS {formatAmount(item.line_total_mc)}</strong>
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {order.needs_admin_attention ? (
                        <p className="message info">
                          Order issue: {order.admin_attention_note || "This order has been flagged for admin attention."}
                        </p>
                      ) : null}

                      <div className="actions">
                        {order.status === "placed" ? (
                          <button onClick={() => onTransition(order.id, "accepted")} disabled={actionPending}>
                            Accept order
                          </button>
                        ) : null}

                        {order.status === "accepted" ? (
                          <button onClick={() => onTransition(order.id, "preparing")} disabled={actionPending}>
                            Mark preparing
                          </button>
                        ) : null}

                        {order.status === "preparing" ? (
                          <button onClick={() => onTransition(order.id, "ready_for_pickup")} disabled={actionPending}>
                            Mark ready to get riders
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <strong>Awaiting rider pickup ({pickupOrders.length})</strong>
              {pickupOrders.length === 0 ? (
                <p className="muted">No ready orders are waiting for rider pickup.</p>
              ) : (
                <div className="list cards">
                  {pickupOrders.map((order) => (
                    <div className="card nested" key={order.id}>
                      <div className="card-header">
                        <div>
                          <strong>{order.status}</strong>
                          <p className="muted">{displayOrderCode(order)}</p>
                        </div>
                        <AmountDisplay value={order.total_amount_mc} />
                      </div>
                      <p className="muted">{vendorStatusHint(order)}</p>
                      <div className="detail-list compact">
                        <div className="detail-row">
                          <span>Order code</span>
                          <strong>{displayOrderCode(order)}</strong>
                        </div>
                        <div className="detail-row">
                          <span>Customer</span>
                          <strong>{customerLabel(order)}</strong>
                        </div>
                        <div className="detail-row">
                          <span>Assigned rider</span>
                          <strong>{riderLabel(order)}</strong>
                        </div>
                        {order.delivery_location ? (
                          <div className="detail-row">
                            <span>Delivery</span>
                            <strong>{order.delivery_location}</strong>
                          </div>
                        ) : null}
                      </div>
                      {order.order_items?.length ? (
                        <div className="compact-list">
                          {order.order_items.map((item) => (
                            <div className="compact-row" key={item.id}>
                              <span>{item.item_name} x {item.quantity}</span>
                              <strong>GHS {formatAmount(item.line_total_mc)}</strong>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <strong>Out for delivery ({deliveryOrders.length})</strong>
              {deliveryOrders.length === 0 ? (
                <p className="muted">No rider handoffs are in delivery right now.</p>
              ) : (
                <div className="list cards">
                  {deliveryOrders.map((order) => (
                    <div className="card nested" key={order.id}>
                      <div className="card-header">
                        <div>
                          <strong>{order.status}</strong>
                          <p className="muted">{displayOrderCode(order)}</p>
                        </div>
                        <AmountDisplay value={order.total_amount_mc} />
                      </div>
                      <p className="muted">{vendorStatusHint(order)}</p>
                      <div className="detail-list compact">
                        <div className="detail-row">
                          <span>Order code</span>
                          <strong>{displayOrderCode(order)}</strong>
                        </div>
                        <div className="detail-row">
                          <span>Customer</span>
                          <strong>{customerLabel(order)}</strong>
                        </div>
                        <div className="detail-row">
                          <span>Assigned rider</span>
                          <strong>{riderLabel(order)}</strong>
                        </div>
                        {order.delivery_location ? (
                          <div className="detail-row">
                            <span>Delivery</span>
                            <strong>{order.delivery_location}</strong>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <strong>Scheduled for later ({scheduledOrders.length})</strong>
              {scheduledOrders.length === 0 ? (
                <p className="muted">No scheduled orders yet. Future orders will stay here until their scheduled time arrives.</p>
              ) : (
                <div className="list cards">
                  {scheduledOrders.map((order) => (
                    <div className="card nested" key={order.id}>
                      <div className="card-header">
                        <div>
                          <strong>{order.status}</strong>
                          <p className="muted">{displayOrderCode(order)}</p>
                        </div>
                        <AmountDisplay value={order.total_amount_mc} />
                      </div>
                      <p className="muted">Scheduled for {formatDateTime(order.scheduled_for)}.</p>
                      {order.delivery_location ? <p className="muted">Delivery: {order.delivery_location}</p> : null}
                      <p className="muted">This order stays locked until its scheduled time arrives.</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        </article>
      ) : null}

      <article className="card">
        <div className="section-heading">
          <div>
            <p className="eyebrow-label">Menu</p>
            <h2>Add menu item</h2>
          </div>
          <UtensilsCrossed size={18} strokeWidth={1.9} className="section-icon" />
        </div>
        {actionPending ? <p className="muted">Saving menu changes...</p> : null}
        {status?.message ? (
          <p className={`message ${status.type ?? "info"}`}>{status.message}</p>
        ) : null}
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            onCreateMenuItem();
          }}
        >
          <label>
            <span>Item name</span>
            <input
              value={menuForm.name}
              onChange={(event) => onMenuFormChange("name", event.target.value)}
              placeholder="Jollof Rice"
              required
            />
          </label>

          <label>
            <span>Description</span>
            <input
              value={menuForm.description}
              onChange={(event) => onMenuFormChange("description", event.target.value)}
              placeholder="Simple meal description"
            />
          </label>

          <label>
            <span>Price (GHS / Meal Credits)</span>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={menuForm.price_mc}
              onChange={(event) => onMenuFormChange("price_mc", event.target.value)}
              required
            />
          </label>

          <button type="submit" disabled={actionPending || !menuForm.name.trim() || !createPriceValid}>
            {actionPending ? "Saving..." : "Add menu item"}
          </button>
          {!menuForm.name.trim() ? <p className="muted">Name is required.</p> : null}
          {menuForm.name.trim() && !createPriceValid ? <p className="muted">Price must be greater than zero.</p> : null}
        </form>
      </article>

      <article className="card full-width">
        <div className="section-heading">
          <div>
            <p className="eyebrow-label">Catalog</p>
            <h2>Current vendor menu</h2>
          </div>
          <Store size={18} strokeWidth={1.9} className="section-icon" />
        </div>
        <p className="muted">Keep active items visible to students. Mark items inactive instead of deleting them when they are unavailable.</p>
        {actionPending ? <p className="muted">Updating vendor menu...</p> : null}
        {menuItems.length === 0 ? (
          <p className="muted">Add your first menu item.</p>
        ) : (
          <div className="stack">
            <div>
              <strong>Active items ({activeMenuItems.length})</strong>
              {activeMenuItems.length === 0 ? (
                <p className="muted">No active items right now. Mark an item active to make it visible to students.</p>
              ) : (
                <div className="list cards">
                  {activeMenuItems.map((item) => (
                    <MenuItemEditor
                      key={item.id}
                      item={item}
                      draft={drafts[item.id] ?? { name: item.name, description: item.description ?? "", price_mc: String(item.price_mc ?? "") }}
                      onDraftChange={(field, value) => {
                        setDrafts((current) => ({
                          ...current,
                          [item.id]: {
                            ...(current[item.id] ?? { name: item.name, description: item.description ?? "", price_mc: String(item.price_mc ?? "") }),
                            [field]: value,
                          },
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
                <p className="muted">No inactive items right now. Items you pause later will appear here.</p>
              ) : (
                <div className="list cards">
                  {inactiveMenuItems.map((item) => (
                    <MenuItemEditor
                      key={item.id}
                      item={item}
                      draft={drafts[item.id] ?? { name: item.name, description: item.description ?? "", price_mc: String(item.price_mc ?? "") }}
                      onDraftChange={(field, value) => {
                        setDrafts((current) => ({
                          ...current,
                          [item.id]: {
                            ...(current[item.id] ?? { name: item.name, description: item.description ?? "", price_mc: String(item.price_mc ?? "") }),
                            [field]: value,
                          },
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
