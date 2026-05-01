import { BrowserRouter, Route, Routes, useParams } from "react-router-dom";
import Auth from "@/components/student/Auth";
import Checkout from "@/components/student/Checkout";
import ProfileEdit from "@/components/student/ProfileEdit";
import ProtectedRoute from "@/components/student/ProtectedRoute";
import StudentDashboard from "@/components/student/StudentDashboard";
import StudentLayout from "@/components/student/StudentLayout";
import StudentProfile from "@/components/student/StudentProfile";
import SharedLayout from "@/components/layout/SharedLayout";
import AboutPage from "@/pages/AboutPage";
import ContactPage from "@/pages/ContactPage";

function CheckoutRoute() {
  const { vendorProfileId } = useParams();
  return <Checkout vendorProfileId={vendorProfileId} />;
}

function CartPlaceholder() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="max-w-md rounded-3xl border border-zinc-200 bg-white px-6 py-10 text-center shadow-sm">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-500">
          Cart
        </p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-zinc-950">
          Your cart is warming up.
        </h1>
        <p className="mt-3 text-sm leading-6 text-zinc-500">
          Choose meals from an approved campus kitchen and they will appear here before checkout.
        </p>
      </div>
    </div>
  );
}

export default function StudentApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<StudentLayout />}>
            <Route path="/" element={<StudentDashboard />} />
            <Route path="/cart" element={<CartPlaceholder />} />
            <Route path="/account" element={<StudentProfile />} />
            <Route path="/profile" element={<ProfileEdit />} />
          </Route>
          <Route path="/checkout/:vendorProfileId" element={<CheckoutRoute />} />
        </Route>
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
    </BrowserRouter>
  );
}
