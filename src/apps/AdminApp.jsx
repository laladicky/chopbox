import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AdminDashboard from "@/apps/admin/components/AdminDashboard";
import AdminLogin from "@/apps/admin/components/AdminLogin";
import AdminProtectedRoute from "@/apps/admin/components/AdminProtectedRoute";

export default function AdminApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<AdminLogin />} />
        <Route
          path="/admin"
          element={(
            <AdminProtectedRoute>
              <AdminDashboard />
            </AdminProtectedRoute>
          )}
        />
        <Route path="/" element={<Navigate to="/admin" replace />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
