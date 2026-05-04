import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import SharedLayout from "@/components/layout/SharedLayout";
import { ThemeProvider } from "@/components/theme-provider";
import RiderLanding from "@/apps/rider/pages/RiderLanding";

const DeliveryFeed = lazy(() => import("@/components/rider/DeliveryFeed"));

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

export default function RiderApp() {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
      <BrowserRouter>
        <Toaster richColors position="top-center" theme="system" />
        <Suspense fallback={<RiderRouteFallback />}>
          <Routes>
            <Route path="/" element={<DeliveryFeed />} />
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
