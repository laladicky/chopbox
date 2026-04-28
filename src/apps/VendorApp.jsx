import { BrowserRouter, Route, Routes } from "react-router-dom";
import SharedLayout from "@/components/layout/SharedLayout";
import KitchenDetailsWizard from "@/apps/vendor/pages/KitchenDetailsWizard";
import VendorApplicationSuccess from "@/apps/vendor/pages/VendorApplicationSuccess";
import VendorAuth from "@/apps/vendor/pages/VendorAuth";
import VendorLanding from "@/apps/vendor/pages/VendorLanding";

export default function VendorApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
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
    </BrowserRouter>
  );
}
