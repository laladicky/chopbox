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

  // Update Status Function using the service-role Edge Function workflow.
  const updateApplicationStatus = useCallback(async (applicationId, newStatus) => {
    try {
      const { data, error: functionError } = await supabase.functions.invoke(
        "admin-review-vendor",
        {
          body: {
            applicationId,
            newStatus,
          },
        }
      );

      if (functionError) throw functionError;

      const updatedApplication = data?.data?.application;

      // Optimistically update the local React state.
      setApplications((currentApps) =>
        currentApps.map((app) =>
          app.id === applicationId
            ? { ...app, ...(updatedApplication ?? {}), status: newStatus }
            : app
        )
      );

      return { success: true, data };
    } catch (err) {
      console.error(`Error updating status via Edge Function to ${newStatus}:`, err);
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
