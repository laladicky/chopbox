import { useEffect, useRef, useState } from "react";
import {
  Bell,
  ChevronRight,
  History,
  LogOut,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import usePageTitle from "@/hooks/usePageTitle";
import useStudentDashboardData from "@/hooks/useStudentDashboardData";
import { supabase } from "@/lib/supabase";
import { initializePaystackTopup, verifyPaystackTopup } from "@/services/api";

const statusStyles = {
  delivered: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  ready_for_pickup: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  in_transit: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  cancelled: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  pending: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
};

function formatMc(value) {
  return Number(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function formatStatus(status) {
  return String(status ?? "pending").replaceAll("_", " ");
}

function PaymentToast({ toast, onDismiss }) {
  if (!toast) {
    return null;
  }

  const toneClasses = {
    loading: "border-zinc-200 bg-white text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-100",
    error: "border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-100",
  };

  return (
    <div className="fixed inset-x-4 top-20 z-[80] mx-auto max-w-md md:left-auto md:right-6 md:mx-0">
      <div
        className={`rounded-3xl border px-4 py-3 shadow-2xl backdrop-blur-xl ${
          toneClasses[toast.type] ?? toneClasses.loading
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-1 size-2.5 shrink-0 rounded-full ${
              toast.type === "loading"
                ? "animate-pulse bg-orange-500"
                : toast.type === "success"
                  ? "bg-emerald-500"
                  : "bg-red-500"
            }`}
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black">{toast.title}</p>
            {toast.message ? (
              <p className="mt-1 text-xs leading-5 opacity-75">{toast.message}</p>
            ) : null}
          </div>
          {toast.type !== "loading" ? (
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-full px-2 py-1 text-xs font-black opacity-60 transition hover:opacity-100"
            >
              Close
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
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
  const [paymentToast, setPaymentToast] = useState(null);
  const processedReferenceRef = useRef(null);

  useEffect(() => {
    if (!paymentToast || paymentToast.type === "loading") {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setPaymentToast(null);
    }, 6000);

    return () => window.clearTimeout(timeoutId);
  }, [paymentToast]);

  useEffect(() => {
    const reference = searchParams.get("reference") || searchParams.get("trxref");

    if (!reference || processedReferenceRef.current === reference) {
      return;
    }

    processedReferenceRef.current = reference;
    let isMounted = true;

    async function verifyPayment() {
      setIsVerifyingPayment(true);
      setPaymentToast({
        type: "loading",
        title: "Verifying transaction...",
        message: "Confirming your Paystack payment and updating Meal Credits.",
      });

      try {
        await verifyPaystackTopup({ reference });

        if (!isMounted) return;

        await refetch();

        if (!isMounted) return;

        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete("reference");
        nextParams.delete("trxref");
        setSearchParams(nextParams, { replace: true });
        setPaymentToast({
          type: "success",
          title: "Wallet topped up",
          message: "Your Meal Credits balance has been refreshed.",
        });
      } catch (verifyError) {
        if (!isMounted) return;

        setPaymentToast({
          type: "error",
          title: "Payment verification failed",
          message: verifyError.message ?? "We could not confirm this transaction. Please try again.",
        });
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
  }, [refetch, searchParams, setSearchParams]);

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
      setPaymentToast({
        type: "error",
        title: "Top-up could not start",
        message: topUpRequestError.message ?? "Please try again.",
      });
    } finally {
      setIsInitializingTopUp(false);
    }
  }

  if (isLoading) {
    return (
      <>
        <PaymentToast toast={paymentToast} onDismiss={() => setPaymentToast(null)} />
        <ProfileSkeleton />
      </>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 text-zinc-950 dark:bg-zinc-950 dark:text-white">
        <PaymentToast toast={paymentToast} onDismiss={() => setPaymentToast(null)} />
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
      <PaymentToast toast={paymentToast} onDismiss={() => setPaymentToast(null)} />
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
              orders.map((order) => (
                <div key={order.id} className="flex items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-zinc-950 dark:text-white">
                      {order.order_code ?? "ChopBox Order"}
                    </p>
                    <span
                      className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-black capitalize ${
                        statusStyles[order.status] ?? "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                      }`}
                    >
                      {formatStatus(order.status)}
                    </span>
                  </div>
                  <p className="shrink-0 text-sm font-black text-zinc-950 dark:text-white">
                    {formatMc(order.total_amount_mc)} MC
                  </p>
                </div>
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
