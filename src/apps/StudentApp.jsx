import { BrowserRouter, Route, Routes, useParams } from "react-router-dom";
import Checkout from "@/components/student/Checkout";
import StudentDashboard from "@/components/student/StudentDashboard";
import StudentProfile from "@/components/student/StudentProfile";
import SharedLayout from "@/components/layout/SharedLayout";
import AboutPage from "@/pages/AboutPage";
import AuthPage from "@/pages/AuthPage";
import ContactPage from "@/pages/ContactPage";

function CheckoutRoute() {
  const { vendorProfileId } = useParams();
  return <Checkout vendorProfileId={vendorProfileId} />;
}

export default function StudentApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<StudentDashboard />} />
        <Route path="/profile" element={<StudentProfile />} />
        <Route path="/checkout/:vendorProfileId" element={<CheckoutRoute />} />
        <Route
          path="/auth"
          element={(
            <SharedLayout>
              <AuthPage />
            </SharedLayout>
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
    </BrowserRouter>
  );
}
