import { Button } from "@/components/ui/button";

export default function Navbar() {
  return (
    <header className="fixed inset-x-0 top-0 border-b bg-background/80 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-8">
        <a href="/" className="text-lg font-bold tracking-tight">
          ChopBox
        </a>

        <div className="flex items-center gap-2">
          <Button asChild size="sm">
            <a href="/auth">For Students</a>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href="http://vendor.localhost:5173">Vendors</a>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href="http://rider.localhost:5173">Riders</a>
          </Button>
        </div>
      </nav>
    </header>
  );
}
