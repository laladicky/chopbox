import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export function useVendorApplications() {
  const [applications, setApplications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchApplications = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    const { data, error: fetchError } = await supabase
      .from("vendor_applications")
      .select("*")
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
      setApplications([]);
      setIsLoading(false);
      return;
    }

    setApplications(data ?? []);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadApplications() {
      setIsLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from("vendor_applications")
        .select("*")
        .order("created_at", { ascending: false });

      if (!isMounted) {
        return;
      }

      if (fetchError) {
        setError(fetchError.message);
        setApplications([]);
        setIsLoading(false);
        return;
      }

      setApplications(data ?? []);
      setIsLoading(false);
    }

    loadApplications();

    return () => {
      isMounted = false;
    };
  }, []);

  // Update Status Function using the Database RPC
  const updateApplicationStatus = useCallback(async (applicationId, newStatus) => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user?.id) throw new Error("Admin user session not found.");

      // If we are approving/rejecting, we use the dedicated RPC workflow.
      const { data, error: rpcError } = await supabase.rpc(
        "admin_review_vendor_application",
        {
          p_application_id: applicationId,
          p_actor_profile_id: user.id,
          p_status: newStatus,
          p_note: `${newStatus === "approved" ? "Approved" : "Rejected"} via Admin Dashboard`,
        }
      );

      if (rpcError) throw rpcError;

      // Optimistically update the local React state.
      setApplications((currentApps) =>
        currentApps.map((app) =>
          app.id === applicationId ? { ...app, status: newStatus } : app
        )
      );

      return { success: true, data };
    } catch (err) {
      console.error(`Error updating status via RPC to ${newStatus}:`, err);
      setError(err.message);
      return { success: false, error: err.message };
    }
  }, []);

  return {
    applications,
    isLoading,
    error,
    refetch: fetchApplications,
    updateApplicationStatus,
  };
}

export default useVendorApplications;
