import { BrowserRouter } from "react-router-dom";
import AdminDashboard from "@/apps/admin/components/AdminDashboard";

export default function AdminApp() {
  return (
    <BrowserRouter>
      <AdminDashboard />
    </BrowserRouter>
  );
}
