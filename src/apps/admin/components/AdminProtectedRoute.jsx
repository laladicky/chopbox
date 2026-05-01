import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { supabase } from "@/lib/supabase";

export default function AdminProtectedRoute({ children }) {
  const location = useLocation();
  const [authState, setAuthState] = useState({
    isLoading: true,
    isAllowed: false,
    reason: "",
  });

  useEffect(() => {
    let isMounted = true;

    async function verifyAdminAccess() {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (!isMounted) {
        return;
      }

      if (userError || !user?.id) {
        setAuthState({
          isLoading: false,
          isAllowed: false,
          reason: "Please sign in with an admin account.",
        });
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (!isMounted) {
        return;
      }

      if (profileError || profile?.role !== "admin") {
        setAuthState({
          isLoading: false,
          isAllowed: false,
          reason: "This account does not have admin access.",
        });
        return;
      }

      setAuthState({
        isLoading: false,
        isAllowed: true,
        reason: "",
      });
    }

    verifyAdminAccess();

    return () => {
      isMounted = false;
    };
  }, []);

  if (authState.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100">
        <div className="rounded-3xl border border-white/10 bg-white/5 px-6 py-5 text-sm shadow-2xl">
          Checking admin access...
        </div>
      </div>
    );
  }

  if (!authState.isAllowed) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
          reason: authState.reason,
        }}
      />
    );
  }

  return children;
}
