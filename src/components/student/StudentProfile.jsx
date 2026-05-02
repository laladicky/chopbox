import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  ChevronRight,
  History,
  LogOut,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import usePageTitle from "@/hooks/usePageTitle";
import useStudentDashboardData from "@/hooks/useStudentDashboardData";
import { supabase } from "@/lib/supabase";
import {
  getMyTopupTransactions,
  initializePaystackTopup,
  verifyPaystackTopup,
} from "@/services/api";
import {
  foodSummary,
  OrderDetailModal,
  TransactionDetailModal,
} from "@/components/student/HistoryDetails";

const statusStyles = {
  placed: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
  delivered: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  accepted: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  preparing: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  ready_for_pickup: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  in_transit: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  rider_assigned: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  picked_up: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  cancelled: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  rejected: "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300",
  pending: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
};

const transactionStatusStyles = {
  succeeded: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  pending: "bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  failed: "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300",
  reversed: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
};

function formatMc(value) {
  return Number(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function formatTransactionDate(value) {
  const timestamp = new Date(value ?? 0);

  if (Number.isNaN(timestamp.getTime())) {
    return "Pending";
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(timestamp);
}

function formatStatus(status) {
  return String(status ?? "pending").replaceAll("_", " ");
}

function formatOrderStatus(status) {
  const labels = {
    pending: "Pending",
    placed: "Pending",
    accepted: "Preparing",
    preparing: "Preparing",
    ready_for_pickup: "Ready",
    rider_assigned: "Ready",
    picked_up: "On the way",
    in_transit: "On the way",
    delivered: "Completed",
    cancelled: "Cancelled",
    rejected: "Rejected",
  };

  return labels[status] ?? formatStatus(status);
}

function formatOrderCode(order) {
  if (order?.order_code) {
    return order.order_code.startsWith("#") ? order.order_code : `#${order.order_code}`;
  }

  return `#${String(order?.id ?? "CBX").slice(0, 8).toUpperCase()}`;
}

function formatReference(value) {
  const reference = String(value ?? "").trim();

  if (!reference) {
    return "unavailable";
  }

  if (reference.length <= 24) {
    return reference;
  }

  return `${reference.slice(0, 18)}...${reference.slice(-4)}`;
}

function ProfileSkeleton() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-white">
      <div className="mx-auto flex max-w-md flex-col gap-5">
        <div className="h-44 animate-pulse rounded-[2rem] bg-zinc-900 shadow-sm" />
        <div className="h-56 animate-pulse rounded-[2rem] bg-white shadow-sm dark:bg-zinc-900" />
      </div>
    </div>
  );
}

function TransactionLedger({ error, isLoading, transactions, onRetry, onSelectTransaction, onViewAll }) {
  return (
    <section className="rounded-[2rem] border border-transparent bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-lg font-black tracking-tight text-zinc-950 dark:text-white">Recent Transactions</p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Wallet top-ups and pending credits</p>
        </div>
        <Wallet className="size-5 text-zinc-400" />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <div className="h-16 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-16 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-16 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <p className="font-bold">Transactions unavailable</p>
          <p className="mt-1 text-xs leading-5">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-full bg-red-600 px-3 py-1.5 text-xs font-black text-white transition hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      ) : transactions.length === 0 ? (
        <div className="rounded-2xl bg-zinc-50 px-4 py-6 text-center dark:bg-zinc-950/60">
          <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">No recent transactions</p>
          <p className="mt-1 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            Your Paystack top-ups will appear here.
          </p>
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
          {transactions.slice(0, 3).map((transaction) => {
            const status = transaction.status ?? "pending";
            const isPaystack = Boolean(transaction.metadata?.paystack_topup);
            const title = isPaystack ? "Paystack Top-Up" : "Manual Top-Up";
            const amountMc = formatMc(transaction.credits_issued_mc ?? transaction.gross_amount_ghs);
            const reference = transaction.external_reference || transaction.id;

            return (
              <button
                key={transaction.id}
                type="button"
                onClick={() => onSelectTransaction(transaction)}
                className="flex w-full items-center justify-between gap-4 py-4 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-black text-zinc-950 dark:text-white">{title}</p>
                  <p className="mt-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    {formatTransactionDate(transaction.completed_at ?? transaction.created_at)}
                  </p>
                  <p className="mt-1 truncate font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                    Ref: {formatReference(reference)}
                  </p>
                  <span
                    className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-black capitalize ${
                      transactionStatusStyles[status] ?? transactionStatusStyles.pending
                    }`}
                  >
                    {formatStatus(status)}
                  </span>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-black text-zinc-950 dark:text-white">{amountMc} MC</p>
                  <p className="mt-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    GHS {formatMc(transaction.gross_amount_ghs)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {!isLoading ? (
        <button
          type="button"
          onClick={onViewAll}
          className="mt-3 w-full rounded-full border border-zinc-200 py-3 text-sm font-black text-zinc-950 transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:text-white dark:hover:border-zinc-700 dark:hover:bg-zinc-800"
        >
          View All Transactions
        </button>
      ) : null}
    </section>
  );
}

function SettingsItem({ icon: Icon, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between rounded-2xl px-1 py-3 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-800"
    >
      <span className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          <Icon className="size-5" />
        </span>
        <span className="text-sm font-bold text-zinc-900 dark:text-white">{label}</span>
      </span>
      <ChevronRight className="size-5 text-zinc-300 dark:text-zinc-600" />
    </button>
  );
}

function TopUpModal({
  amount,
  error,
  isSubmitting,
  onAmountChange,
  onClose,
  onQuickAmount,
  onSubmit,
}) {
  const quickAmounts = [50, 100, 200];

  return (
    <div className="fixed inset-0 z-[70] flex items-end bg-zinc-950/55 px-4 pb-4 pt-20 backdrop-blur-sm md:items-center md:justify-center md:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="top-up-title"
        className="w-full max-w-md rounded-[2rem] border border-zinc-200 bg-white p-5 text-zinc-950 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p id="top-up-title" className="text-2xl font-black tracking-tight">
              Top up Meal Credits
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              Choose an amount in GHS. Your wallet receives the same value in MC after Paystack confirms payment.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-full px-3 py-1.5 text-sm font-black text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-950 disabled:pointer-events-none dark:hover:bg-zinc-900 dark:hover:text-white"
          >
            Close
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-6">
          <label htmlFor="top-up-amount" className="text-xs font-black uppercase tracking-[0.16em] text-zinc-400">
            Amount
          </label>
          <div className="mt-2 flex items-center rounded-3xl border border-zinc-200 bg-zinc-50 px-4 py-3 focus-within:border-orange-400 focus-within:ring-4 focus-within:ring-orange-100 dark:border-zinc-800 dark:bg-zinc-900 dark:focus-within:border-orange-500 dark:focus-within:ring-orange-950/40">
            <span className="pr-3 text-sm font-black text-zinc-500 dark:text-zinc-400">GHS</span>
            <input
              id="top-up-amount"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={amount}
              onChange={(event) => onAmountChange(event.target.value)}
              placeholder="100"
              disabled={isSubmitting}
              className="min-w-0 flex-1 bg-transparent text-3xl font-black tracking-tight text-zinc-950 outline-none placeholder:text-zinc-300 disabled:opacity-60 dark:text-white dark:placeholder:text-zinc-700"
            />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {quickAmounts.map((quickAmount) => (
              <button
                key={quickAmount}
                type="button"
                onClick={() => onQuickAmount(quickAmount)}
                disabled={isSubmitting}
                className="h-11 rounded-2xl border border-zinc-200 bg-white text-sm font-black text-zinc-700 transition hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700 disabled:pointer-events-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-orange-900 dark:hover:bg-orange-950/30 dark:hover:text-orange-300"
              >
                {quickAmount} GHS
              </button>
            ))}
          </div>

          {error ? (
            <p className="mt-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-5 flex h-[3.25rem] w-full items-center justify-center rounded-full bg-zinc-950 text-sm font-black text-white transition hover:bg-zinc-800 disabled:pointer-events-none disabled:opacity-70 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            {isSubmitting ? "Opening Paystack..." : "Continue to Paystack"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function StudentProfile() {
  usePageTitle("ChopBox | Student Profile");

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { wallet, orders, isLoading, error, refetch } = useStudentDashboardData();
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState("");
  const [topUpError, setTopUpError] = useState(null);
  const [isInitializingTopUp, setIsInitializingTopUp] = useState(false);
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [isLoadingTransactions, setIsLoadingTransactions] = useState(true);
  const [transactionsError, setTransactionsError] = useState(null);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const processedReferenceRef = useRef(null);

  const loadTopupTransactions = useCallback(async () => {
    setIsLoadingTransactions(true);
    setTransactionsError(null);

    try {
      const rows = await getMyTopupTransactions();
      setTransactions(rows);
    } catch (transactionError) {
      setTransactions([]);
      setTransactionsError(transactionError.message ?? "Unable to load wallet transactions.");
    } finally {
      setIsLoadingTransactions(false);
    }
  }, []);

  useEffect(() => {
    loadTopupTransactions();
  }, [loadTopupTransactions]);

  useEffect(() => {
    const reference = searchParams.get("reference") || searchParams.get("trxref");

    if (!reference || processedReferenceRef.current === reference) {
      return;
    }

    processedReferenceRef.current = reference;
    let isMounted = true;

    async function verifyPayment() {
      const toastId = toast.loading("Verifying transaction...");
      setIsVerifyingPayment(true);

      try {
        await verifyPaystackTopup({ reference });

        if (!isMounted) return;

        await refetch();
        await loadTopupTransactions();

        if (!isMounted) return;

        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete("reference");
        nextParams.delete("trxref");
        setSearchParams(nextParams, { replace: true });
        toast.success("Wallet topped up successfully!", { id: toastId });
      } catch (verifyError) {
        if (!isMounted) return;

        toast.error("Verification failed. Please contact support.", { id: toastId });
      } finally {
        if (isMounted) {
          setIsVerifyingPayment(false);
        }
      }
    }

    verifyPayment();

    return () => {
      isMounted = false;
    };
  }, [loadTopupTransactions, refetch, searchParams, setSearchParams]);

  async function handleLogOut() {
    await supabase.auth.signOut();
    navigate("/auth", { replace: true });
  }

  async function handleTopUpSubmit(event) {
    event.preventDefault();

    const amount = Number(topUpAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setTopUpError("Enter a valid top-up amount.");
      return;
    }

    setIsInitializingTopUp(true);
    setTopUpError(null);

    try {
      const result = await initializePaystackTopup({
        amount_ghs: amount,
        callback_url: `${window.location.origin}/account/wallet`,
      });
      const authorizationUrl = result?.authorization_url ?? result?.data?.authorization_url;

      if (!authorizationUrl) {
        throw new Error("Paystack did not return a checkout link.");
      }

      window.location.href = authorizationUrl;
    } catch (topUpRequestError) {
      setTopUpError(topUpRequestError.message ?? "Unable to start Paystack checkout.");
      toast.error(topUpRequestError.message ?? "Top-up could not start. Please try again.");
    } finally {
      setIsInitializingTopUp(false);
    }
  }

  if (isLoading) {
    return (
      <ProfileSkeleton />
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 text-zinc-950 dark:bg-zinc-950 dark:text-white">
        <div className="w-full max-w-sm rounded-[2rem] border border-red-100 bg-white p-6 text-center shadow-sm dark:border-red-900/50 dark:bg-zinc-900">
          <p className="text-lg font-black">Profile unavailable</p>
          <p className="mt-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">{error}</p>
          <button
            type="button"
            onClick={refetch}
            className="mt-5 h-11 rounded-full bg-zinc-950 px-6 text-sm font-black text-white dark:bg-white dark:text-zinc-950"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-white">
      {isTopUpOpen ? (
        <TopUpModal
          amount={topUpAmount}
          error={topUpError}
          isSubmitting={isInitializingTopUp || isVerifyingPayment}
          onAmountChange={(value) => {
            setTopUpAmount(value);
            setTopUpError(null);
          }}
          onClose={() => {
            if (isInitializingTopUp) return;
            setIsTopUpOpen(false);
            setTopUpError(null);
          }}
          onQuickAmount={(amount) => {
            setTopUpAmount(String(amount));
            setTopUpError(null);
          }}
          onSubmit={handleTopUpSubmit}
        />
      ) : null}
      <TransactionDetailModal
        transaction={selectedTransaction}
        onClose={() => setSelectedTransaction(null)}
      />
      <OrderDetailModal order={selectedOrder} onClose={() => setSelectedOrder(null)} />
      <main className="mx-auto flex max-w-md flex-col gap-5 pb-10">
        <section className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-zinc-900 p-5 text-white shadow-xl shadow-indigo-950/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-white/60">Meal Credits (MC)</p>
              <p className="mt-3 text-5xl font-black tracking-tight">
                {formatMc(wallet.available_balance_mc)}
              </p>
            </div>
            <span className="flex size-12 items-center justify-center rounded-2xl bg-white/10">
              <Wallet className="size-6" />
            </span>
          </div>

          <div className="mt-5 flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3">
            <span className="text-sm text-white/65">Reserved balance</span>
            <span className="text-sm font-black">{formatMc(wallet.reserved_balance_mc)} MC</span>
          </div>

          <button
            type="button"
            onClick={() => setIsTopUpOpen(true)}
            className="mt-5 h-12 w-full rounded-full bg-white text-sm font-black text-zinc-950 transition hover:bg-zinc-100"
          >
            Top Up Wallet
          </button>
        </section>

        <TransactionLedger
          error={transactionsError}
          isLoading={isLoadingTransactions}
          transactions={transactions}
          onRetry={loadTopupTransactions}
          onSelectTransaction={setSelectedTransaction}
          onViewAll={() => navigate("/account/transactions")}
        />

        <section className="rounded-[2rem] border border-transparent bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-lg font-black tracking-tight text-zinc-950 dark:text-white">Recent Orders</p>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Latest marketplace activity</p>
            </div>
            <History className="size-5 text-zinc-400" />
          </div>

          <div className="flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
            {orders.length > 0 ? (
              orders.slice(0, 3).map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedOrder(order)}
                  className="flex w-full items-center justify-between gap-3 py-4 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-zinc-950 dark:text-white">
                      {foodSummary(order)}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      {formatOrderCode(order)} - {formatTransactionDate(order.placed_at ?? order.created_at)}
                    </p>
                    <span
                      className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-black capitalize ${
                        statusStyles[order.status] ?? "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                      }`}
                    >
                      {formatOrderStatus(order.status)}
                    </span>
                  </div>
                  <p className="shrink-0 text-sm font-black text-zinc-950 dark:text-white">
                    {formatMc(order.total_amount_mc)} MC
                  </p>
                </button>
              ))
            ) : (
              <div className="py-8 text-center">
                <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">No orders yet</p>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Your first ChopBox meal will appear here.</p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate("/account/orders")}
            className="mt-2 w-full rounded-full py-3 text-sm font-black text-zinc-950 transition hover:bg-zinc-50 dark:text-white dark:hover:bg-zinc-800"
          >
            View All History
          </button>
        </section>

        <section className="rounded-[2rem] border border-transparent bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <p className="mb-2 text-lg font-black tracking-tight text-zinc-950 dark:text-white">Settings</p>
          <SettingsItem icon={Bell} label="Notification Preferences" />
          <SettingsItem icon={ShieldCheck} label="Terms & Conditions" />
          <SettingsItem icon={LogOut} label="Log Out" onClick={handleLogOut} />
        </section>
      </main>
    </div>
  );
}
