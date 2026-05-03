import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Menu } from "lucide-react";

export default function Navbar() {
  const hostname = window.location.hostname;
  const isProd = hostname.endsWith("chopbox.club");
  const isVendor = hostname.includes("vendor");
  const isRider = hostname.includes("rider");
  const isStudent = !isVendor && !isRider;
  const studentHref = isProd ? "https://chopbox.club" : "http://localhost:5173";
  const studentAuthHref = isProd
    ? "https://chopbox.club/auth"
    : "http://localhost:5173/auth";
  const vendorHref = isProd
    ? "https://vendor.chopbox.club"
    : "http://vendor.localhost:5173";
  const riderHref = isProd
    ? "https://rider.chopbox.club"
    : "http://rider.localhost:5173";

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b bg-background/80 text-foreground backdrop-blur-md transition-colors duration-300">
      <nav className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 md:px-8">
        <a
          href={studentHref}
          className="text-lg font-bold tracking-tight text-foreground"
        >
          ChopBox
        </a>

        <div className="hidden md:flex md:items-center md:gap-6">
          <Button asChild variant={isStudent ? "default" : "ghost"} size="sm">
            <a href={studentAuthHref}>For Students</a>
          </Button>
          <Button asChild variant={isVendor ? "default" : "ghost"} size="sm">
            <a href={vendorHref}>Vendors</a>
          </Button>
          <Button asChild variant={isRider ? "default" : "ghost"} size="sm">
            <a href={riderHref}>Riders</a>
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="flex md:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="size-5" />
          </Button>
        </div>
      </nav>
    </header>
  );
}
