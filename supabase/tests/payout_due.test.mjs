import test from "node:test";
import assert from "node:assert/strict";
import { isPayoutLate, payoutDueDate } from "../../src/lib/payoutDue.js";

const due = (beneficiary_role, source, requested_at) => payoutDueDate({ beneficiary_role, source, requested_at }).toISOString().slice(0, 10);

test("a vendor's own request is due the next Monday", () => {
  assert.equal(due("vendor", "manual", "2027-01-01T10:00:00Z"), "2027-01-04"); // Friday
  assert.equal(due("vendor", "manual", "2027-01-03T23:59:00Z"), "2027-01-04"); // Sunday
  assert.equal(due("vendor", "manual", "2027-01-04T20:00:00Z"), "2027-01-11"); // Monday
});

test("automatic vendor payouts are due that Monday and rider payouts the next day", () => {
  assert.equal(due("vendor", "automatic", "2027-01-04T09:00:00Z"), "2027-01-04");
  assert.equal(due("rider", "automatic", "2027-01-04T23:30:00Z"), "2027-01-05");
});

test("late only after the due day ends, and never once paid or rejected", () => {
  const payout = { beneficiary_role: "vendor", source: "manual", requested_at: "2027-01-01T10:00:00Z", status: "approved" };
  assert.equal(isPayoutLate(payout, Date.parse("2027-01-04T23:59:00Z")), false);
  assert.equal(isPayoutLate(payout, Date.parse("2027-01-05T00:00:00Z")), true);
  assert.equal(isPayoutLate({ ...payout, status: "paid" }, Date.parse("2027-02-05T00:00:00Z")), false);
  assert.equal(isPayoutLate({ ...payout, status: "rejected" }, Date.parse("2027-02-05T00:00:00Z")), false);
});
