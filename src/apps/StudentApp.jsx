import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { Toaster } from "sonner";
import SharedLayout from "@/components/layout/SharedLayout";

const Auth = lazy(() => import("@/components/student/Auth"));
const Checkout = lazy(() => import("@/components/student/Checkout"));
const ProfileEdit = lazy(() => import("@/components/student/ProfileEdit"));
const ProtectedRoute = lazy(() => import("@/components/student/ProtectedRoute"));
const StudentDashboard = lazy(() => import("@/components/student/StudentDashboard"));
const StudentLayout = lazy(() => import("@/components/student/StudentLayout"));
const StudentProfile = lazy(() => import("@/components/student/StudentProfile"));
const AboutPage = lazy(() => import("@/pages/AboutPage"));
const ContactPage = lazy(() => import("@/pages/ContactPage"));
const OrderHistory = lazy(() => import("@/components/student/OrderHistory"));
const TransactionHistory = lazy(() => import("@/components/student/TransactionHistory"));
const TermsOfUse = lazy(() => import("@/components/student/TermsOfUse"));

function StudentRouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f6f3] px-4 text-zinc-950">
      <div className="flex flex-col items-center gap-5">
        <div className="space-y-2 text-center">
          <p className="text-4xl font-extrabold tracking-tight text-orange-500">
            ChopBox
          </p>
          <div className="mx-auto h-2 w-40 overflow-hidden rounded-full bg-zinc-200">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-zinc-950" />
          </div>
        </div>
      </div>
    </div>
  );
}

function CheckoutRoute() {
  const { vendorProfileId } = useParams();
  return <Checkout vendorProfileId={vendorProfileId} />;
}

export default function StudentApp() {
  return (
    <BrowserRouter>
      <Toaster richColors position="top-center" theme="system" />
      <Suspense fallback={<StudentRouteFallback />}>
        <Routes>
          <Route path="/auth" element={<Auth />} />
          <Route path="/terms" element={<TermsOfUse />} />
          <Route path="/" element={<Navigate to="/account" replace />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<StudentLayout />}>
              <Route path="/account" element={<StudentDashboard />} />
              <Route path="/account/wallet" element={<StudentProfile />} />
              <Route path="/account/orders" element={<OrderHistory />} />
              <Route path="/account/transactions" element={<TransactionHistory />} />
              <Route path="/account/settings" element={<ProfileEdit />} />
            </Route>
          </Route>
          <Route
            path="/checkout/:vendorProfileId"
            element={(
              <ProtectedRoute>
                <CheckoutRoute />
              </ProtectedRoute>
            )}
          />
          <Route
            path="/about"
            element={(
              <SharedLayout>
                <AboutPage />
              </SharedLayout>
            )}
          />
          <Route
            path="/contact"
            element={(
              <SharedLayout>
                <ContactPage />
              </SharedLayout>
            )}
          />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
