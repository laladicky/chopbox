import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

function getProfile(row) {
  if (Array.isArray(row?.profiles)) {
    return row.profiles[0] ?? {};
  }

  return row?.profiles ?? {};
}

function normalizeVendor(row) {
  const profile = getProfile(row);
  const id = row.profile_id ?? row.id ?? profile.id;
  const businessName = profile.business_name ?? row.business_name ?? profile.full_name ?? "Campus Kitchen";
  const campusZone = profile.campus ?? row.campus ?? "Campus";

  return {
    id,
    profileId: id,
    businessName,
    campusZone,
    description:
      profile.business_description
      ?? row.business_description
      ?? "Verified ChopBox kitchen serving campus-ready meals.",
    imageUrl: profile.avatar_url ?? row.avatar_url ?? row.image_url ?? null,
    isApproved: row.is_approved ?? true,
    isOpen: row.is_open !== false,
  };
}

async function fetchDirectVendors() {
  const { data, error } = await supabase
    .from("vendors")
    .select(`
      profile_id,
      is_approved,
      is_open,
      approved_at,
      profiles!inner (
        id,
        business_name,
        full_name,
        campus,
        business_description,
        avatar_url
      )
    `)
    .eq("is_approved", true)
    .eq("is_open", true)
    .order("approved_at", { ascending: false, nullsFirst: false });

  if (error) throw error;

  return data ?? [];
}

async function fetchDirectoryVendors() {
  const { data, error } = await supabase.functions.invoke("directory-options", {
    body: {
      directory: "vendors",
    },
  });

  if (error) throw error;
  if (data?.error) throw new Error(data.error);

  return data?.data ?? [];
}

export function useActiveVendors() {
  const [vendors, setVendors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchVendors = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      let rows;

      try {
        rows = await fetchDirectVendors();
      } catch {
        rows = await fetchDirectoryVendors();
      }

      const activeVendors = rows
        .map(normalizeVendor)
        .filter((vendor) => vendor.id && vendor.isApproved && vendor.isOpen);

      setVendors(activeVendors);
    } catch (fetchError) {
      setVendors([]);
      setError(fetchError.message ?? "Unable to load active vendors.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadVendors() {
      setIsLoading(true);
      setError(null);

      try {
        let rows;

        try {
          rows = await fetchDirectVendors();
        } catch {
          rows = await fetchDirectoryVendors();
        }

        if (!isMounted) return;

        const activeVendors = rows
          .map(normalizeVendor)
          .filter((vendor) => vendor.id && vendor.isApproved && vendor.isOpen);

        setVendors(activeVendors);
      } catch (fetchError) {
        if (!isMounted) return;

        setVendors([]);
        setError(fetchError.message ?? "Unable to load active vendors.");
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadVendors();

    return () => {
      isMounted = false;
    };
  }, []);

  return {
    vendors,
    isLoading,
    error,
    refetch: fetchVendors,
  };
}

export default useActiveVendors;
