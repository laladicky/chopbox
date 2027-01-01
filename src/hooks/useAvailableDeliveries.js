import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { claimRiderJob, getRiderAvailableJobs, getRiderProfile, setRiderOnlineState } from "@/services/api";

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
  const [isOnline, setIsOnline] = useState(null);
  const [isChangingOnline, setIsChangingOnline] = useState(false);
  const riderProfileIdRef = useRef(null);
  const refreshRef = useRef(null);
  // Bumped when the rider flips the switch, so an older refresh cannot undo it.
  const onlineVersionRef = useRef(0);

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
    const onlineVersion = onlineVersionRef.current;
    const rows = await getRiderAvailableJobs();

    if (onlineVersion !== onlineVersionRef.current) {
      return [];
    }

    setJobs(Array.isArray(rows) ? rows : []);
    return Array.isArray(rows) ? rows : [];
  }, []);

  const loadOnlineState = useCallback(async () => {
    const onlineVersion = onlineVersionRef.current;
    const profile = await getRiderProfile();

    if (onlineVersion !== onlineVersionRef.current) {
      return null;
    }

    setIsOnline(profile.is_online);
    return profile.is_online;
  }, []);

  const refresh = useCallback(async ({ quiet = false } = {}) => {
    const onlineVersion = onlineVersionRef.current;

    try {
      if (quiet) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      const [nextActiveOrder, nextIsOnline] = await Promise.all([
        loadActiveOrder(),
        loadOnlineState(),
      ]);

      if (nextActiveOrder) {
        setJobs([]);
        return { activeOrder: nextActiveOrder, jobs: [] };
      }

      if (nextIsOnline === null) {
        return { activeOrder: null, jobs: [] };
      }

      if (!nextIsOnline) {
        setJobs([]);
        return { activeOrder: null, jobs: [] };
      }

      const nextJobs = await loadJobs();
      return { activeOrder: null, jobs: nextJobs };
    } catch (err) {
      // The rider flipped the switch mid-refresh, so this failure is out of date.
      if (onlineVersion !== onlineVersionRef.current) {
        return { activeOrder: null, jobs: [] };
      }

      const message = err instanceof Error ? err.message : "Could not load rider deliveries.";
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [loadActiveOrder, loadJobs, loadOnlineState]);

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

  const changeOnlineState = useCallback(async (nextIsOnline) => {
    setIsChangingOnline(true);

    try {
      await setRiderOnlineState({ is_online: nextIsOnline });
      onlineVersionRef.current += 1;
      setIsOnline(nextIsOnline);
      setError(null);

      if (!nextIsOnline) {
        setJobs([]);
      }

      toast.success(nextIsOnline ? "You're online. New pickups will show here." : "You're offline. You won't get new pickups.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not change your online status.");
      return;
    } finally {
      setIsChangingOnline(false);
    }

    if (nextIsOnline) {
      // A failed refresh already shows its own error on the page.
      await refresh({ quiet: true }).catch(() => null);
    }
  }, [refresh]);

  return {
    isOnline,
    isChangingOnline,
    changeOnlineState,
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
