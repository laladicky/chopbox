import { BrowserRouter, Route, Routes } from "react-router-dom";
import SharedLayout from "@/components/layout/SharedLayout";
import AuthPage from "@/pages/AuthPage";
import LandingPage from "@/pages/LandingPage";

export default function StudentApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={(
            <SharedLayout>
              <LandingPage />
            </SharedLayout>
          )}
        />
        <Route
          path="/auth"
          element={(
            <SharedLayout>
              <AuthPage />
            </SharedLayout>
          )}
        />
      </Routes>
    </BrowserRouter>
  );
}
