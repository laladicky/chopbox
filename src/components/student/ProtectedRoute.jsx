import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { supabase, syncSessionToInstallScope } from "@/lib/supabase";

export default function ProtectedRoute({ children }) {
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const loadSession = async () => {
      const { data } = await supabase.auth.getSession();

      if (!isMounted) return;

      setSession(data.session);
      if (data.session) {
        syncSessionToInstallScope(data.session);
      }
      setIsLoading(false);
    };

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) {
        syncSessionToInstallScope(nextSession);
      }
      setIsLoading(false);
    });

    loadSession();

    return () => {
      isMounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fafafa] px-4">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="size-10 animate-spin rounded-full border-4 border-zinc-200 border-t-zinc-950" />
          <p className="text-sm font-medium text-zinc-500">Loading your ChopBox session...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/auth" replace />;
  }

  return children || <Outlet />;
}
