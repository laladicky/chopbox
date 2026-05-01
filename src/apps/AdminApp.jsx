import { BrowserRouter } from "react-router-dom";
import AdminDashboard from "@/apps/admin/components/AdminDashboard";
import AdminLogin from "@/apps/admin/components/AdminLogin";
import useAdminAuth from "@/apps/admin/hooks/useAdminAuth";

function AdminRoot() {
  const { isAdmin, isLoading, error, refreshAdminAuth } = useAdminAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100">
        <div className="rounded-3xl border border-white/10 bg-white/5 px-6 py-5 text-sm shadow-2xl">
          Checking admin access...
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return <AdminLogin initialError={error} onLoginSuccess={refreshAdminAuth} />;
  }

  return <AdminDashboard />;
}

export default function AdminApp() {
  return (
    <BrowserRouter>
      <AdminRoot />
    </BrowserRouter>
  );
}
