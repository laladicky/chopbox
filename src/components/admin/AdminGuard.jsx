import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { supabase } from "@/lib/supabase";

function AdminLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0b0b0c] px-6 text-white">
      <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.06] px-7 py-6 shadow-2xl">
        <div className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-orange-300/70 to-transparent" />
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-orange-200/80">
          ChopBox Admin
        </p>
        <div className="mt-4 h-1.5 w-56 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-1/3 animate-pulse rounded-full bg-orange-400" />
        </div>
        <p className="mt-4 text-sm text-zinc-400">Verifying secure access...</p>
      </div>
    </div>
  );
}

function publicRootUrl() {
  if (typeof window === "undefined") return "/";

  const { protocol, hostname, port } = window.location;

  if (hostname === "localhost" || hostname.endsWith(".localhost")) {
    return `${protocol}//localhost${port ? `:${port}` : ""}/`;
  }

  if (hostname.includes("chopbox.club")) {
    return "https://chopbox.club/";
  }

  return "/";
}

export default function AdminGuard() {
  const location = useLocation();
  const [state, setState] = useState({
    isLoading: true,
    isLoggedIn: false,
    isAllowed: false,
    profile: null,
    error: "",
  });

  useEffect(() => {
    let isMounted = true;

    async function checkAdminAccess() {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;

        if (!user?.id) {
          if (isMounted) {
            setState({
              isLoading: false,
              isLoggedIn: false,
              isAllowed: false,
              profile: null,
              error: "",
            });
          }
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("id, role, full_name, business_name, username")
          .eq("id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;

        const isAllowed = ["admin", "super_admin"].includes(profile?.role);

        if (isMounted) {
          setState({
            isLoading: false,
            isLoggedIn: true,
            isAllowed,
            profile: profile ? { ...profile, email: user.email } : null,
            error: "",
          });
        }
      } catch (error) {
        if (isMounted) {
          setState({
            isLoading: false,
            isLoggedIn: false,
            isAllowed: false,
            profile: null,
            error: error.message ?? "Unable to verify admin access.",
          });
        }
      }
    }

    checkAdminAccess();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      window.setTimeout(checkAdminAccess, 0);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (state.isLoading) return <AdminLoader />;

  if (!state.isLoggedIn) {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  if (!state.isAllowed) {
    window.location.assign(publicRootUrl());
    return <AdminLoader />;
  }

  return <Outlet context={{ profile: state.profile, role: state.profile?.role }} />;
}
