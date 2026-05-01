import { BrowserRouter, Route, Routes } from "react-router-dom";
import StudentDashboard from "@/components/student/StudentDashboard";
import SharedLayout from "@/components/layout/SharedLayout";
import AboutPage from "@/pages/AboutPage";
import AuthPage from "@/pages/AuthPage";
import ContactPage from "@/pages/ContactPage";

export default function StudentApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<StudentDashboard />} />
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
