import { startTransition, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import PremiumRoleGateway from "./components/PremiumRoleGateway.jsx";
import PublicLandingPage from "./components/PublicLandingPage.jsx";
import PublicVendorApplicationPage from "./components/PublicVendorApplicationPage.jsx";
import StudentDashboard from "./components/StudentDashboard.jsx"; // Import the new UI
import { getRoleAppUrl, roleDashboardPath } from "./lib/appConfig.js";

const ROUTE_TRANSITION = {
  initial: { opacity: 0, y: 18, filter: "blur(12px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  exit: { opacity: 0, y: -14, filter: "blur(10px)" },
  transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
};

const PUBLIC_VARIANTS = {
  "/student": "student",
  "/vendor": "vendor",
  "/rider": "rider",
  "/why-chopbox": "why-chopbox",
  "/how-it-works": "how-it-works",
};

function normalizePathname(pathname) {
  const normalized = String(pathname ?? "/").trim() || "/";
  return normalized.length > 1 && normalized.endsWith("/")
    ? normalized.slice(0, -1)
    : normalized;
}

function roleFromPath(pathname) {
  if (pathname === "/vendor") return "vendor";
  if (pathname === "/rider") return "rider";
  return "student";
}

function buildLandingProps(pathname, navigate, openRoleInterface) {
  const variant = PUBLIC_VARIANTS[pathname] ?? "student";
  const role = roleFromPath(pathname);

  // Home Page configuration
  if (pathname === "/") {
    return {
      variant: "student",
      onNavigate: navigate,
      onPrimaryAction: () => navigate("/student"), // Go straight to dashboard for now
    };
  }

  if (pathname === "/vendor") {
    return {
      variant,
      onNavigate: navigate,
      onPrimaryAction: () => openRoleInterface("vendor"),
    };
  }

  return {
    variant,
    onNavigate: navigate,
    onPrimaryAction: () => openRoleInterface(role),
  };
}

export default function App() {
  const [pathname, setPathname] = useState(() => {
    if (typeof window === "undefined") return "/";
    return normalizePathname(window.location.pathname);
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePopState = () => {
      startTransition(() => {
        setPathname(normalizePathname(window.location.pathname));
      });
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.scrollTo(0, 0);
  }, [pathname]);

  function navigate(nextPath) {
    if (typeof window === "undefined") return;
    const normalized = normalizePathname(nextPath);
    if (normalized === pathname) return;
    window.history.pushState({}, "", normalized);
    startTransition(() => setPathname(normalized));
  }

  function openRoleInterface(role) {
    if (typeof window === "undefined") return;
    const roleUrl = getRoleAppUrl(role, "/");
    if (roleUrl) {
      window.location.assign(roleUrl);
      return;
    }
    navigate(roleDashboardPath(role));
  }

  // --- PAGE ROUTING LOGIC ---

  // Default: Show Home Page (Circular Image & "Sika no Ashi?")
  let page = (
    <PublicLandingPage
      variant="student"
      onNavigate={navigate}
      onPrimaryAction={() => navigate("/student")}
    />
  );

  // Route: Student Dashboard
  if (pathname === "/student") {
    page = (
      <StudentDashboard
        mcBalance="450.00"
        studentName="Jefferson"
      />
    );
  }
  // Route: Role Gateway (if needed later)
  else if (pathname === "/start" || pathname === "/gateway") {
    page = (
      <PremiumRoleGateway
        onEnterRole={openRoleInterface}
        onExploreRole={(role) => navigate(roleDashboardPath(role))}
        onOpenVendorApply={() => navigate("/vendors/apply")}
      />
    );
  }
  // Route: Vendor Applications
  else if (pathname === "/vendors/apply" || pathname === "/vendors/status") {
    page = (
      <PublicVendorApplicationPage
        mode={pathname === "/vendors/status" ? "status" : "apply"}
        onBackHome={() => navigate("/")}
        onOpenStatus={() => navigate("/vendors/status")}
        onOpenApplicationForm={() => navigate("/vendors/apply")}
        onOpenVendorAuth={() => openRoleInterface("vendor")}
      />
    );
  }
  // Route: Other Public Variants (Why ChopBox, etc)
  else if (PUBLIC_VARIANTS[pathname]) {
    page = <PublicLandingPage {...buildLandingProps(pathname, navigate, openRoleInterface)} />;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={ROUTE_TRANSITION.initial}
        animate={ROUTE_TRANSITION.animate}
        exit={ROUTE_TRANSITION.exit}
        transition={ROUTE_TRANSITION.transition}
        className="min-h-screen"
      >
        {page}
      </motion.div>
    </AnimatePresence>
  );
}
