import { BrowserRouter, Route, Routes } from "react-router-dom";
import RiderLanding from "@/apps/rider/pages/RiderLanding";

export default function RiderApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RiderLanding />} />
      </Routes>
    </BrowserRouter>
  );
}
