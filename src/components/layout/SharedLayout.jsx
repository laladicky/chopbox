import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";

export default function SharedLayout({ children }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="min-h-screen pt-16">{children}</main>
      <Footer />
    </div>
  );
}
