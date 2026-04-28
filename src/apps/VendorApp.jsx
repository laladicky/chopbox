import { BrowserRouter, Route, Routes } from "react-router-dom";
import SharedLayout from "@/components/layout/SharedLayout";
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
      </Routes>
    </BrowserRouter>
  );
}
