import { NavLink, Outlet, useNavigate, useOutletContext } from "react-router-dom";
import {
  BadgeCheck,
  Banknote,
  Bike,
  ChartColumn,
  ChefHat,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Shield,
  Store,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/theme-toggle";
import { supabase } from "@/lib/supabase";

const baseNavItems = [
  {
    label: "Dashboard",
    to: "/admin/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Insights",
    to: "/admin/insights",
    icon: ChartColumn,
  },
  {
    label: "Vendors",
    to: "/admin/vendor-list",
    icon: ChefHat,
  },
  {
    label: "Riders",
    to: "/admin/rider-list",
    icon: Bike,
  },
  {
    label: "Students",
    to: "/admin/student-list",
    icon: GraduationCap,
  },
  {
    label: "Payouts",
    to: "/admin/payouts",
    icon: Banknote,
  },
  {
    label: "Vendor Approvals",
    to: "/admin/vendors",
    icon: Store,
  },
  {
    label: "Rider Verification",
    to: "/admin/riders",
    icon: BadgeCheck,
  },
];

const staffNavItem = {
  label: "Staff Management",
  to: "/admin/staff",
  icon: UsersRound,
};

function initialsFor(profile) {
  const value = profile?.full_name || profile?.business_name || profile?.email || "Admin";
  return value
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function AdminLayout() {
  const navigate = useNavigate();
  const { profile, role } = useOutletContext();
  const navItems = role === "super_admin" ? [...baseNavItems, staffNavItem] : baseNavItems;

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Admin session ended.");
    navigate("/admin/login", { replace: true });
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
      <div className="flex min-h-screen">
        <aside className="hidden w-[18.5rem] shrink-0 border-r border-zinc-200/80 bg-zinc-950 dark:border-zinc-800 text-white lg:flex lg:flex-col">
          <div className="px-6 pb-7 pt-6">
            <p className="text-2xl font-black tracking-tight">ChopBox</p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.24em] text-zinc-500">
              God Mode
            </p>
          </div>

          <nav className="flex flex-1 flex-col gap-2 px-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    [
                      "group flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition",
                      isActive
                        ? "bg-white text-zinc-950 shadow-xl shadow-black/20"
                        : "text-zinc-400 hover:bg-white/10 hover:text-white",
                    ].join(" ")
                  }
                >
                  <Icon className="size-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="px-4 pb-5">
            <div className="rounded-[1.65rem] border border-white/10 bg-white/[0.06] p-4">
              <div className="flex items-center gap-3">
                <div className="grid size-11 place-items-center rounded-full bg-white text-sm font-black text-zinc-950">
                  {initialsFor(profile)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">
                    {profile?.full_name || profile?.email || "Admin"}
                  </p>
                  <p className="truncate text-xs capitalize text-zinc-500">{role?.replace("_", " ")}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 px-3 py-2 text-xs font-bold text-zinc-300 transition hover:border-red-400/50 hover:bg-red-500/10 hover:text-red-200"
              >
                <LogOut className="size-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-zinc-50/90 dark:border-zinc-800 dark:bg-zinc-950/90 px-4 py-4 backdrop-blur-xl sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 whitespace-nowrap text-[10px] font-black uppercase tracking-[0.16em] text-zinc-500 sm:text-xs sm:tracking-[0.22em] dark:text-zinc-400">
                  <Shield className="size-3.5" />
                  Admin Control Plane
                </div>
                <h1 className="mt-1 truncate text-2xl font-black tracking-tight sm:text-3xl">
                  Mission Control
                </h1>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <ThemeToggle />
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border border-zinc-300 px-4 text-xs font-black transition hover:border-zinc-950 lg:hidden dark:border-zinc-700 dark:hover:border-white"
                >
                  <LogOut className="size-3.5" />
                  Sign Out
                </button>
              </div>
            </div>

            <nav className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    [
                      "shrink-0 rounded-full px-4 py-2 text-xs font-bold transition",
                      isActive
                        ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                        : "bg-white text-zinc-600 shadow-sm hover:text-zinc-950 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white",
                    ].join(" ")
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <Outlet context={{ profile, role }} />
          </main>
        </div>
      </div>
    </div>
  );
}
