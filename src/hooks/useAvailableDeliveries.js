import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { claimRiderJob, getRiderAvailableJobs } from "@/services/api";

const ACTIVE_RIDER_STATUSES = ["rider_assigned", "picked_up", "in_transit"];

const ACTIVE_ROUTE_SELECT = `
  id,
  order_code,
  status,
  vendor_profile_id,
  student_profile_id,
  delivery_location,
  dropoff_location_id,
  dropoff_location_code,
  dropoff_location_name,
  dropoff_zone,
  dropoff_room_note,
  dropoff_display_address,
  student_username,
  total_amount_mc,
  subtotal_mc,
  delivery_fee_mc,
  placed_at,
  ready_at,
  picked_up_at,
  vendor_profile:profiles!orders_vendor_profile_id_fkey (
    id,
    full_name,
    business_name,
    campus,
    avatar_url,
    phone
  ),
  student_profile:profiles!orders_student_profile_id_fkey (
    id,
    full_name,
    username,
    avatar_url,
    phone
  ),
  order_items (
    id,
    item_name,
    quantity,
    unit_price_mc,
    line_total_mc,
    selected_addons
  )
`;

function isReadyForPickup(order) {
  return order?.status === "ready_for_pickup" && !order?.rider_profile_id;
}

function isClaimedByAnotherRider(order, riderProfileId) {
  return order?.status === "rider_assigned"
    && order?.rider_profile_id
    && order.rider_profile_id !== riderProfileId;
}

function isActiveForCurrentRider(order, riderProfileId) {
  return ACTIVE_RIDER_STATUSES.includes(order?.status)
    && order?.rider_profile_id === riderProfileId;
}

function activeRouteSortScore(order) {
  if (order?.status === "in_transit") return 0;
  if (order?.status === "picked_up") return 1;
  return 2;
}

export default function useAvailableDeliveries() {
  const [jobs, setJobs] = useState([]);
  const [activeOrder, setActiveOrder] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [claimingOrderId, setClaimingOrderId] = useState(null);
  const riderProfileIdRef = useRef(null);
  const refreshRef = useRef(null);

  const loadActiveOrder = useCallback(async () => {
    const { data: authData, error: authError } = await supabase.auth.getUser();

    if (authError || !authData.user) {
      throw new Error("Sign in with a rider account to view deliveries.");
    }

    riderProfileIdRef.current = authData.user.id;

    const { data, error: activeError } = await supabase
      .from("orders")
      .select(ACTIVE_ROUTE_SELECT)
      .eq("rider_profile_id", authData.user.id)
      .in("status", ACTIVE_RIDER_STATUSES)
      .order("placed_at", { ascending: false });

    if (activeError) {
      throw new Error(activeError.message);
    }

    const activeRows = [...(data ?? [])].sort((left, right) => (
      activeRouteSortScore(left) - activeRouteSortScore(right)
    ));
    const nextActiveOrder = activeRows[0] ?? null;

    setActiveOrder(nextActiveOrder);
    return nextActiveOrder;
  }, []);

  const loadJobs = useCallback(async () => {
    const rows = await getRiderAvailableJobs();
    setJobs(Array.isArray(rows) ? rows : []);
    return Array.isArray(rows) ? rows : [];
  }, []);

  const refresh = useCallback(async ({ quiet = false } = {}) => {
    try {
      if (quiet) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      const nextActiveOrder = await loadActiveOrder();

      if (nextActiveOrder) {
        setJobs([]);
        return { activeOrder: nextActiveOrder, jobs: [] };
      }

      const nextJobs = await loadJobs();
      return { activeOrder: null, jobs: nextJobs };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not load rider deliveries.";
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [loadActiveOrder, loadJobs]);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    let isMounted = true;

    refresh().catch((err) => {
      if (isMounted) {
        toast.error(err instanceof Error ? err.message : "Could not load rider deliveries.");
      }
    });

    return () => {
      isMounted = false;
    };
  }, [refresh]);

  useEffect(() => {
    const channel = supabase
      .channel("rider_available_deliveries")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
        },
        async (payload) => {
          const nextOrder = payload.new;
          const riderProfileId = riderProfileIdRef.current;

          if (isClaimedByAnotherRider(nextOrder, riderProfileId)) {
            setJobs((currentJobs) => currentJobs.filter((job) => job.id !== nextOrder.id));
          }

          if (isReadyForPickup(nextOrder)) {
            try {
              await refreshRef.current?.({ quiet: true });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Could not refresh new jobs.");
            }
          }

          if (isActiveForCurrentRider(nextOrder, riderProfileId)) {
            try {
              await loadActiveOrder();
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Could not refresh your active route.");
            }
          }

          if (nextOrder?.rider_profile_id === riderProfileId && !ACTIVE_RIDER_STATUSES.includes(nextOrder?.status)) {
            setActiveOrder(null);
            try {
              await refreshRef.current?.({ quiet: true });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Could not refresh available jobs.");
            }
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
        },
        async (payload) => {
          if (!isReadyForPickup(payload.new)) return;

          try {
            await refreshRef.current?.({ quiet: true });
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not refresh new jobs.");
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadActiveOrder]);

  const acceptDelivery = useCallback(async (orderId) => {
    const normalizedOrderId = String(orderId ?? "").trim();

    if (!normalizedOrderId) {
      throw new Error("Order id is required.");
    }

    setClaimingOrderId(normalizedOrderId);

    try {
      await claimRiderJob({ order_id: normalizedOrderId });
      toast.success("Delivery claimed. Head to the kitchen.");
      await refresh({ quiet: true });
      return { success: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not accept delivery.";
      toast.error(message);
      await refresh({ quiet: true }).catch(() => null);
      return { success: false, error: message };
    } finally {
      setClaimingOrderId(null);
    }
  }, [refresh]);

  return {
    jobs,
    activeOrder,
    isLoading,
    isRefreshing,
    error,
    claimingOrderId,
    refresh,
    acceptDelivery,
  };
}
