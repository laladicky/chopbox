import { useState } from "react";
import { Bike, HandCoins, WalletMinimal } from "lucide-react";

function formatAmount(value) {
  return Number(value ?? 0).toFixed(2);
}

function AmountDisplay({ value, detail }) {
  return (
    <span>
      GHS {formatAmount(value)}
      <br />
      <span className="muted">({formatAmount(value)} Meal Credits{detail ? ` ${detail}` : ""})</span>
    </span>
  );
}

function formatTime(value) {
  if (!value) return "n/a";
  return new Date(value).toLocaleTimeString();
}

function formatDateTime(value) {
  if (!value) return "n/a";
  return new Date(value).toLocaleString();
}

function sortRiderOrders(orders) {
  const rank = {
    rider_assigned: 0,
    picked_up: 1,
    in_transit: 2,
    delivery_failed: 3,
    delivered: 4,
    cancelled: 5,
    rejected: 6,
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

function sortAvailableJobs(orders) {
  return [...orders].sort((left, right) => {
    const leftTime = new Date(left.ready_at ?? left.placed_at ?? 0).getTime();
    const rightTime = new Date(right.ready_at ?? right.placed_at ?? 0).getTime();
    return rightTime - leftTime;
  });
}

function nextRiderStep(order) {
  if (order.status === "rider_assigned") return "Pick up the order from the vendor first.";
  if (order.status === "picked_up") return "Start delivery and generate the delivery PIN step.";
  if (order.status === "in_transit") return "Enter the correct delivery PIN to finish the order.";
  if (order.status === "delivery_failed") return "Delivery stopped. Wait for backend follow-up.";
  if (order.status === "delivered") return "This order is complete.";
  if (order.status === "cancelled" || order.status === "rejected") return "This order is closed.";
  return "No rider action is available.";
}

function riderStatusHint(order) {
  if (order.status === "rider_assigned") return "You won this job. Go to the vendor and collect the order.";
  if (order.status === "picked_up") return "Pickup is confirmed. Start delivery when you leave the vendor.";
  if (order.status === "in_transit") return "The order is on the way. Ask the student for the delivery PIN at handoff.";
  if (order.status === "delivery_failed") return "Delivery failed. Wait for admin guidance before retrying anything.";
  if (order.status === "delivered") return "Delivery is complete. Earnings should move through settlement next.";
  if (order.status === "cancelled" || order.status === "rejected") return "This order is closed and needs no further rider action.";
  return "Follow the delivery steps in order.";
}

function getEarningsSummary(earnings) {
  return earnings.reduce((summary, row) => {
    const amount = Number(row.net_amount_mc ?? 0);
    const isCommittedToPayout = Array.isArray(row.payout_request_items) && row.payout_request_items.length > 0;

    if (row.settlement_status === "available" && !isCommittedToPayout) {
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

function payoutStatusLabel(status) {
  if (status === "requested") return "pending";
  return status ?? "unknown";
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

function earningsTimelineHint(earningsSummary, earnings) {
  if (earningsSummary.pending > 0) {
    return "Pending - released after review.";
  }

  const latestAvailable = earnings
    .filter((row) => row.settlement_status === "available" && row.available_at)
    .sort((left, right) => new Date(right.available_at).getTime() - new Date(left.available_at).getTime())[0];

  if (latestAvailable?.available_at) {
    return `Latest earnings became available on ${formatDateTime(latestAvailable.available_at)}.`;
  }

  if (earningsSummary.available > 0) {
    return "Available - ready for payout.";
  }

  return "Accept jobs to start earning.";
}

export default function RiderDashboard({
  verificationStatus,
  verificationNote,
  isVerified,
  isOnline,
  availableJobs,
  activeJobs,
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
  const sortedAvailableJobs = sortAvailableJobs(availableJobs);
  const visibleActiveJobs = sortRiderOrders(activeJobs);
  const earningsSummary = getEarningsSummary(earnings);
  const payoutShortfall = Math.max(0, payoutMinimumMc - earningsSummary.available);
  const isPayoutEligible = earningsSummary.available >= payoutMinimumMc;
  const statusLabel = verificationStatus === "rejected" ? "rejected" : verificationStatus === "approved" ? "approved" : "pending";
  const verificationMessage = verificationStatus === "rejected"
    ? (verificationNote || "Your rider verification was rejected. Contact admin for the next steps.")
    : verificationStatus === "approved"
      ? "Your rider account is verified."
      : "Your rider verification is pending. Job claiming unlocks after review.";

  return (
    <section className="grid-role">
      <article className="card hero-card full-width">
        <p className="eyebrow">Rider hub</p>
        <div className="section-heading">
          <div className="metric">
            <strong>GHS {formatAmount(earningsSummary.available)}</strong>
            <span>{formatAmount(earningsSummary.available)} Meal Credits available</span>
          </div>
          <div className="pill-row">
            <span className="pill">{statusLabel}</span>
            <span className="pill">{isOnline ? "online" : "offline"}</span>
            <span className="pill">{visibleActiveJobs.length} active jobs</span>
            <span className="pill">{sortedAvailableJobs.length} open jobs</span>
          </div>
        </div>
        <div className="order-flow">
          <span><Bike size={14} strokeWidth={1.9} />Accept Job</span>
          <span><Bike size={14} strokeWidth={1.9} />Complete Delivery</span>
          <span><HandCoins size={14} strokeWidth={1.9} />Request Payout</span>
        </div>
      </article>

      {!isVerified ? (
        <article className="card full-width">
          <div className="section-heading">
            <div>
              <p className="eyebrow-label">Verification</p>
              <h2>Verification {statusLabel}</h2>
            </div>
          </div>
          <p className={verificationStatus === "rejected" ? "message error" : "message info"}>
            {verificationMessage}
          </p>
        </article>
      ) : null}

      {isVerified ? (
        <article className="card full-width">
          <div className="section-heading">
            <div>
              <p className="eyebrow-label">Availability</p>
              <h2>{isOnline ? "You are online" : "You are offline"}</h2>
            </div>
          </div>
          <p className="muted">
            {isOnline ? "You can receive and claim jobs now." : "Go online to receive and claim jobs."}
          </p>
          <button type="button" onClick={onToggleOnline} disabled={actionPending}>
            {isOnline ? "Go offline" : "Go online"}
          </button>
        </article>
      ) : null}

      <article className="card full-width">
        <div className="section-heading">
          <div>
            <p className="eyebrow-label">Earnings</p>
            <h2>Rider earnings</h2>
          </div>
          <WalletMinimal size={18} strokeWidth={1.9} className="section-icon" />
        </div>
        <p className="muted">Released after review, usually within ~24 hours.</p>
        <p className="muted">{earningsTimelineHint(earningsSummary, earnings)}</p>
        <div className="list cards">
          <div className="card nested">
            <strong>Available Earnings</strong>
            <AmountDisplay value={earningsSummary.available} />
            {earningsSummary.available <= 0 ? (
              <p className="muted">No available earnings yet.</p>
            ) : null}
          </div>
          <div className="card nested">
            <strong>Pending Earnings</strong>
            <AmountDisplay value={earningsSummary.pending} />
            {earningsSummary.pending <= 0 ? (
              <p className="muted">No pending earnings right now.</p>
            ) : (
              <p className="muted">Pending - released after review.</p>
            )}
          </div>
          <div className="card nested">
            <strong>Payout eligibility</strong>
            <p className="muted">Minimum payout: GHS {formatAmount(payoutMinimumMc)} ({formatAmount(payoutMinimumMc)} Meal Credits)</p>
            {isPayoutEligible ? (
              <p className="message success">Eligible now. You can request a payout for your available earnings.</p>
            ) : (
              <p className="muted">
                Not eligible yet. You need GHS {formatAmount(payoutShortfall)} more in available earnings before you can request payout.
              </p>
            )}
            <button onClick={onRequestPayout} disabled={actionPending || !isPayoutEligible}>
              Request Payout
            </button>
          </div>
          <div className="card nested">
            <strong>Active Jobs: {visibleActiveJobs.length} / 5</strong>
            <p className="muted">You can claim up to five active jobs at a time.</p>
          </div>
        </div>
      </article>

      <article className="card full-width">
        <h2>Payout requests</h2>
        {payoutRequests.length === 0 ? (
          <p className="muted">No payout requests yet. Once you meet the minimum, request a payout here.</p>
        ) : (
          <div className="list cards">
            {payoutRequests.map((request) => (
              <div className="card nested" key={request.id}>
                <div className="card-header">
                  <div>
                    <strong>{payoutStatusLabel(request.status)}</strong>
                    <p className="muted">Request {request.id}</p>
                  </div>
                  <AmountDisplay value={request.total_amount_mc} />
                </div>
                <p className="muted">Submitted: {formatDateTime(request.requested_at)}</p>
                {request.approved_at ? <p className="muted">Approved: {formatDateTime(request.approved_at)}</p> : null}
                {request.paid_at ? <p className="muted">Paid: {formatDateTime(request.paid_at)}</p> : null}
                {request.rejected_at ? <p className="muted">Rejected: {formatDateTime(request.rejected_at)}</p> : null}
              </div>
            ))}
          </div>
        )}
      </article>

      {isVerified && isOnline ? (
        <article className="card full-width">
        <div className="section-heading">
          <div>
            <p className="eyebrow-label">Open work</p>
            <h2>Available jobs</h2>
          </div>
        </div>
        {sortedAvailableJobs.length === 0 ? (
          <p className="muted">No available jobs right now. Check back soon for new ready orders from vendors.</p>
        ) : (
          <div className="list cards">
            {sortedAvailableJobs.map((order) => (
              <div className="card nested" key={order.id}>
                <div className="card-header">
                  <div>
                    <strong>ready_for_pickup</strong>
                    <p className="muted">{displayOrderCode(order)}</p>
                  </div>
                  <AmountDisplay value={order.total_amount_mc} />
                </div>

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
                    <span>Vendor</span>
                    <strong>{vendorName(order)}</strong>
                  </div>
                  <div className="detail-row">
                    <span>Pickup</span>
                    <strong>{pickupLocation(order)}</strong>
                  </div>
                  {order.delivery_location ? (
                    <div className="detail-row">
                      <span>Dropoff</span>
                      <strong>{order.delivery_location}</strong>
                    </div>
                  ) : null}
                  <div className="detail-row">
                    <span>Ready</span>
                    <strong>{formatTime(order.ready_at)}</strong>
                  </div>
                </div>

                {order.order_items?.length ? (
                  <div className="list">
                    {order.order_items.map((item) => (
                      <div className="list-row" key={item.id}>
                        <span>{item.item_name} x {item.quantity}</span>
                        <AmountDisplay value={item.line_total_mc} />
                      </div>
                    ))}
                  </div>
                ) : null}

                <button onClick={() => onClaimJob(order.id)} disabled={actionPending || visibleActiveJobs.length >= 5}>
                  Claim job to earn
                </button>
                {visibleActiveJobs.length >= 5 ? (
                  <p className="muted">Job limit reached. Finish one active job before claiming another.</p>
                ) : null}
              </div>
            ))}
          </div>
        )}
        </article>
      ) : null}

      <article className="card full-width">
        <div className="section-heading">
          <div>
            <p className="eyebrow-label">In progress</p>
            <h2>My active jobs</h2>
          </div>
        </div>
        {visibleActiveJobs.length === 0 ? (
          <p className="muted">Check available jobs to start earning.</p>
        ) : (
          <div className="list cards">
            {visibleActiveJobs.map((order) => {
              const earning = findOrderEarning(earnings, order.id);
              const deliveryPinValue = (pins.entered[order.id] ?? pins.generated[order.id] ?? "").trim();

              return (
                <div className="card nested" key={order.id}>
                  <div className="card-header">
                    <div>
                      <strong>{order.status}</strong>
                      <p className="muted">{displayOrderCode(order)}</p>
                    </div>
                    <span>PIN expires: {formatTime(order.delivery_pin_expires_at)}</span>
                  </div>

                  <p className="muted">{nextRiderStep(order)}</p>
                  <p className="muted">{riderStatusHint(order)}</p>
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
                      <span>Vendor</span>
                      <strong>{vendorName(order)}</strong>
                    </div>
                    <div className="detail-row">
                      <span>Pickup</span>
                      <strong>{pickupLocation(order)}</strong>
                    </div>
                    {order.delivery_location ? (
                      <div className="detail-row">
                        <span>Dropoff</span>
                        <strong>{order.delivery_location}</strong>
                      </div>
                    ) : null}
                  </div>
                  {order.needs_admin_attention ? (
                    <p className="message info">
                      Order issue: {order.admin_attention_note || "This order has been flagged for admin attention."}
                    </p>
                  ) : null}
                  <p className="muted">Total: GHS {formatAmount(order.total_amount_mc)} ({formatAmount(order.total_amount_mc)} Meal Credits)</p>
                  <p className="muted">Delivery fee: GHS {formatAmount(order.delivery_fee_mc)} ({formatAmount(order.delivery_fee_mc)} Meal Credits)</p>
                  <p className="muted">
                    Earned: GHS {formatAmount(earning?.net_amount_mc ?? order.delivery_fee_mc ?? 0)}
                    <br />
                    ({formatAmount(earning?.net_amount_mc ?? order.delivery_fee_mc ?? 0)} Meal Credits)
                  </p>

                  <div className="actions">
                    {order.status === "rider_assigned" ? (
                      <>
                        <label className="stack pickup-code-field">
                          <span>Package code</span>
                          <input
                            type="text"
                            autoCapitalize="characters"
                            value={pickupCodes[order.id] ?? ""}
                            onChange={(event) => {
                              const nextValue = event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "");
                              setPickupCodes((current) => ({
                                ...current,
                                [order.id]: nextValue,
                              }));
                            }}
                            placeholder={displayOrderCode(order)}
                          />
                        </label>
                        <button
                          onClick={() => onConfirmPickup(order.id, pickupCodes[order.id] ?? "")}
                          disabled={actionPending || !String(pickupCodes[order.id] ?? "").trim()}
                        >
                          Confirm pickup
                        </button>
                      </>
                    ) : null}

                    {order.status === "picked_up" ? (
                      <button
                        onClick={() => onTransition(order.id, "in_transit")}
                        disabled={actionPending}
                      >
                        Start delivery
                      </button>
                    ) : null}
                  </div>

                  {pins.generated[order.id] ? (
                    <p className="message success">
                      Demo PIN: {pins.generated[order.id]}
                    </p>
                  ) : null}

                  {order.status === "in_transit" ? (
                    <div className="stack">
                      <label>
                        <span>Delivery PIN</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={pins.entered[order.id] ?? ""}
                          onChange={(event) => onPinChange(order.id, event.target.value)}
                          placeholder="Enter 6-digit PIN"
                        />
                      </label>

                      <button
                        onClick={() => onConfirmDelivery(order.id)}
                        disabled={actionPending || !deliveryPinValue}
                      >
                        Confirm delivery with PIN
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </article>
    </section>
  );
}
