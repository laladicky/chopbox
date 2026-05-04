import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import SharedLayout from "@/components/layout/SharedLayout";
import { ThemeProvider } from "@/components/theme-provider";
import RiderLanding from "@/apps/rider/pages/RiderLanding";
import { getRiderProfile, getSession } from "@/services/api";

const DeliveryFeed = lazy(() => import("@/components/rider/DeliveryFeed"));
const PendingApproval = lazy(() => import("@/components/rider/PendingApproval"));
const RiderWallet = lazy(() => import("@/components/rider/RiderWallet"));
const RiderAuth = lazy(() => import("@/apps/rider/pages/RiderAuth"));
const RiderOnboarding = lazy(() => import("@/apps/rider/pages/RiderOnboarding"));

function RiderRouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 text-white">
      <div className="flex flex-col items-center gap-4">
        <p className="text-4xl font-extrabold tracking-tight text-orange-500">
          ChopBox
        </p>
        <div className="h-2 w-40 overflow-hidden rounded-full bg-zinc-800">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-orange-500" />
        </div>
      </div>
    </div>
  );
}

function RiderAccessBlocked({ message }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 text-white">
      <div className="max-w-md rounded-[2rem] border border-white/10 bg-white/[0.06] p-6 text-center shadow-2xl shadow-black/30">
        <p className="text-3xl font-black tracking-tight text-orange-400">ChopBox</p>
        <h1 className="mt-4 text-2xl font-black">Rider access blocked</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">{message}</p>
        <a
          href="/auth"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-2xl bg-orange-500 px-5 text-sm font-black text-white transition hover:bg-orange-400"
        >
          Back to Rider Login
        </a>
      </div>
    </main>
  );
}

function RiderOnboardingGate({ children }) {
  const [state, setState] = useState({
    isLoading: true,
    hasSession: false,
    profile: null,
    error: null,
  });

  useEffect(() => {
    let isMounted = true;

    async function checkRiderAccess() {
      try {
        const session = await getSession();

        if (!isMounted) return;

        if (!session) {
          setState({
            isLoading: false,
            hasSession: false,
            profile: null,
            error: null,
          });
          return;
        }

        const profile = await getRiderProfile();

        if (!isMounted) return;

        setState({
          isLoading: false,
          hasSession: true,
          profile,
          error: null,
        });
      } catch (err) {
        if (!isMounted) return;

        setState({
          isLoading: false,
          hasSession: true,
          profile: null,
          error: err instanceof Error ? err.message : "Could not verify rider access.",
        });
      }
    }

    checkRiderAccess();

    return () => {
      isMounted = false;
    };
  }, []);

  if (state.isLoading) {
    return <RiderRouteFallback />;
  }

  if (!state.hasSession) {
    return <Navigate to="/auth" replace />;
  }

  if (state.error) {
    return <RiderAccessBlocked message={state.error} />;
  }

  if (!state.profile?.rider_record_exists) {
    return <Navigate to="/onboarding" replace />;
  }

  if (!state.profile?.is_verified) {
    return <PendingApproval profile={state.profile} />;
  }

  return children;
}

export default function RiderApp() {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
      <BrowserRouter>
        <Toaster richColors position="top-center" theme="system" />
        <Suspense fallback={<RiderRouteFallback />}>
          <Routes>
            <Route
              path="/"
              element={(
                <RiderOnboardingGate>
                  <DeliveryFeed />
                </RiderOnboardingGate>
              )}
            />
            <Route
              path="/wallet"
              element={(
                <RiderOnboardingGate>
                  <RiderWallet />
                </RiderOnboardingGate>
              )}
            />
            <Route path="/auth" element={<RiderAuth />} />
            <Route path="/onboarding" element={<RiderOnboarding />} />
            <Route
              path="/landing"
              element={(
                <SharedLayout>
                  <RiderLanding />
                </SharedLayout>
              )}
            />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ThemeProvider>
  );
}
