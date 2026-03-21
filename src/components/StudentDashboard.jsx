import { CreditCard, ReceiptText, ShoppingBag, WalletMinimal } from "lucide-react";

function formatAmount(value) {
  return Number(value ?? 0).toFixed(2);
}

function AmountDisplay({ value, label }) {
  return (
    <span>
      GHS {formatAmount(value)}
      <br />
      <span className="muted">
        ({formatAmount(value)} Meal Credits{label ? ` ${label}` : ""})
      </span>
    </span>
  );
}

function reservationHint(order) {
  if (!order) {
    return "When you place an order, ChopBox moves the matching GHS value from available balance into reserved balance, with Meal Credits tracked underneath.";
  }

  if (order.status === "cancelled" || order.status === "rejected") {
    return "This order ended without success, so its reserved balance should have been released back to your available balance.";
  }

  if (order.status === "delivered") {
    return "This order was delivered, so the reserved amount should have been captured from your wallet.";
  }

  return "This order is still active, so its total should remain reserved until delivery or cancellation.";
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

function isScheduledOrderLocked(order) {
  return order?.status === "placed"
    && Boolean(order?.scheduled_for)
    && new Date(order.scheduled_for).getTime() > Date.now();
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

function topupStatusLabel(request) {
  if (request.status === "succeeded") return "completed";
  if (request.status === "failed" && request.metadata?.expired) return "expired";
  return request.status;
}

function topupChannelLabel(request) {
  if (request.metadata?.paystack_topup) {
    return "Paystack top-up";
  }

  return "Wallet credit";
}

function topupStatusHint(request) {
  if (request.status === "succeeded") {
    return "Credits were added to your wallet.";
  }

  if (request.status === "failed" && request.metadata?.expired) {
    return "Checkout was not completed in time, so this attempt was closed without charging your wallet.";
  }

  if (request.status === "pending" && request.metadata?.paystack_topup) {
    return "Waiting for Paystack confirmation. Your balance will only change after verification succeeds.";
  }

  if (request.status === "failed") {
    return "This top-up did not complete. No Meal Credits were added.";
  }

  return "Top-up request recorded.";
}

function shortOrderId(orderId) {
  if (!orderId) return "";
  return String(orderId).replace(/-/g, "").slice(0, 8).toUpperCase();
}

function studentOrderStatusHint(order) {
  if (!order) return "Your latest order and live updates appear here.";
  if (order.status === "placed") return order.scheduled_for ? "Your order is scheduled and waiting for its time window." : "Your order is waiting for the vendor to accept it.";
  if (order.status === "accepted") return "The vendor accepted your order and should start preparing it soon.";
  if (order.status === "preparing") return "The vendor is preparing your meal now.";
  if (order.status === "ready_for_pickup") return "Your meal is ready. Riders can now claim the delivery.";
  if (order.status === "rider_assigned") return "A rider has claimed your order and should head to the vendor.";
  if (order.status === "picked_up") return "Your rider has picked up the order and is about to start delivery.";
  if (order.status === "in_transit") return "Your rider is on the way. Keep your delivery PIN ready for handoff.";
  if (order.status === "delivered") return "Delivery is complete and your reserved credits were captured.";
  if (order.status === "cancelled") return "This order was cancelled and any releasable reserved credits should be returned.";
  if (order.status === "rejected") return "The vendor rejected this order, so it is closed.";
  if (order.status === "delivery_failed") return "Delivery failed and this order may need admin follow-up.";
  return "Check this card for the latest order progress.";
}

export default function StudentDashboard({
  wallet,
  orders,
  topupRequests,
  topupAmountGhs,
  vendors,
  menuItems,
  cart,
  vendorProfileId,
  deliveryFeeMc,
  availableBalanceMc,
  insufficientBalance,
  scheduledLeadTimeMinutes,
  scheduleMode,
  scheduledFor,
  onScheduleModeChange,
  onScheduledForChange,
  onVendorChange,
  onQuantityChange,
  onPlaceOrder,
  onCancelScheduledOrder,
  onTopupAmountChange,
  onRequestTopup,
  actionPending,
}) {
  const currentOrder = orders[0] ?? null;
  const subtotalMc = menuItems.reduce((sum, item) => sum + (item.price_mc * (cart[item.id] ?? 0)), 0);
  const totalAmountMc = subtotalMc + (subtotalMc > 0 ? deliveryFeeMc : 0);
  const minimumScheduledValue = getMinimumScheduledValue(scheduledLeadTimeMinutes);
  const currentOrderCanCancel = isScheduledOrderLocked(currentOrder);
  const currentOrderHasActiveDeliveryPin = hasActiveDeliveryPin(currentOrder);
  const reservationOrders = orders.filter((order) => isOrderHoldingReservation(order));
  const hasInvisibleReservedBalance = Number(wallet?.reserved_balance_mc ?? 0) > 0 && reservationOrders.length === 0;

  return (
    <section className="grid-role">
      <article className="card hero-card full-width">
        <p className="eyebrow">Student wallet</p>
        <div className="section-heading">
          <div className="metric">
            <strong>GHS {formatAmount(wallet?.available_balance_mc)}</strong>
            <span>{formatAmount(wallet?.available_balance_mc)} Meal Credits ready to spend</span>
          </div>
          <div className="pill-row">
            <span className="pill">Reserved GHS {formatAmount(wallet?.reserved_balance_mc)}</span>
            <span className="pill">{currentOrder ? "Live order updates" : "Order when ready"}</span>
          </div>
        </div>
        <p className="muted">Top up, order food, and track delivery from one place.</p>
        <div className="hero-actions">
          <button
            type="button"
            onClick={onRequestTopup}
            disabled={actionPending || !Number.isInteger(Number(topupAmountGhs)) || Number(topupAmountGhs) <= 0}
          >
            <CreditCard size={16} strokeWidth={1.9} />
            {actionPending ? "Redirecting..." : "Top Up"}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={onPlaceOrder}
            disabled={actionPending || !vendorProfileId || subtotalMc <= 0 || insufficientBalance}
          >
            <ShoppingBag size={16} strokeWidth={1.9} />
            Order Food
          </button>
        </div>
      </article>

      <article className="card">
        <div className="section-heading">
          <div>
            <p className="eyebrow-label">Wallet</p>
            <h2>Meal Credits</h2>
          </div>
          <WalletMinimal size={18} strokeWidth={1.9} className="section-icon" />
        </div>
        <div className="split-grid">
          <div className="surface-strip">
            <span className="eyebrow-label">Available</span>
            <div className="number-block">
              <strong>GHS {formatAmount(wallet?.available_balance_mc)}</strong>
              <span className="muted">{formatAmount(wallet?.available_balance_mc)} Meal Credits</span>
            </div>
          </div>
          <div className="surface-strip">
            <span className="eyebrow-label">Reserved</span>
            <div className="number-block">
              <strong>GHS {formatAmount(wallet?.reserved_balance_mc)}</strong>
              <span className="muted">{formatAmount(wallet?.reserved_balance_mc)} Meal Credits</span>
            </div>
          </div>
        </div>
        <p className="muted">{reservationHint(currentOrder)}</p>
        <p className="muted">Available balance is ready to spend now. Reserved balance is already tied to active orders below and cannot be spent twice.</p>
        <div className="stack">
          <div className="section-heading">
            <div>
              <p className="eyebrow-label">Reserve detail</p>
              <h3>Active holds</h3>
            </div>
          </div>
          {reservationOrders.length ? (
            <div className="list">
              {reservationOrders.map((order) => (
                <div className="list-row" key={order.id}>
                  <div>
                    <strong>Order #{shortOrderId(order.id)}</strong>
                    <p className="muted">Status: {order.status}</p>
                  </div>
                  <AmountDisplay value={order.total_amount_mc} label="reserved" />
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No active reservations right now.</p>
          )}
          {reservationOrders.length ? (
            <p className="muted">The reserved total above should match the active order amounts listed here.</p>
          ) : null}
          {hasInvisibleReservedBalance ? (
            <p className="message info">
              Some credits are still reserved, but no active order is visible here. Refresh the app or contact admin if this does not clear.
            </p>
          ) : null}
        </div>
        <div className="stack">
          <label>
            <span>Top up amount (GHS)</span>
            <input
              type="number"
              min="1"
              step="1"
              value={topupAmountGhs}
              onChange={(event) => onTopupAmountChange(event.target.value)}
              disabled={actionPending}
            />
          </label>
          <button type="button" className="cta-wide" onClick={onRequestTopup} disabled={actionPending || !Number.isInteger(Number(topupAmountGhs)) || Number(topupAmountGhs) <= 0}>
            {actionPending ? "Redirecting..." : "Top Up with Paystack"}
          </button>
          <p className="muted">You will go to Paystack, pay securely, then return here to see your updated balance.</p>
          {topupRequests.length ? (
            <div className="list">
              {topupRequests.slice(0, 5).map((request) => (
                <div className="list-row" key={request.id}>
                  <div>
                    <strong>{topupStatusLabel(request)}</strong>
                    <p className="muted">
                      {topupChannelLabel(request)} - {formatDateTime(request.created_at)}
                    </p>
                    <p className="muted">{topupStatusHint(request)}</p>
                  </div>
                  <AmountDisplay value={request.credits_issued_mc} label={request.status === "succeeded" ? "added" : "requested"} />
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No top-ups yet. Add Meal Credits here before placing your first order.</p>
          )}
        </div>
      </article>

      <article className="card">
        <div className="section-heading">
          <div>
            <p className="eyebrow-label">Discover</p>
            <h2>Browse menu</h2>
          </div>
        </div>
        <div className="stack">
          <label>
            <span>Vendor</span>
            <select
              value={vendorProfileId}
              onChange={(event) => onVendorChange(event.target.value)}
              required
            >
              <option value="">Select a vendor</option>
              {vendors.map((vendor) => (
                <option key={vendor.id} value={vendor.id}>
                  {vendor.full_name || `Vendor ${vendor.id.slice(0, 8)}`}
                </option>
              ))}
            </select>
          </label>

          {!vendorProfileId ? (
            <p className="muted">Choose a vendor to start building your order.</p>
          ) : menuItems.length === 0 ? (
            <p className="muted">This vendor has no active menu items right now. Try another vendor.</p>
          ) : (
            <div className="list">
              {menuItems.map((item) => (
                <div className="menu-item-row" key={item.id}>
                  <div className="menu-item-info">
                    <strong>{item.name}</strong>
                    {item.description ? <p className="muted">{item.description}</p> : null}
                  </div>

                  <div className="menu-item-actions">
                    <div className="menu-item-price">
                      <AmountDisplay value={item.price_mc} />
                    </div>
                    <div className="quantity-row">
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => onQuantityChange(item.id, Math.max(0, (cart[item.id] ?? 0) - 1))}
                        disabled={actionPending || (cart[item.id] ?? 0) === 0}
                      >
                        -
                      </button>
                      <span className="quantity-value">{cart[item.id] ?? 0}</span>
                      <button
                        type="button"
                        onClick={() => onQuantityChange(item.id, (cart[item.id] ?? 0) + 1)}
                        disabled={actionPending}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </article>

      <article className="card">
        <div className="section-heading">
          <div>
            <p className="eyebrow-label">Checkout</p>
            <h2>Order summary</h2>
          </div>
          <ReceiptText size={18} strokeWidth={1.9} className="section-icon" />
        </div>
        <div className="stack">
          <div className="pill-row">
            <span className="pill">Items {selectedItemCount(cart)}</span>
            <span className="pill">Delivery GHS {formatAmount(subtotalMc > 0 ? deliveryFeeMc : 0)}</span>
          </div>
          <p className="muted">
            Subtotal: <AmountDisplay value={subtotalMc} />
          </p>
          <p>
            <strong>Total to reserve now: GHS {formatAmount(totalAmountMc)}</strong>
            <br />
            <span className="muted">({formatAmount(totalAmountMc)} Meal Credits will be used)</span>
          </p>

          <div className="stack">
            <strong>Timing</strong>
            <label>
              <input
                type="radio"
                name="order-timing"
                checked={scheduleMode === "now"}
                onChange={() => onScheduleModeChange("now")}
                disabled={actionPending}
              />
              {" "}Order now
            </label>
            <label>
              <input
                type="radio"
                name="order-timing"
                checked={scheduleMode === "later"}
                onChange={() => onScheduleModeChange("later")}
                disabled={actionPending}
              />
              {" "}Schedule for later
            </label>
            {scheduleMode === "later" ? (
              <label>
                <span>Scheduled time</span>
                <input
                  type="datetime-local"
                  value={toDatetimeLocalValue(scheduledFor)}
                  onChange={(event) => onScheduledForChange(event.target.value)}
                  min={minimumScheduledValue}
                  disabled={actionPending}
                />
              </label>
            ) : null}
            {scheduleMode === "later" ? (
              <p className="muted">
                Scheduled orders must be at least {scheduledLeadTimeMinutes} minutes from now.
              </p>
            ) : null}
          </div>

          {insufficientBalance ? (
            <p className="muted">
              Insufficient Meal Credits. Available: GHS {formatAmount(availableBalanceMc)}. Order total: GHS {formatAmount(totalAmountMc)}. Top up to order.
            </p>
          ) : null}

          <button
            type="button"
            className="cta-wide"
            onClick={onPlaceOrder}
            disabled={actionPending || !vendorProfileId || subtotalMc <= 0 || insufficientBalance}
          >
            {actionPending ? "Placing..." : insufficientBalance ? "Top Up to Order" : "Place Order"}
          </button>
        </div>
      </article>

      <article className="card">
        <div className="section-heading">
          <div>
            <p className="eyebrow-label">Live order</p>
            <h2>Current order</h2>
          </div>
        </div>
        {currentOrder ? (
          <div className="stack">
            <div className="surface-strip">
              <h3 className="accent-text">{currentOrder.status}</h3>
              <p className="muted">{studentOrderStatusHint(currentOrder)}</p>
            </div>
            {currentOrder.needs_admin_attention ? (
              <p className="message info">
                Order issue: {currentOrder.admin_attention_note || "This order has been flagged for admin attention."}
              </p>
            ) : null}
            {!currentOrder.needs_admin_attention && currentOrder.status === "ready_for_pickup" ? (
              <p className="muted">No rider has accepted your order yet. It will stay visible in the rider marketplace until claimed.</p>
            ) : null}
            {currentOrder.scheduled_for ? <p><strong>Scheduled for:</strong> {formatDateTime(currentOrder.scheduled_for)}</p> : null}
            <p><strong>Subtotal:</strong> <AmountDisplay value={currentOrder.subtotal_mc} /></p>
            <p><strong>Total:</strong> <AmountDisplay value={currentOrder.total_amount_mc} label="will be used" /></p>
            <p className="muted">Order #{shortOrderId(currentOrder.id)}</p>
            {currentOrderCanCancel ? (
              <p className="muted">You can still cancel this scheduled order now. Reserved credits will be released.</p>
            ) : null}
            {currentOrder.scheduled_for && !currentOrderCanCancel ? (
              <p className="muted">This scheduled order can no longer be cancelled here because it is now actionable or already being processed.</p>
            ) : null}
            {!currentOrder.scheduled_for && ["placed", "accepted", "preparing", "ready_for_pickup", "rider_assigned", "picked_up", "in_transit"].includes(currentOrder.status) ? (
              <p className="muted">This active order cannot be cancelled from the student side at this stage.</p>
            ) : null}
            {currentOrderHasActiveDeliveryPin ? (
              <div className="card">
                <h3>Delivery PIN</h3>
                <p>
                  <strong>{currentOrder.delivery_pin_plaintext}</strong>
                </p>
                <p className="muted">Give this code to your rider to confirm delivery.</p>
                <p className="muted">Valid until {formatDateTime(currentOrder.delivery_pin_expires_at)}.</p>
              </div>
            ) : null}
            {currentOrder.order_items?.length ? (
              <div className="list">
                {currentOrder.order_items.map((item) => (
                  <div className="list-row" key={item.id}>
                    <span>{item.item_name} x {item.quantity}</span>
                    <AmountDisplay value={item.line_total_mc} />
                  </div>
                ))}
              </div>
            ) : null}
            {currentOrderCanCancel ? (
              <button
                type="button"
                className="secondary"
                onClick={() => onCancelScheduledOrder(currentOrder.id)}
                disabled={actionPending}
              >
                Cancel scheduled order
              </button>
            ) : null}
          </div>
        ) : (
          <p className="muted">No current order yet. Choose a vendor, add items, and place an order to see live updates here.</p>
        )}
      </article>

      <article className="card full-width">
        <div className="section-heading">
          <div>
            <p className="eyebrow-label">History</p>
            <h2>Past orders</h2>
          </div>
        </div>
        {orders.length === 0 ? (
          <p className="muted">You have not placed an order yet. Your completed and active orders will appear here.</p>
        ) : (
          <div className="list">
            {orders.map((order) => (
              <div className="list-row" key={order.id}>
                <div>
                  <strong>{order.status}</strong>
                  <p className="muted">Order #{shortOrderId(order.id)}</p>
                  {order.scheduled_for ? <p className="muted">Scheduled for {formatDateTime(order.scheduled_for)}</p> : null}
                </div>
                <AmountDisplay value={order.total_amount_mc} />
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}
