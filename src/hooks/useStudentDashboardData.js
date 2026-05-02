import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { getMyOrders } from "@/services/api";

const emptyWallet = {
  available_balance_mc: 0,
  reserved_balance_mc: 0,
};

async function fetchAuthenticatedStudentData() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user?.id) throw new Error("Please sign in to view your profile.");

  const profileQuery = supabase
    .from("profiles")
    .select("id, full_name, username, phone, campus, hall_residence, avatar_url")
    .eq("id", user.id)
    .single();

  const walletQuery = supabase
    .from("wallet_accounts")
    .select("available_balance_mc, reserved_balance_mc")
    .eq("profile_id", user.id)
    .maybeSingle();

  const ordersQuery = getMyOrders({ limit: 3 });

  const unreadNotificationsQuery = supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", user.id)
    .eq("is_read", false);

  const openIssuesQuery = supabase
    .from("order_issues")
    .select("id", { count: "exact", head: true })
    .eq("reported_by_profile_id", user.id)
    .eq("status", "open");

  const [
    profileResult,
    walletResult,
    orders,
    unreadNotificationsResult,
    openIssuesResult,
  ] = await Promise.all([
    profileQuery,
    walletQuery,
    ordersQuery,
    unreadNotificationsQuery,
    openIssuesQuery,
  ]);

  if (profileResult.error) throw profileResult.error;
  if (walletResult.error) throw walletResult.error;
  if (unreadNotificationsResult.error) throw unreadNotificationsResult.error;
  if (openIssuesResult.error) throw openIssuesResult.error;

  return {
    profile: {
      ...profileResult.data,
      email: user.email ?? null,
    },
    wallet: walletResult.data ?? emptyWallet,
    orders,
    actionItems: {
      unreadNotificationsCount: unreadNotificationsResult.count ?? 0,
      openIssuesCount: openIssuesResult.count ?? 0,
    },
  };
}

export function useStudentDashboardData() {
  const [profile, setProfile] = useState(null);
  const [wallet, setWallet] = useState(emptyWallet);
  const [orders, setOrders] = useState([]);
  const [actionItems, setActionItems] = useState({
    unreadNotificationsCount: 0,
    openIssuesCount: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await fetchAuthenticatedStudentData();

      setProfile(data.profile);
      setWallet(data.wallet);
      setOrders(data.orders);
      setActionItems(data.actionItems);
    } catch (fetchError) {
      setProfile(null);
      setWallet(emptyWallet);
      setOrders([]);
      setActionItems({
        unreadNotificationsCount: 0,
        openIssuesCount: 0,
      });
      setError(fetchError.message ?? "Unable to load student profile data.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      setIsLoading(true);
      setError(null);

      try {
        const data = await fetchAuthenticatedStudentData();

        if (!isMounted) return;

        setProfile(data.profile);
        setWallet(data.wallet);
        setOrders(data.orders);
        setActionItems(data.actionItems);
      } catch (fetchError) {
        if (!isMounted) return;

        setProfile(null);
        setWallet(emptyWallet);
        setOrders([]);
        setActionItems({
          unreadNotificationsCount: 0,
          openIssuesCount: 0,
        });
        setError(fetchError.message ?? "Unable to load student profile data.");
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, []);

  return {
    profile,
    wallet,
    orders,
    actionItems,
    isLoading,
    error,
    refetch,
  };
}

export default useStudentDashboardData;
