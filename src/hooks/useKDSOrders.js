import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { playNewOrderChime } from "@/lib/sounds";
import { supabase } from "@/lib/supabase";
import { cancelOrder, getVendorOrders, updateOrderStatus } from "@/services/api";

const ACTIVE_KDS_STATUSES = new Set([
  "placed",
  "accepted",
  "preparing",
  "ready_for_pickup",
  "rider_assigned",
]);

function isActiveKdsOrder(order) {
  return ACTIVE_KDS_STATUSES.has(order?.status);
}

function orderLabel(order) {
  return order?.order_code ? `#${order.order_code}` : `#${String(order?.id ?? "").slice(0, 8).toUpperCase()}`;
}

export default function useKDSOrders(vendorProfileId) {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(vendorProfileId));
  const [error, setError] = useState(null);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [newOrderIds, setNewOrderIds] = useState(() => new Set());
  const refreshRef = useRef(null);

  const refreshOrders = useCallback(async () => {
    if (!vendorProfileId) {
      setOrders([]);
      setIsLoading(false);
      return [];
    }

    const rows = await getVendorOrders(vendorProfileId);
    const activeRows = rows.filter(isActiveKdsOrder);

    setOrders(activeRows);
    return activeRows;
  }, [vendorProfileId]);

  useEffect(() => {
    refreshRef.current = refreshOrders;
  }, [refreshOrders]);

  useEffect(() => {
    let isMounted = true;

    async function loadOrders() {
      if (!vendorProfileId) {
        setOrders([]);
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setError(null);
        const rows = await getVendorOrders(vendorProfileId);

        if (!isMounted) return;

        setOrders(rows.filter(isActiveKdsOrder));
      } catch (err) {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : "Unable to load KDS orders.");
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadOrders();

    return () => {
      isMounted = false;
    };
  }, [vendorProfileId]);

  useEffect(() => {
    if (!vendorProfileId) return undefined;

    const channel = supabase
      .channel(`kds_orders:${vendorProfileId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
          filter: `vendor_profile_id=eq.${vendorProfileId}`,
        },
        async (payload) => {
          const nextOrder = payload.new;

          if (isActiveKdsOrder(nextOrder)) {
            setOrders((currentOrders) => {
              if (currentOrders.some((order) => order.id === nextOrder.id)) {
                return currentOrders;
              }

              return [...currentOrders, nextOrder];
            });
            toast.success(`New order received: ${orderLabel(nextOrder)}`);
            playNewOrderChime();
            setNewOrderIds((ids) => new Set(ids).add(nextOrder.id));
          }

          try {
            await refreshRef.current?.();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not refresh the new order.");
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `vendor_profile_id=eq.${vendorProfileId}`,
        },
        async (payload) => {
          const nextOrder = payload.new;

          if (nextOrder.status === "picked_up") {
            toast(`Sent off! ${orderLabel(nextOrder)}`);
          }

          setOrders((currentOrders) => {
            if (!isActiveKdsOrder(nextOrder)) {
              return currentOrders.filter((order) => order.id !== nextOrder.id);
            }

            const hasOrder = currentOrders.some((order) => order.id === nextOrder.id);
            if (!hasOrder) {
              return [...currentOrders, nextOrder];
            }

            return currentOrders.map((order) => (
              order.id === nextOrder.id ? { ...order, ...nextOrder } : order
            ));
          });

          try {
            await refreshRef.current?.();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not refresh order updates.");
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [vendorProfileId]);

  const advanceOrderStatus = useCallback(async (order, nextStatus) => {
    const orderId = order?.id;
    const previousOrders = orders;

    if (!orderId) {
      return { success: false, error: "Order id is required." };
    }

    setUpdatingOrderId(orderId);

    try {
      if (order.status === "placed" && nextStatus === "preparing") {
        setOrders((currentOrders) => currentOrders.map((currentOrder) => (
          currentOrder.id === orderId ? { ...currentOrder, status: "accepted" } : currentOrder
        )));
        await updateOrderStatus(orderId, "accepted");
      }

      setOrders((currentOrders) => currentOrders.map((currentOrder) => (
        currentOrder.id === orderId ? { ...currentOrder, status: nextStatus } : currentOrder
      )).filter(isActiveKdsOrder));

      await updateOrderStatus(orderId, nextStatus);
      await refreshOrders();

      return { success: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not update order status.";
      setOrders(previousOrders);
      toast.error(message);
      return { success: false, error: message };
    } finally {
      setUpdatingOrderId(null);
    }
  }, [orders, refreshOrders]);

  const cancelKitchenOrder = useCallback(async (order, reason) => {
    const orderId = order?.id;
    const previousOrders = orders;

    if (!orderId) {
      return { success: false, error: "Order id is required." };
    }

    setUpdatingOrderId(orderId);

    try {
      setOrders((currentOrders) => currentOrders.filter((currentOrder) => currentOrder.id !== orderId));
      await cancelOrder(orderId, reason);
      await refreshOrders();

      return { success: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not cancel order.";
      setOrders(previousOrders);
      toast.error(message);
      return { success: false, error: message };
    } finally {
      setUpdatingOrderId(null);
    }
  }, [orders, refreshOrders]);

  return {
    orders,
    isLoading,
    error,
    updatingOrderId,
    newOrderIds,
    refreshOrders,
    advanceOrderStatus,
    cancelKitchenOrder,
  };
}
