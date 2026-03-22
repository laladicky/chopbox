function formatAmount(value) {
  return Number(value ?? 0).toFixed(2);
}

function AmountDisplay({ value, detail }) {
  return (
    <span>
      GHS {formatAmount(value)}
      <br />
      <span className="muted">
        ({formatAmount(value)} Meal Credits{detail ? ` ${detail}` : ""})
      </span>
    </span>
  );
}

function formatWhen(value) {
  if (!value) return "n/a";
  return new Date(value).toLocaleString();
}

function ShortId({ value }) {
  if (!value) {
    return <span className="muted">n/a</span>;
  }

  return <span>{String(value).slice(0, 8)}</span>;
}

function Section({ title, description, rows, renderRow }) {
  return (
    <article className="card">
      <h2>{title}</h2>
      <p className="muted">{description}</p>
      {rows.length === 0 ? (
        <p className="muted">No records yet.</p>
      ) : (
        <div className="list">
          {rows.map(renderRow)}
        </div>
      )}
    </article>
  );
}

const STUCK_THRESHOLDS_MINUTES = {
  placed: 15,
  accepted: 20,
  preparing: 30,
  ready_for_pickup: 20,
  rider_assigned: 20,
  picked_up: 45,
  in_transit: 45,
};

function minutesSince(value) {
  if (!value) return null;
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return null;
  return Math.floor((Date.now() - timestamp) / 60000);
}

function getStatusTimestamp(order) {
  if (order.status === "placed") return order.placed_at;
  if (order.status === "accepted" || order.status === "preparing") return order.accepted_at ?? order.placed_at;
  if (order.status === "ready_for_pickup" || order.status === "rider_assigned") return order.ready_at ?? order.accepted_at ?? order.placed_at;
  if (order.status === "picked_up" || order.status === "in_transit") return order.picked_up_at ?? order.ready_at ?? order.accepted_at ?? order.placed_at;
  return order.placed_at;
}

function getProblemReasons(order) {
  const reasons = [];
  const threshold = STUCK_THRESHOLDS_MINUTES[order.status];
  const statusTimestamp = getStatusTimestamp(order);
  const ageMinutes = minutesSince(statusTimestamp);

  if (threshold != null && ageMinutes != null && ageMinutes > threshold) {
    reasons.push(`Stuck in ${order.status} for ${ageMinutes} minutes.`);
  }

  if (order.scheduled_for && order.status === "placed" && new Date(order.scheduled_for).getTime() <= Date.now()) {
    reasons.push("Scheduled order is now past due.");
  }

  if (order.status === "delivery_failed") {
    reasons.push("Delivery failed and needs manual intervention.");
  }

  if (order.needs_admin_attention) {
    reasons.push(order.admin_attention_note || "Marked as needing attention.");
  }

  return reasons;
}

function canReleaseRiderClaim(order) {
  return order.status === "rider_assigned" && Boolean(order.rider_profile_id);
}

function canCancelOrder(order) {
  return ["placed", "accepted", "preparing", "ready_for_pickup", "rider_assigned", "delivery_failed"].includes(order.status);
}

function getOrderEarningsState(snapshot, orderId) {
  const vendorStatus = snapshot.vendorEarnings.find((row) => row.order_id === orderId)?.settlement_status ?? "none";
  const riderStatus = snapshot.riderEarnings.find((row) => row.order_id === orderId)?.settlement_status ?? "none";
  return `vendor: ${vendorStatus}, rider: ${riderStatus}`;
}

function canMarkEarningsAvailable(snapshot, order) {
  if (order.status !== "delivered") {
    return false;
  }

  return snapshot.vendorEarnings.some((row) => row.order_id === order.id && row.settlement_status === "pending")
    || snapshot.riderEarnings.some((row) => row.order_id === order.id && row.settlement_status === "pending");
}

export default function AdminDashboard({
  snapshot,
  onMarkEarningsAvailable,
  onApproveTopup,
  onRejectTopup,
  onFlagOrderAttention,
  onReleaseRiderClaim,
  onCancelOrder,
  onSetVendorApproval,
  onSetRiderVerification,
  actionPending,
}) {
  const problematicOrders = snapshot.latestOrders
    .map((order) => ({
      ...order,
      problemReasons: getProblemReasons(order),
    }))
    .filter((order) => order.problemReasons.length > 0);
  const vendorReviews = (snapshot.vendorApprovals ?? []).filter((row) => !row.is_approved);
  const riderReviews = (snapshot.riderVerifications ?? []).filter((row) => !row.is_verified);

  return (
    <section className="grid-role">
      <article className="card full-width">
        <h2>Admin ops visibility</h2>
        <p className="muted">
          This screen highlights orders that may be stuck and gives admins a few backend-controlled intervention tools.
        </p>
      </article>

      <Section
        title="Vendor approvals"
        description="Review vendors before they start receiving student orders."
        rows={vendorReviews}
        renderRow={(row) => (
          <div className="list-row" key={row.id}>
            <div>
              <strong>{row.business_name || row.full_name || "Vendor"}</strong>
              <p className="muted">{row.status} - {row.campus || "Campus not set"}</p>
              {row.phone ? <p className="muted">{row.phone}</p> : null}
              {row.review_note ? <p className="muted">{row.review_note}</p> : null}
            </div>
            <div className="stack compact-actions">
              <span>{formatWhen(row.created_at)}</span>
              <button
                onClick={() => onSetVendorApproval(row.id, true)}
                disabled={actionPending || row.is_approved}
              >
                {row.is_approved ? "Approved" : "Approve vendor"}
              </button>
              {!row.rejected_at ? (
                <button
                  className="secondary"
                  onClick={() => onSetVendorApproval(row.id, false)}
                  disabled={actionPending || !row.id}
                >
                  Reject vendor
                </button>
              ) : (
                <button
                  className="secondary"
                  onClick={() => onSetVendorApproval(row.id, true)}
                  disabled={actionPending}
                >
                  Approve instead
                </button>
              )}
            </div>
          </div>
        )}
      />

      <Section
        title="Rider verification"
        description="Review riders before they can go online or accept jobs."
        rows={riderReviews}
        renderRow={(row) => (
          <div className="list-row" key={row.id}>
            <div>
              <strong>{row.full_name || "Rider"}</strong>
              <p className="muted">{row.status} - {row.is_online ? "online" : "offline"} - {row.campus || "Campus not set"}</p>
              {row.phone ? <p className="muted">{row.phone}</p> : null}
              {row.review_note ? <p className="muted">{row.review_note}</p> : null}
            </div>
            <div className="stack compact-actions">
              <span>{formatWhen(row.created_at)}</span>
              <button
                onClick={() => onSetRiderVerification(row.id, true)}
                disabled={actionPending || row.is_verified}
              >
                {row.is_verified ? "Verified" : "Verify rider"}
              </button>
              {!row.rejected_at ? (
                <button
                  className="secondary"
                  onClick={() => onSetRiderVerification(row.id, false)}
                  disabled={actionPending || !row.id}
                >
                  Reject rider
                </button>
              ) : (
                <button
                  className="secondary"
                  onClick={() => onSetRiderVerification(row.id, true)}
                  disabled={actionPending}
                >
                  Verify instead
                </button>
              )}
            </div>
          </div>
        )}
      />

      <Section
        title="Needs attention"
        description="Potentially stuck, overdue, or manually flagged orders that may need an admin decision."
        rows={problematicOrders}
        renderRow={(row) => (
          <div className="list-row" key={row.id}>
            <div>
              <strong>{row.status}</strong>
              <p className="muted">Order <ShortId value={row.id} /> - placed {formatWhen(row.placed_at)}</p>
              {row.scheduled_for ? <p className="muted">Scheduled for {formatWhen(row.scheduled_for)}</p> : null}
              {row.problemReasons.map((reason) => (
                <p className="muted" key={`${row.id}-${reason}`}>{reason}</p>
              ))}
            </div>
            <div className="stack compact-actions">
              <AmountDisplay value={row.total_amount_mc} />
              <button
                onClick={() => onFlagOrderAttention(row.id, !row.needs_admin_attention)}
                disabled={actionPending}
              >
                {row.needs_admin_attention ? "Clear attention" : "Flag attention"}
              </button>
              {canReleaseRiderClaim(row) ? (
                <button
                  onClick={() => onReleaseRiderClaim(row.id)}
                  disabled={actionPending}
                >
                  Release rider claim
                </button>
              ) : null}
              {canCancelOrder(row) ? (
                <button
                  className="secondary"
                  onClick={() => onCancelOrder(row.id)}
                  disabled={actionPending}
                >
                  Cancel order
                </button>
              ) : null}
            </div>
          </div>
        )}
      />

      <Section
        title="Top-up requests"
        description="Manual wallet top-up requests waiting for admin review."
        rows={snapshot.manualTopupRequests}
        renderRow={(row) => (
          <div className="list-row" key={row.id}>
            <div>
              <strong>{row.status}</strong>
              <p className="muted">Request {row.id.slice(0, 8)} - user <ShortId value={row.profile_id} /></p>
              <p className="muted">Requested {formatWhen(row.created_at)}</p>
            </div>
            <div className="stack compact-actions">
              <AmountDisplay value={row.credits_issued_mc} detail="requested" />
              {row.status === "pending" ? (
                <button
                  onClick={() => onApproveTopup(row.id)}
                  disabled={actionPending}
                >
                  Approve top-up
                </button>
              ) : null}
              {row.status === "pending" ? (
                <button
                  className="secondary"
                  onClick={() => onRejectTopup(row.id)}
                  disabled={actionPending}
                >
                  Reject top-up
                </button>
              ) : null}
            </div>
          </div>
        )}
      />

      <Section
        title="Latest orders"
        description="Newest orders and their current status."
        rows={snapshot.latestOrders}
        renderRow={(row) => (
          <div className="list-row" key={row.id}>
            <div>
              <strong>{row.status}</strong>
              <p className="muted">Order <ShortId value={row.id} /> - placed {formatWhen(row.placed_at)}</p>
              {row.needs_admin_attention ? <p className="muted">Attention: {row.admin_attention_note || "Flagged for review"}</p> : null}
              <p className="muted">Earnings: {getOrderEarningsState(snapshot, row.id)}</p>
            </div>
            <div className="stack compact-actions">
              <AmountDisplay value={row.total_amount_mc} />
              {canMarkEarningsAvailable(snapshot, row) ? (
                <button
                  onClick={() => onMarkEarningsAvailable(row.id)}
                  disabled={actionPending}
                >
                  Mark earnings available
                </button>
              ) : null}
            </div>
          </div>
        )}
      />

      <Section
        title="Order events"
        description="Recent backend-written order timeline entries."
        rows={snapshot.orderEvents}
        renderRow={(row) => (
          <div className="list-row" key={row.id}>
            <div>
              <strong>{row.event_type}</strong>
              <p className="muted">
                Order <ShortId value={row.order_id} /> - {row.from_status ?? "start"} to {row.to_status ?? "n/a"} - actor <ShortId value={row.actor_profile_id} />
              </p>
            </div>
            <span>{formatWhen(row.created_at)}</span>
          </div>
        )}
      />

      <Section
        title="Wallet ledger"
        description="Recent Meal Credit movement across wallets."
        rows={snapshot.walletLedger}
        renderRow={(row) => (
          <div className="list-row" key={row.id}>
            <div>
              <strong>{row.entry_type}</strong>
              <p className="muted">Wallet <ShortId value={row.wallet_account_id} /> - order <ShortId value={row.order_id} /></p>
            </div>
            <AmountDisplay value={row.amount_mc} detail={`moved, ${formatAmount(row.available_delta_mc)} available delta`} />
          </div>
        )}
      />

      <Section
        title="Vendor earnings"
        description="Latest vendor earnings and settlement state."
        rows={snapshot.vendorEarnings}
        renderRow={(row) => (
          <div className="list-row" key={row.id}>
            <div>
              <strong>{row.settlement_status}</strong>
              <p className="muted">Order <ShortId value={row.order_id} /> - Vendor <ShortId value={row.vendor_profile_id} /></p>
            </div>
            <div className="stack compact-actions">
              <AmountDisplay value={row.net_amount_mc} />
              {row.settlement_status === "pending" ? (
                <button
                  onClick={() => onMarkEarningsAvailable(row.order_id)}
                  disabled={actionPending}
                >
                  Mark available
                </button>
              ) : null}
            </div>
          </div>
        )}
      />

      <Section
        title="Rider earnings"
        description="Latest rider earnings and settlement state."
        rows={snapshot.riderEarnings}
        renderRow={(row) => (
          <div className="list-row" key={row.id}>
            <div>
              <strong>{row.settlement_status}</strong>
              <p className="muted">Order <ShortId value={row.order_id} /> - Rider <ShortId value={row.rider_profile_id} /></p>
            </div>
            <div className="stack compact-actions">
              <AmountDisplay value={row.net_amount_mc} />
              {row.settlement_status === "pending" ? (
                <button
                  onClick={() => onMarkEarningsAvailable(row.order_id)}
                  disabled={actionPending}
                >
                  Mark available
                </button>
              ) : null}
            </div>
          </div>
        )}
      />

      <Section
        title="Payout requests"
        description="Latest payout requests and their current admin state."
        rows={snapshot.payoutRequests}
        renderRow={(row) => (
          <div className="list-row" key={row.id}>
            <div>
              <strong>{row.status}</strong>
              <p className="muted">{row.request_type} - Beneficiary <ShortId value={row.beneficiary_profile_id} /></p>
            </div>
            <AmountDisplay value={row.total_amount_mc} />
          </div>
        )}
      />

      <Section
        title="Admin audit log"
        description="Sensitive admin actions and overrides recorded for traceability."
        rows={snapshot.adminAuditLogs}
        renderRow={(row) => (
          <div className="list-row" key={row.id}>
            <div>
              <strong>{row.action}</strong>
              <p className="muted">{row.target_table} - target <ShortId value={row.target_id} /> - admin <ShortId value={row.actor_profile_id} /></p>
            </div>
            <span>{formatWhen(row.created_at)}</span>
          </div>
        )}
      />
    </section>
  );
}
