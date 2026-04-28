import { Button } from "@/components/ui/button";

export default function Navbar() {
  const isProd = window.location.hostname.endsWith("chopbox.club");
  const studentHref = isProd ? "https://chopbox.club" : "/";
  const studentAuthHref = isProd ? "https://chopbox.club/auth" : "/auth";
  const vendorHref = isProd
    ? "https://vendor.chopbox.club"
    : "http://vendor.localhost:5173";
  const riderHref = isProd
    ? "https://rider.chopbox.club"
    : "http://rider.localhost:5173";

  return (
    <header className="fixed inset-x-0 top-0 border-b bg-background/80 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-8">
        <a href={studentHref} className="text-lg font-bold tracking-tight">
          ChopBox
        </a>

        <div className="flex items-center gap-2">
          <Button asChild size="sm">
            <a href={studentAuthHref}>For Students</a>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href={vendorHref}>Vendors</a>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href={riderHref}>Riders</a>
          </Button>
        </div>
      </nav>
    </header>
  );
}
