import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export function useAdminAuth() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const checkAdminAuth = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user?.id) {
        setIsAdmin(false);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      setIsAdmin(profile?.role === "admin");
    } catch (authError) {
      setIsAdmin(false);
      setError(authError.message ?? "Unable to verify admin access.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAdminAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      window.setTimeout(() => {
        checkAdminAuth();
      }, 0);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [checkAdminAuth]);

  return {
    isAdmin,
    isLoading,
    error,
    refreshAdminAuth: checkAdminAuth,
  };
}

export default useAdminAuth;
