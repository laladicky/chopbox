// Runs the real process-payouts function against a pretend database and a pretend Paystack.
// Any other network call fails the test, so no money can move.   node --test supabase/tests/process_payouts.test.mjs
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve: (specifier, context, next) => next(specifier.replace(/^npm:(@?[^@]+)@.*$/, "$1"), context),
});

const SECRET = "s".repeat(40);
let handler;
let world;

globalThis.Deno = {
  env: { get: (name) => ({ SUPABASE_URL: "http://db.test", SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service", PAYSTACK_SECRET_KEY: "sk_test_pretend" })[name] },
  serve: (fn) => { handler = fn; },
};

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

globalThis.fetch = async (input, init = {}) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  const body = request.method === "GET" ? null : await request.json().catch(() => null);

  if (url.origin === "http://db.test") {
    const rpc = url.pathname.match(/^\/rest\/v1\/rpc\/(.+)$/)?.[1];
    if (rpc) world.calls.push([rpc, body]);
    if (rpc === "check_payout_process_secret") return json(body.p_secret === SECRET);
    if (rpc === "prepare_automatic_payouts") return json(world.enabled ? { enabled: true, pay: world.pay, held: 1, rolled_over: 2 } : { enabled: false, pay: [], held: 0, rolled_over: 0 });
    if (rpc === "claim_automatic_payout") return json(world.claim(body.p_payout_request_id));
    if (rpc === "preview_automatic_payouts") return json([]);
    if (rpc === "record_payout_transfer") return json({});
    if (url.pathname === "/rest/v1/payout_settings") return json({ auto_send_enabled: world.enabled });
    if (url.pathname === "/rest/v1/payout_requests") { world.openQuery = url.search; return json(world.open); }
    if (url.pathname === "/rest/v1/profiles" && request.method === "PATCH") return new Response(null, { status: 204 });
    if (url.pathname === "/rest/v1/profiles") return json({ id: "u1", role: world.userRole });
    if (url.pathname === "/auth/v1/user") return world.userRole ? json({ id: "u1" }) : json({ message: "no" }, 401);
  }
  if (url.origin === "https://api.paystack.co") {
    world.paystack.push([request.method, url.pathname, body]);
    if (url.pathname === "/transferrecipient") return world.recipient();
    if (url.pathname === "/transfer") return world.transfer(body);
    if (url.pathname.startsWith("/transfer/verify/")) return world.verify();
  }
  throw new Error(`Unexpected network call: ${request.method} ${request.url}`);
};

await import("../functions/process-payouts/index.ts");

function setup(overrides = {}) {
  world = {
    enabled: true, pay: ["p1"], open: [], userRole: null, calls: [], paystack: [],
    claim: (id) => ({ claimed: true, reference: `cbxpo-${id}`, amount_ghs: 60.1, profile_id: "v1", name: "Kitchen", momo_network: "MTN", momo_number: "0240000001", recipient_code: null }),
    recipient: () => json({ status: true, data: { recipient_code: "RCP_1" } }),
    transfer: () => json({ status: true, data: { status: "pending" } }),
    verify: () => json({ status: false, message: "Transfer not found" }, 404),
    ...overrides,
  };
}

async function call(body, headers = { "x-process-secret": SECRET }) {
  const response = await handler(new Request("http://fn.test", { method: "POST", headers, body: JSON.stringify(body) }));
  return { status: response.status, ...(await response.json()) };
}

const transfers = () => world.paystack.filter(([, path]) => path === "/transfer");
const recorded = () => world.calls.filter(([name]) => name === "record_payout_transfer").map(([, args]) => args.p_outcome);
const run = { action: "run", role: "vendor" };

test("sends the exact amount once and waits for Paystack to confirm", async () => {
  setup();
  const result = await call(run);
  assert.equal(result.status, 200);
  assert.equal(transfers().length, 1);
  assert.deepEqual(transfers()[0][2], { source: "balance", amount: 6010, recipient: "RCP_1", reference: "cbxpo-p1", reason: "ChopBox payout", currency: "GHS" });
  assert.deepEqual(recorded(), ["pending"]);
});

test("switch off: a run sends nothing", async () => {
  setup({ enabled: false });
  await call(run);
  assert.equal(world.paystack.length, 0);
});

test("held at the last check: nothing is sent", async () => {
  setup({ claim: () => ({ claimed: false, reasons: ["Account is suspended"] }) });
  const result = await call(run);
  assert.equal(result.data.results[0].outcome, "held");
  assert.equal(world.paystack.length, 0);
});

test("an admin can preview but can't send", async () => {
  setup({ userRole: "super_admin" });
  const headers = { Authorization: "Bearer token" };
  assert.equal((await call(run, headers)).error, "Only the payout schedule can send payouts");
  const preview = await call({}, headers);
  assert.equal(preview.data.paystack_mode, "test");
  assert.equal(world.paystack.length, 0);
});

test("the old instant-payout call only previews", async () => {
  setup();
  await call({ payout_request_id: "p1", source: "payout_requests_insert_trigger" });
  assert.equal(world.paystack.length, 0);
  assert.ok(!world.calls.some(([name]) => /prepare|claim/.test(name)));
});

test("wrong secret, strangers and students are refused", async () => {
  setup();
  assert.equal((await call(run, { "x-process-secret": "wrong" })).status, 400);
  assert.equal((await call(run, {})).status, 400);
  setup({ userRole: "student" });
  assert.equal((await call({ action: "preview" }, { Authorization: "Bearer token" })).error, "Admin access required");
  assert.equal(world.paystack.length, 0);
});

test("no clear answer is never called a failure", async () => {
  for (const transfer of [() => { throw new Error("timeout"); }, () => json({ status: false, message: "down" }, 502), () => new Response("<html>", { status: 200 })]) {
    setup({ transfer });
    await call(run);
    assert.equal(transfers().length, 1);
    assert.deepEqual(recorded(), ["pending"]);
  }
});

test("a clear refusal is a failure only once Paystack confirms it has no such transfer", async () => {
  const transfer = () => json({ status: false, message: "Balance too low" }, 400);
  setup({ transfer });
  await call(run);
  assert.deepEqual(recorded(), ["failed"]);
  setup({ transfer, verify: () => json({ status: true, data: { status: "success", amount: 6010 } }) });
  await call(run);
  assert.deepEqual(recorded(), ["pending"]);
  setup({ transfer, verify: () => json({ status: false, message: "Invalid key" }, 401) });
  await call(run);
  assert.deepEqual(recorded(), ["pending"]);
});

test("a number Paystack rejects fails before any transfer", async () => {
  setup({ recipient: () => json({ status: false, message: "Invalid number" }, 400) });
  await call(run);
  assert.equal(transfers().length, 0);
  assert.deepEqual(recorded(), ["failed"]);
});

test("one bad payout doesn't stop the others", async () => {
  const good = (id) => ({ claimed: true, reference: `cbxpo-${id}`, amount_ghs: 50, profile_id: id, name: "K", momo_network: id === "p1" ? "BAD" : "MTN", momo_number: "0240000001", recipient_code: null });
  setup({ pay: ["p1", "p2"], claim: good });
  await call(run);
  assert.equal(transfers().length, 1);
  assert.deepEqual(recorded(), ["failed", "pending"]);
});

test("check settles sent transfers by Paystack's answer", async () => {
  const open = (minutes) => [{ payout_reference: "cbxpo-p1", total_amount_mc: 60.1, approved_at: new Date(Date.now() - minutes * 60000).toISOString() }];
  const answer = (status, amount = 6010) => () => json({ status: true, data: { status, amount } });
  const cases = [
    [open(1), answer("success"), ["success"]], [open(1), answer("success", 999), ["pending"]], [open(1), answer("failed"), ["failed"]],
    [open(1), answer("reversed"), ["failed"]], [open(1), answer("otp"), ["pending"]], [open(1), answer("pending"), []],
    [open(1), undefined, []], [open(30), undefined, ["failed"]], [open(30), () => json({ message: "Invalid key" }, 401), []],
  ];
  for (const [rows, verify, expected] of cases) {
    setup({ open: rows, ...(verify ? { verify } : {}) });
    await call({ action: "check" });
    assert.deepEqual(recorded(), expected);
    assert.equal(transfers().length, 0);
    assert.match(world.openQuery, /source=eq\.automatic/);
  }
});
