export default function Footer() {
  const isProd = window.location.hostname.endsWith("chopbox.club");
  const contactHref = isProd
    ? "https://chopbox.club/contact"
    : "http://localhost:5173/contact";

  return (
    <footer className="border-t bg-background text-muted-foreground">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 text-sm md:flex-row md:items-center md:justify-between md:px-8">
        <p>&copy; 2026 ChopBox. All rights reserved.</p>

        <nav className="flex flex-wrap items-center gap-4">
          <a href={contactHref} className="hover:text-foreground">
            Contact Us
          </a>
          <a href="#" className="hover:text-foreground">
            Terms of Service
          </a>
          <a href="#" className="hover:text-foreground">
            Privacy Policy
          </a>
        </nav>
      </div>
    </footer>
  );
}
