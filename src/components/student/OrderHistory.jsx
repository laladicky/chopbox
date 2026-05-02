import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, History } from "lucide-react";
import { useNavigate } from "react-router-dom";
import usePageTitle from "@/hooks/usePageTitle";
import { getMyOrders } from "@/services/api";
import {
  foodSummary,
  formatDateTime,
  formatMc,
  formatOrderCode,
  formatOrderStatus,
  OrderDetailModal,
  orderStatusStyles,
  vendorName,
} from "@/components/student/HistoryDetails";

function LoadingRows() {
  return (
    <div className="space-y-3">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="h-24 animate-pulse rounded-[1.5rem] bg-white shadow-sm dark:bg-zinc-900" />
      ))}
    </div>
  );
}

export default function OrderHistory() {
  usePageTitle("ChopBox | Order History");

  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const rows = await getMyOrders({ limit: null });
      setOrders(rows);
    } catch (loadError) {
      setOrders([]);
      setError(loadError.message ?? "Unable to load order history.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-white">
      <OrderDetailModal order={selectedOrder} onClose={() => setSelectedOrder(null)} />
      <main className="mx-auto max-w-5xl px-0 pb-10 md:px-2">
        <button
          type="button"
          onClick={() => navigate("/account/wallet")}
          className="mb-5 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-black text-zinc-800 shadow-sm transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <ArrowLeft className="size-4" />
          Wallet
        </button>

        <section className="mb-6 rounded-[2rem] bg-zinc-950 p-6 text-white shadow-xl shadow-zinc-950/10 dark:bg-white dark:text-zinc-950">
          <div className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-white/10 dark:bg-zinc-950/10">
              <History className="size-6" />
            </span>
            <div>
              <h1 className="text-3xl font-black tracking-tight md:text-4xl">Order History</h1>
              <p className="mt-1 text-sm font-semibold text-white/65 dark:text-zinc-950/60">
                Every ticket, kitchen, and delivery status in one place.
              </p>
            </div>
          </div>
        </section>

        {isLoading ? (
          <LoadingRows />
        ) : error ? (
          <div className="rounded-[2rem] border border-red-100 bg-red-50 p-6 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            <p className="font-black">Order history unavailable</p>
            <p className="mt-2 text-sm leading-6">{error}</p>
            <button
              type="button"
              onClick={loadOrders}
              className="mt-4 rounded-full bg-red-600 px-4 py-2 text-sm font-black text-white transition hover:bg-red-700"
            >
              Try Again
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-[2rem] border border-zinc-200 bg-white p-8 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-lg font-black">No orders yet</p>
            <p className="mt-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              Your ChopBox order tickets will appear here after checkout.
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {orders.map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => setSelectedOrder(order)}
                className="group rounded-[1.5rem] border border-zinc-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-orange-900"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate text-base font-black text-zinc-950 dark:text-white">{foodSummary(order)}</p>
                    <p className="mt-1 truncate text-sm font-semibold text-zinc-500 dark:text-zinc-400">
                      {formatOrderCode(order)} - {vendorName(order)}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-zinc-400 dark:text-zinc-500">
                      {formatDateTime(order.placed_at ?? order.created_at)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-black text-zinc-950 dark:text-white">{formatMc(order.total_amount_mc)} MC</p>
                    <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-black ${orderStatusStyles[order.status] ?? orderStatusStyles.pending}`}>
                      {formatOrderStatus(order.status)}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
