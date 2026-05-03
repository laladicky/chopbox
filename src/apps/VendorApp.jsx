import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import SharedLayout from "@/components/layout/SharedLayout";
import { ThemeProvider } from "@/components/theme-provider";

const KitchenDetailsWizard = lazy(() => import("@/apps/vendor/pages/KitchenDetailsWizard"));
const KitchenDisplay = lazy(() => import("@/components/vendor/KitchenDisplay"));
const MenuManager = lazy(() => import("@/components/vendor/MenuManager"));
const ProtectedRoute = lazy(() => import("@/components/student/ProtectedRoute"));
const VendorApplicationSuccess = lazy(() => import("@/apps/vendor/pages/VendorApplicationSuccess"));
const VendorAuth = lazy(() => import("@/apps/vendor/pages/VendorAuth"));
const VendorLanding = lazy(() => import("@/apps/vendor/pages/VendorLanding"));
const VendorLayout = lazy(() => import("@/components/vendor/VendorLayout"));

function VendorRouteFallback() {
  return (
    <div className="dark flex min-h-screen items-center justify-center bg-zinc-950 px-4 text-zinc-50">
      <div className="flex w-full max-w-xs flex-col items-center gap-5 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl border border-lime-300/30 bg-zinc-900 font-mono text-lg font-black text-lime-300 shadow-2xl shadow-black/40">
          KDS
        </div>
        <div className="w-full space-y-3">
          <p className="font-mono text-sm uppercase tracking-[0.3em] text-zinc-400">
            Initializing KDS...
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-lime-300" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VendorApp() {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
      <BrowserRouter>
        <Toaster richColors position="top-center" theme="dark" />
        <Suspense fallback={<VendorRouteFallback />}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route element={<VendorLayout />}>
                <Route path="/" element={<KitchenDisplay />} />
                <Route path="/menu" element={<MenuManager />} />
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
                <SharedLayout>
                  <KitchenDetailsWizard />
                </SharedLayout>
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
