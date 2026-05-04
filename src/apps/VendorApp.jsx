import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import SharedLayout from "@/components/layout/SharedLayout";
import { ThemeProvider } from "@/components/theme-provider";
import { getVendorProfile } from "@/services/api";

const KitchenDetailsWizard = lazy(() => import("@/apps/vendor/pages/KitchenDetailsWizard"));
const KitchenDisplay = lazy(() => import("@/components/vendor/KitchenDisplay"));
const KitchenSettings = lazy(() => import("@/components/vendor/KitchenSettings"));
const MenuManager = lazy(() => import("@/components/vendor/MenuManager"));
const ProtectedRoute = lazy(() => import("@/components/student/ProtectedRoute"));
const VendorWallet = lazy(() => import("@/components/vendor/VendorWallet"));
const VendorApplicationSuccess = lazy(() => import("@/apps/vendor/pages/VendorApplicationSuccess"));
const VendorAuth = lazy(() => import("@/apps/vendor/pages/VendorAuth"));
const VendorLanding = lazy(() => import("@/apps/vendor/pages/VendorLanding"));
const VendorLayout = lazy(() => import("@/components/vendor/VendorLayout"));

function VendorRouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-4 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
      <div className="flex flex-col items-center gap-5">
        <div className="space-y-2 text-center">
          <p className="text-4xl font-extrabold tracking-tight text-orange-500">
            ChopBox
          </p>
          <div className="mx-auto h-2 w-40 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-zinc-950 dark:bg-lime-300" />
          </div>
        </div>
      </div>
    </div>
  );
}

function VendorOnboardingGate({ children }) {
  const [state, setState] = useState({
    isLoading: true,
    shouldRedirect: false,
  });

  useEffect(() => {
    let isMounted = true;

    async function checkVendorRecord() {
      try {
        const profile = await getVendorProfile();

        if (!isMounted) return;

        setState({
          isLoading: false,
          shouldRedirect: Boolean(profile.vendor_record_exists),
        });
      } catch {
        if (!isMounted) return;

        setState({
          isLoading: false,
          shouldRedirect: false,
        });
      }
    }

    checkVendorRecord();

    return () => {
      isMounted = false;
    };
  }, []);

  if (state.isLoading) {
    return <VendorRouteFallback />;
  }

  if (state.shouldRedirect) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default function VendorApp() {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
      <BrowserRouter>
        <Toaster richColors position="top-center" theme="system" />
        <Suspense fallback={<VendorRouteFallback />}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route element={<VendorLayout />}>
                <Route path="/" element={<KitchenDisplay />} />
                <Route path="/menu" element={<MenuManager />} />
                <Route path="/wallet" element={<VendorWallet />} />
                <Route path="/settings" element={<KitchenSettings />} />
              </Route>
            </Route>
            <Route
              path="/landing"
              element={(
                <SharedLayout>
                  <VendorLanding />
                </SharedLayout>
              )}
            />
            <Route
              path="/auth"
              element={(
                <SharedLayout>
                  <VendorAuth />
                </SharedLayout>
              )}
            />
            <Route
              path="/onboarding/kitchen-details"
              element={(
                <VendorOnboardingGate>
                  <SharedLayout>
                    <KitchenDetailsWizard />
                  </SharedLayout>
                </VendorOnboardingGate>
              )}
            />
            <Route
              path="/onboarding/success"
              element={(
                <SharedLayout>
                  <VendorApplicationSuccess />
                </SharedLayout>
              )}
            />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ThemeProvider>
  );
}
