function sumBy(rows, getAmount) {
  const total = rows.reduce((sum, row) => sum + Number(getAmount(row) ?? 0), 0);
  return Math.round(total * 100) / 100;
}

// Mirrors get_available_payout_balance: each delivery's pay can be part cashed
// out, so what is ready is worked out per delivery from its cash-out items.
export function summarizeRiderEarnings(earnings, payouts) {
  const statusByPayoutId = new Map(payouts.map((payout) => [payout.id, payout.status]));
  const itemsWithStatus = (earning, statuses) => (earning.payout_request_items ?? [])
    .filter((item) => statuses.includes(statusByPayoutId.get(item.payout_request_id)));
  const earned = earnings.filter((earning) => earning.settlement_status !== "reversed");

  const available = sumBy(
    earned.filter((earning) => earning.settlement_status === "available"),
    (earning) => Math.max(
      Number(earning.net_amount_mc ?? 0)
        - sumBy(itemsWithStatus(earning, ["requested", "approved", "paid"]), (item) => item.amount_mc),
      0,
    ),
  );
  const cashingOut = sumBy(
    payouts.filter((payout) => ["requested", "approved"].includes(payout.status)),
    (payout) => payout.total_amount_mc,
  );
  const notReleased = sumBy(
    earned.filter((earning) => ["pending", "on_hold"].includes(earning.settlement_status)),
    (earning) => earning.net_amount_mc,
  );

  return {
    totalEarned: sumBy(earned, (earning) => earning.net_amount_mc),
    ridesCompleted: earned.length,
    available,
    cashingOut,
    onHold: Math.round((cashingOut + notReleased) * 100) / 100,
    paidOut: sumBy(payouts.filter((payout) => payout.status === "paid"), (payout) => payout.total_amount_mc),
  };
}
