import { BrowserRouter, Route, Routes, useParams } from "react-router-dom";
import Auth from "@/components/student/Auth";
import Checkout from "@/components/student/Checkout";
import ProfileEdit from "@/components/student/ProfileEdit";
import ProtectedRoute from "@/components/student/ProtectedRoute";
import StudentDashboard from "@/components/student/StudentDashboard";
import StudentProfile from "@/components/student/StudentProfile";
import SharedLayout from "@/components/layout/SharedLayout";
import AboutPage from "@/pages/AboutPage";
import ContactPage from "@/pages/ContactPage";

function CheckoutRoute() {
  const { vendorProfileId } = useParams();
  return <Checkout vendorProfileId={vendorProfileId} />;
}

export default function StudentApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<StudentDashboard />} />
          <Route path="/account" element={<StudentProfile />} />
          <Route path="/profile" element={<ProfileEdit />} />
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
