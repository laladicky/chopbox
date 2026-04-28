import { BrowserRouter, Route, Routes } from "react-router-dom";
import VendorLanding from "@/apps/vendor/pages/VendorLanding";

export default function VendorApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<VendorLanding />} />
      </Routes>
    </BrowserRouter>
  );
}
