import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { getSuspendedVendorIds } from "@/services/suspensions";

const DEFAULT_HERO_IMAGES = [
  "linear-gradient(135deg, rgba(15,23,42,0.95), rgba(22,101,52,0.78)), radial-gradient(circle at 20% 20%, rgba(251,146,60,0.55), transparent 34%)",
  "linear-gradient(135deg, rgba(24,24,27,0.96), rgba(127,29,29,0.72)), radial-gradient(circle at 78% 18%, rgba(250,204,21,0.42), transparent 32%)",
  "linear-gradient(135deg, rgba(9,9,11,0.96), rgba(21,94,117,0.72)), radial-gradient(circle at 24% 72%, rgba(16,185,129,0.42), transparent 30%)",
];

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
    startingFromMc: row.startingFromMc ?? null,
    menuImageUrl: row.menuImageUrl ?? null,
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
    .order("approved_at", { ascending: false, nullsFirst: false });

  if (error) throw error;

  return data ?? [];
}

async function fetchMenuSummaries(vendorIds) {
  if (vendorIds.length === 0) {
    return {
      byVendorId: new Map(),
      heroImages: [],
    };
  }

  const { data, error } = await supabase
    .from("vendor_menu_items")
    .select("vendor_profile_id, price_mc, image_url, is_active")
    .in("vendor_profile_id", vendorIds)
    .eq("is_active", true);

  if (error) throw error;

  const byVendorId = new Map();
  const heroImages = [];

  for (const item of data ?? []) {
    const vendorId = item.vendor_profile_id;
    const price = Number(item.price_mc);
    const current = byVendorId.get(vendorId) ?? {
      startingFromMc: null,
      menuImageUrl: null,
    };

    if (Number.isFinite(price)) {
      current.startingFromMc =
        current.startingFromMc == null ? price : Math.min(current.startingFromMc, price);
    }

    if (item.image_url && !current.menuImageUrl) {
      current.menuImageUrl = item.image_url;
    }

    if (item.image_url && heroImages.length < 4 && !heroImages.includes(item.image_url)) {
      heroImages.push(item.image_url);
    }

    byVendorId.set(vendorId, current);
  }

  return {
    byVendorId,
    heroImages,
  };
}

async function loadActiveVendorFeed() {
  let rows;

  try {
    rows = await fetchDirectVendors();

    if (!rows || rows.length === 0) {
      // If RLS returns nothing, fall back to the secure Edge Function
      rows = await fetchDirectoryVendors();
    }
  } catch {
    rows = await fetchDirectoryVendors();
  }

  const approvedVendors = rows
    .map(normalizeVendor)
    .filter((vendor) => vendor.id && vendor.isApproved);

  const [{ byVendorId, heroImages }, suspendedIds] = await Promise.all([
    fetchMenuSummaries(approvedVendors.map((vendor) => vendor.id)),
    getSuspendedVendorIds(),
  ]);

  return {
    heroImages: heroImages.length > 0 ? heroImages : DEFAULT_HERO_IMAGES,
    vendors: approvedVendors.map((vendor) => {
      const menuSummary = byVendorId.get(vendor.id) ?? {};

      return {
        ...vendor,
        imageUrl: vendor.imageUrl ?? menuSummary.menuImageUrl ?? null,
        menuImageUrl: menuSummary.menuImageUrl ?? null,
        startingFromMc: menuSummary.startingFromMc ?? null,
        isSuspended: suspendedIds.has(vendor.id),
      };
    }).sort((left, right) => Number(left.isSuspended) - Number(right.isSuspended)),
  };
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
  const [heroImages, setHeroImages] = useState(DEFAULT_HERO_IMAGES);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchVendors = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const feed = await loadActiveVendorFeed();
      setVendors(feed.vendors);
      setHeroImages(feed.heroImages);
    } catch (fetchError) {
      setVendors([]);
      setHeroImages(DEFAULT_HERO_IMAGES);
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
        const feed = await loadActiveVendorFeed();

        if (!isMounted) return;

        setVendors(feed.vendors);
        setHeroImages(feed.heroImages);
      } catch (fetchError) {
        if (!isMounted) return;

        setVendors([]);
        setHeroImages(DEFAULT_HERO_IMAGES);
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
    heroImages,
    isLoading,
    error,
    refetch: fetchVendors,
  };
}

export default useActiveVendors;
