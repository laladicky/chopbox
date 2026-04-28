import { BrowserRouter, Route, Routes } from "react-router-dom";
import SharedLayout from "@/components/layout/SharedLayout";
import RiderLanding from "@/apps/rider/pages/RiderLanding";

export default function RiderApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={(
            <SharedLayout>
              <RiderLanding />
            </SharedLayout>
          )}
        />
      </Routes>
    </BrowserRouter>
  );
}
