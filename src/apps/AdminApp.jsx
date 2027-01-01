import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import AdminGuard from "@/components/admin/AdminGuard";
import AdminLayout from "@/components/admin/AdminLayout";
import { ThemeProvider } from "@/components/theme-provider";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import AdminLogin from "@/pages/admin/AdminLogin";
import Complaints from "@/pages/admin/Complaints";
import FailedTopups from "@/pages/admin/FailedTopups";
import Insights from "@/pages/admin/Insights";
import Payouts from "@/pages/admin/Payouts";
import RiderList from "@/pages/admin/RiderList";
import RiderVerification from "@/pages/admin/RiderVerification";
import StaffManagement from "@/pages/admin/StaffManagement";
import StuckOrders from "@/pages/admin/StuckOrders";
import StudentList from "@/pages/admin/StudentList";
import VendorApprovals from "@/pages/admin/VendorApprovals";
import VendorList from "@/pages/admin/VendorList";

export default function AdminApp() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Toaster richColors position="top-center" />
        <Routes>
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/login" element={<Navigate to="/admin/login" replace />} />

          <Route element={<AdminGuard />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/insights" element={<Insights />} />
              <Route path="/admin/vendor-list" element={<VendorList />} />
              <Route path="/admin/rider-list" element={<RiderList />} />
              <Route path="/admin/student-list" element={<StudentList />} />
              <Route path="/admin/payouts" element={<Payouts />} />
              <Route path="/admin/stuck-orders" element={<StuckOrders />} />
              <Route path="/admin/complaints" element={<Complaints />} />
              <Route path="/admin/failed-topups" element={<FailedTopups />} />
              <Route path="/admin/vendors" element={<VendorApprovals />} />
              <Route path="/admin/riders" element={<RiderVerification />} />
              <Route path="/admin/staff" element={<StaffManagement />} />

              <Route path="/dashboard" element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="/vendors" element={<Navigate to="/admin/vendors" replace />} />
              <Route path="/riders" element={<Navigate to="/admin/riders" replace />} />
              <Route path="/staff" element={<Navigate to="/admin/staff" replace />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
