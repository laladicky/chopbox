import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ArrowLeft, Banknote, Bike, Loader2, ReceiptText, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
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
  getMyRiderEarnings,
  requestRiderPayout,
} from "@/services/api";
import usePageTitle from "@/hooks/usePageTitle";

const STATUS_STYLES = {
  available: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:ring-emerald-500/30",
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

function StatusBadge({ status }) {
  const normalizedStatus = String(status ?? "pending");

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[0.7rem] font-black uppercase tracking-[0.12em] ring-1 ${STATUS_STYLES[normalizedStatus] ?? STATUS_STYLES.pending}`}>
      {normalizedStatus.replace(/_/g, " ")}
    </span>
  );
}

function BalancePanel({ icon: Icon, label, value, helper, dark = false }) {
  return (
    <Card className={`${dark ? "border-zinc-950 bg-zinc-950 text-white dark:border-zinc-800 dark:bg-zinc-900" : "border-zinc-200 bg-white text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"} rounded-[1.75rem] py-0 shadow-xl shadow-zinc-950/5`}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className={`text-xs font-black uppercase tracking-[0.2em] ${dark ? "text-zinc-400" : "text-zinc-500 dark:text-zinc-400"}`}>
              {label}
            </p>
            <p className="mt-3 text-3xl font-black tracking-tight">{value}</p>
            <p className={`mt-2 text-sm leading-5 ${dark ? "text-zinc-400" : "text-zinc-500 dark:text-zinc-400"}`}>
              {helper}
            </p>
          </div>
          <div className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${dark ? "bg-white/10 text-orange-300" : "bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-300"}`}>
            <Icon className="size-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function CashOutModal({ amount, available, isSubmitting, onAmountChange, onClose, onSubmit }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/60 px-4 py-4 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md rounded-[2rem] border border-zinc-200 bg-white p-5 shadow-2xl shadow-black/20 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.22em] text-orange-500">Rider cash out</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-zinc-950 dark:text-white">Withdraw earnings</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              Available rider earnings can be requested immediately after completed deliveries.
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
            <Label htmlFor="rider-cashout-amount">Amount</Label>
            <Input
              id="rider-cashout-amount"
              type="number"
              min="0.01"
              step="0.01"
              max={available > 0 ? available : undefined}
              value={amount}
              onChange={(event) => onAmountChange(event.target.value)}
              placeholder="0.00"
              className="h-12 rounded-2xl text-lg font-black"
            />
            <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Available now: {formatMc(available)}
            </p>
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-12 w-full rounded-2xl bg-orange-500 text-sm font-black uppercase tracking-[0.16em] text-white hover:bg-orange-400"
          >
            {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
            {isSubmitting ? "Submitting" : "Submit cash out"}
          </Button>
        </form>
      </div>
    </div>
  );
}

export default function RiderWallet() {
  usePageTitle("ChopBox Rider | Earnings");

  const [earnings, setEarnings] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [amount, setAmount] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setError(null);
      const [nextEarnings, nextPayouts] = await Promise.all([
        getMyRiderEarnings(),
        getMyPayoutRequests(),
      ]);
      setEarnings(nextEarnings);
      setPayouts(nextPayouts.filter((payout) => payout.request_type === "rider_withdrawal"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load rider earnings.");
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
    const settled = payouts
      .filter((payout) => payout.status === "paid")
      .reduce((total, payout) => total + Number(payout.total_amount_mc ?? 0), 0);

    return {
      available: Math.max(availableGross - reservedInPayouts, 0),
      reservedInPayouts,
      settled,
    };
  }, [earnings, payouts]);

  const handleCashOutSubmit = async (event) => {
    event.preventDefault();
    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error("Enter a valid cash out amount.");
      return;
    }

    setIsSubmitting(true);

    try {
      await requestRiderPayout({
        requested_amount_ghs: numericAmount,
        requested_note: "Requested from Rider Earnings dashboard",
      });
      toast.success("Cash out request submitted.");
      setAmount("");
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit cash out.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-white">
      <section className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <Button asChild variant="ghost" className="mb-4 h-10 rounded-full px-3">
              <Link to="/">
                <ArrowLeft className="size-4" />
                Jobs
              </Link>
            </Button>
            <p className="text-xs font-black uppercase tracking-[0.28em] text-orange-500">Rider wallet</p>
            <h1 className="mt-2 text-4xl font-black tracking-tight md:text-6xl">
              Earnings
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              Completed delivery earnings become available for cash out as soon as the settlement workflow releases them.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setIsModalOpen(true)}
            disabled={summary.available <= 0}
            className="h-12 rounded-2xl bg-orange-500 px-5 text-sm font-black uppercase tracking-[0.16em] text-white hover:bg-orange-400"
          >
            <Banknote className="size-4" />
            Cash Out
          </Button>
        </div>

        {error ? (
          <div className="flex items-center gap-2 rounded-3xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-200">
            <AlertCircle className="size-4" />
            {error}
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <BalancePanel
            icon={Wallet}
            label="Available balance"
            value={isLoading ? "..." : formatMc(summary.available)}
            helper={summary.reservedInPayouts > 0 ? `${formatMc(summary.reservedInPayouts)} is already reserved in pending cash outs.` : "Ready for cash out."}
            dark
          />
          <BalancePanel
            icon={ReceiptText}
            label="Settled"
            value={isLoading ? "..." : formatMc(summary.settled)}
            helper="Lifetime paid-out rider earnings."
          />
        </div>

        <Card className="rounded-[2rem] border-zinc-200 bg-white py-0 shadow-xl shadow-zinc-950/5 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/20">
          <CardHeader className="border-b border-zinc-100 px-5 py-5 dark:border-zinc-800">
            <CardTitle className="text-xl font-black tracking-tight text-zinc-950 dark:text-white">
              Delivery History
            </CardTitle>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Completed delivery earnings and payout state.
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

            {!isLoading && earnings.length === 0 ? (
              <div className="flex min-h-56 flex-col items-center justify-center px-5 py-10 text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                  <Bike className="size-6" />
                </div>
                <h2 className="mt-4 text-lg font-black text-zinc-950 dark:text-white">No completed deliveries yet</h2>
                <p className="mt-2 max-w-sm text-sm leading-6 text-zinc-500 dark:text-zinc-400">
                  Earnings will appear after you complete verified ChopBox deliveries.
                </p>
              </div>
            ) : null}

            {!isLoading && earnings.length > 0 ? (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {earnings.map((earning) => (
                  <div key={earning.id} className="grid gap-3 px-5 py-4 transition hover:bg-zinc-50 dark:hover:bg-zinc-950/40 sm:grid-cols-[1fr_auto_auto] sm:items-center">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-zinc-950 dark:text-white">
                        Delivery #{String(earning.order_id ?? "").slice(0, 8).toUpperCase()}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                        {formatDate(earning.available_at ?? earning.created_at)}
                      </p>
                    </div>
                    <p className="text-sm font-black text-zinc-950 dark:text-white">{formatMc(earning.net_amount_mc)}</p>
                    <StatusBadge status={earning.settlement_status} />
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {isModalOpen ? (
          <CashOutModal
            amount={amount}
            available={summary.available}
            isSubmitting={isSubmitting}
            onAmountChange={setAmount}
            onClose={() => setIsModalOpen(false)}
            onSubmit={handleCashOutSubmit}
          />
        ) : null}
      </section>
    </main>
  );
}
