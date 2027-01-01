import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Banknote, Clock3, Loader2, ReceiptText, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getMyPayoutRequests,
  getMyVendorEarnings,
  requestVendorPayout,
} from "@/services/api";
import PayoutNumberCard from "@/components/PayoutNumberCard";
import { formatDueDate, isPayoutLate } from "@/lib/payoutDue";
import usePageTitle from "@/hooks/usePageTitle";

const STATUS_STYLES = {
  available: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:ring-emerald-500/30",
  on_hold: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:ring-amber-500/30",
  pending: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:ring-amber-500/30",
  requested: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:ring-sky-500/30",
  approved: "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-950/30 dark:text-blue-300 dark:ring-blue-500/30",
  settled: "bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700",
  paid: "bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700",
  rejected: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/30 dark:text-red-300 dark:ring-red-500/30",
};

function formatMc(value) {
  return `${Number(value ?? 0).toFixed(2)} MC`;
}

function formatDate(value) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";

  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusLabel(status) {
  return String(status ?? "pending").replace(/_/g, " ");
}

function StatusBadge({ status }) {
  const normalizedStatus = String(status ?? "pending");

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[0.7rem] font-black uppercase tracking-[0.12em] ring-1 ${STATUS_STYLES[normalizedStatus] ?? STATUS_STYLES.pending}`}>
      {statusLabel(normalizedStatus)}
    </span>
  );
}

const PAYOUT_LABELS = { requested: "Waiting for approval", approved: "Approved", paid: "Paid", rejected: "Not approved" };

function payoutTiming(payout) {
  if (payout.status === "paid") return `Paid ${formatDate(payout.paid_at)}`;
  if (payout.status === "rejected") return "The money is back in your balance.";
  if (isPayoutLate(payout)) return `Late: was due ${formatDueDate(payout)}. The ChopBox team can see this.`;
  return `Due ${formatDueDate(payout)}`;
}

function PayoutStatusCard({ payouts }) {
  return (
    <Card className="rounded-[2rem] border-zinc-200 bg-white py-0 shadow-xl shadow-zinc-950/5 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/20">
      <CardHeader className="border-b border-zinc-100 px-5 py-5 dark:border-zinc-800">
        <CardTitle className="text-xl font-black tracking-tight text-zinc-950 dark:text-white">Payouts</CardTitle>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Kitchens are paid on Mondays.</p>
      </CardHeader>
      <CardContent className="p-0">
        {payouts.length === 0 ? <p className="px-5 py-5 text-sm text-zinc-500 dark:text-zinc-400">No payouts yet.</p> : null}
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {payouts.slice(0, 5).map((payout) => (
            <li key={payout.id} className="flex items-start justify-between gap-4 px-5 py-4">
              <div className="min-w-0">
                <p className="text-lg font-black tabular-nums text-zinc-950 dark:text-white">{formatMc(payout.total_amount_mc)}</p>
                <p className={`mt-0.5 text-sm ${isPayoutLate(payout) ? "font-black text-zinc-950 dark:text-white" : "text-zinc-500 dark:text-zinc-400"}`}>
                  {payoutTiming(payout)}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-black ring-1 ${STATUS_STYLES[payout.status] ?? STATUS_STYLES.pending}`}>
                {PAYOUT_LABELS[payout.status] ?? statusLabel(payout.status)}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function BalanceCard({ icon: Icon, label, value, helper, tone = "default" }) {
  const toneClass = tone === "dark"
    ? "border-zinc-950 bg-zinc-950 text-white shadow-zinc-950/15 dark:border-zinc-800 dark:bg-zinc-900"
    : "border-zinc-200 bg-white text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white";

  return (
    <Card className={`${toneClass} rounded-[1.75rem] py-0 shadow-xl transition-all duration-300`}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className={`text-xs font-black uppercase tracking-[0.2em] ${tone === "dark" ? "text-zinc-400" : "text-zinc-500 dark:text-zinc-400"}`}>
              {label}
            </p>
            <p className="mt-3 text-3xl font-black tracking-tight">{value}</p>
            {helper ? (
              <p className={`mt-2 text-sm leading-5 ${tone === "dark" ? "text-zinc-400" : "text-zinc-500 dark:text-zinc-400"}`}>
                {helper}
              </p>
            ) : null}
          </div>
          <div className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${tone === "dark" ? "bg-white/10 text-orange-300" : "bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-300"}`}>
            <Icon className="size-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function PayoutModal({ amount, isSubmitting, onAmountChange, onClose, onSubmit, maxAmount }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/60 px-4 py-4 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md rounded-[2rem] border border-zinc-200 bg-white p-5 shadow-2xl shadow-black/20 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.22em] text-orange-500">Vendor payout</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-zinc-950 dark:text-white">Request funds</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              Only available earnings can be requested. Funds on hold clear after the 48-hour review window.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-3 py-1 text-sm font-bold text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-950 dark:hover:bg-zinc-900 dark:hover:text-white"
          >
            Close
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="vendor-payout-amount">Amount</Label>
            <Input
              id="vendor-payout-amount"
              type="number"
              min="0.01"
              step="0.01"
              max={maxAmount > 0 ? maxAmount : undefined}
              value={amount}
              onChange={(event) => onAmountChange(event.target.value)}
              placeholder="0.00"
              className="h-12 rounded-2xl text-lg font-black"
            />
            <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Available now: {formatMc(maxAmount)}
            </p>
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-12 w-full rounded-2xl bg-orange-500 text-sm font-black uppercase tracking-[0.16em] text-white hover:bg-orange-400"
          >
            {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
            {isSubmitting ? "Requesting" : "Submit payout request"}
          </Button>
        </form>
      </div>
    </div>
  );
}

export default function VendorWallet() {
  usePageTitle("ChopBox Vendor | Earnings");

  const [earnings, setEarnings] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setError(null);
      const [nextEarnings, nextPayouts] = await Promise.all([
        getMyVendorEarnings(),
        getMyPayoutRequests(),
      ]);
      setEarnings(nextEarnings);
      setPayouts(nextPayouts.filter((payout) => payout.request_type === "vendor_payout"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load vendor earnings.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const summary = useMemo(() => {
    const availableGross = earnings
      .filter((earning) => earning.settlement_status === "available")
      .reduce((total, earning) => total + Number(earning.net_amount_mc ?? 0), 0);
    const reservedInPayouts = payouts
      .filter((payout) => ["requested", "approved"].includes(payout.status))
      .reduce((total, payout) => total + Number(payout.total_amount_mc ?? 0), 0);
    const onHold = earnings
      .filter((earning) => ["on_hold", "pending"].includes(earning.settlement_status))
      .reduce((total, earning) => total + Number(earning.net_amount_mc ?? 0), 0);
    const settled = payouts
      .filter((payout) => payout.status === "paid")
      .reduce((total, payout) => total + Number(payout.total_amount_mc ?? 0), 0);

    return {
      available: Math.max(availableGross - reservedInPayouts, 0),
      onHold,
      settled,
      reservedInPayouts,
    };
  }, [earnings, payouts]);

  const ledgerEntries = useMemo(() => {
    const earningRows = earnings.map((earning) => ({
      id: `earning-${earning.id}`,
      type: "earning",
      title: earning.order?.order_code ? `Order ${earning.order.order_code}` : "Order earning",
      subtitle: `Net after platform fee: ${formatMc(earning.net_amount_mc)}`,
      amount: earning.net_amount_mc,
      status: earning.settlement_status,
      date: earning.created_at,
    }));

    const payoutRows = payouts.map((payout) => ({
      id: `payout-${payout.id}`,
      type: "payout",
      title: "Payout request",
      subtitle: payout.payout_reference ? `Reference: ${payout.payout_reference}` : "Withdrawal request",
      amount: payout.total_amount_mc,
      status: payout.status,
      date: payout.requested_at,
    }));

    return [...earningRows, ...payoutRows]
      .sort((a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime())
      .slice(0, 20);
  }, [earnings, payouts]);

  const handlePayoutSubmit = async (event) => {
    event.preventDefault();
    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error("Enter a valid payout amount.");
      return;
    }

    setIsSubmitting(true);

    try {
      await requestVendorPayout({
        requested_amount_ghs: numericAmount,
        requested_note: "Requested from Vendor Earnings dashboard",
      });
      toast.success("Payout request submitted.");
      setAmount("");
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not request payout.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="mx-auto flex max-w-7xl flex-col gap-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.28em] text-orange-500">Settlement desk</p>
          <h1 className="mt-2 text-4xl font-black tracking-tight text-zinc-950 dark:text-white md:text-5xl">
            Earnings
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            Track kitchen earnings, clearing holds, and payout requests. Vendor revenue clears after a 48-hour review window.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setIsModalOpen(true)}
          disabled={summary.available <= 0}
          className="h-12 rounded-2xl bg-orange-500 px-5 text-sm font-black uppercase tracking-[0.16em] text-white hover:bg-orange-400"
        >
          <Banknote className="size-4" />
          Request Payout
        </Button>
      </div>

      {error ? (
        <div className="flex items-center gap-2 rounded-3xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-200">
          <AlertCircle className="size-4" />
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <BalanceCard
          icon={Wallet}
          label="Available balance"
          value={isLoading ? "..." : formatMc(summary.available)}
          helper={summary.reservedInPayouts > 0 ? `${formatMc(summary.reservedInPayouts)} already reserved in pending payouts.` : "Ready to request."}
          tone="dark"
        />
        <BalanceCard
          icon={Clock3}
          label="On hold"
          value={isLoading ? "..." : formatMc(summary.onHold)}
          helper="Completed orders remain here during the 48-hour clearing window."
        />
        <BalanceCard
          icon={ReceiptText}
          label="Settled"
          value={isLoading ? "..." : formatMc(summary.settled)}
          helper="Lifetime paid-out funds."
        />
      </div>

      {!isLoading && !error ? <PayoutStatusCard payouts={payouts} /> : null}

      <PayoutNumberCard />

      <Card className="rounded-[2rem] border-zinc-200 bg-white py-0 shadow-xl shadow-zinc-950/5 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/20">
        <CardHeader className="border-b border-zinc-100 px-5 py-5 dark:border-zinc-800">
          <CardTitle className="text-xl font-black tracking-tight text-zinc-950 dark:text-white">
            Ledger
          </CardTitle>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Recent order earnings and payout requests.
          </p>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-5">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="h-16 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
              ))}
            </div>
          ) : null}

          {!isLoading && ledgerEntries.length === 0 ? (
            <div className="flex min-h-56 flex-col items-center justify-center px-5 py-10 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                <ReceiptText className="size-6" />
              </div>
              <h2 className="mt-4 text-lg font-black text-zinc-950 dark:text-white">No earnings yet</h2>
              <p className="mt-2 max-w-sm text-sm leading-6 text-zinc-500 dark:text-zinc-400">
                Delivered orders will appear here after the settlement workflow creates vendor earnings.
              </p>
            </div>
          ) : null}

          {!isLoading && ledgerEntries.length > 0 ? (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {ledgerEntries.map((entry) => (
                <div key={entry.id} className="grid gap-3 px-5 py-4 transition hover:bg-zinc-50 dark:hover:bg-zinc-950/40 sm:grid-cols-[1fr_auto_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-zinc-950 dark:text-white">{entry.title}</p>
                    <p className="mt-1 truncate text-xs font-semibold text-zinc-500 dark:text-zinc-400">{entry.subtitle}</p>
                    <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">{formatDate(entry.date)}</p>
                  </div>
                  <p className="text-sm font-black text-zinc-950 dark:text-white">{formatMc(entry.amount)}</p>
                  <StatusBadge status={entry.status} />
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {isModalOpen ? (
        <PayoutModal
          amount={amount}
          isSubmitting={isSubmitting}
          maxAmount={summary.available}
          onAmountChange={setAmount}
          onClose={() => setIsModalOpen(false)}
          onSubmit={handlePayoutSubmit}
        />
      ) : null}
    </section>
  );
}
