import AdminApp from "@/apps/AdminApp";
import RiderApp from "@/apps/RiderApp";
import StudentApp from "@/apps/StudentApp";
import VendorApp from "@/apps/VendorApp";

export default function App() {
  const hostname = window.location.hostname;

  if (hostname.includes("vendor")) {
    return <VendorApp />;
  }

  if (hostname.includes("rider")) {
    return <RiderApp />;
  }

  if (hostname.includes("admin")) {
    return <AdminApp />;
  }

  return <StudentApp />;
}
