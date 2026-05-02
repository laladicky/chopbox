import { Bell, Home, Moon, Settings, Sun, UserRound, WalletCards } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { ThemeProvider, useTheme } from "@/context/ThemeContext";
import useStudentDashboardData from "@/hooks/useStudentDashboardData";

const navItems = [
  {
    label: "Home",
    href: "/account",
    icon: Home,
  },
  {
    label: "Wallet",
    href: "/account/wallet",
    icon: WalletCards,
  },
];

const settingsItems = [
  {
    label: "Profile",
    href: "/account/settings",
    icon: UserRound,
  },
  {
    label: "Terms of Use",
    href: "/terms",
    icon: Settings,
  },
];

function navClassName({ isActive }) {
  return [
    "group flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition",
    isActive
      ? "bg-zinc-950 text-white shadow-lg shadow-zinc-950/10 dark:bg-white dark:text-zinc-950 dark:shadow-white/5"
      : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white",
  ].join(" ");
}

function mobileNavClassName({ isActive }) {
  return [
    "flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-3 py-2 text-[11px] font-bold transition",
    isActive
      ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
      : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white",
  ].join(" ");
}

function ThemeToggle() {
  const { darkMode, toggleDarkMode } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleDarkMode}
      aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
      className="relative flex h-10 w-[4.5rem] items-center rounded-full border border-zinc-200 bg-zinc-100 p-1 transition dark:border-zinc-800 dark:bg-zinc-900"
    >
      <span
        className={`flex size-8 items-center justify-center rounded-full bg-white text-zinc-950 shadow-sm transition-transform duration-300 dark:bg-zinc-950 dark:text-white ${
          darkMode ? "translate-x-8" : "translate-x-0"
        }`}
      >
        {darkMode ? <Moon className="size-4" /> : <Sun className="size-4" />}
      </span>
    </button>
  );
}

function NotificationBell() {
  return (
    <button
      type="button"
      aria-label="Notifications"
      className="relative flex size-10 items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-100 text-zinc-700 transition hover:bg-zinc-200 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
    >
      <Bell className="size-4" />
      <span className="absolute right-2 top-2 size-2.5 rounded-full bg-red-500 ring-2 ring-zinc-100 dark:ring-zinc-900" />
    </button>
  );
}

function settingsSubNavClassName({ isActive }) {
  return [
    "flex items-center gap-3 rounded-2xl px-3 py-2 text-sm font-semibold transition",
    isActive
      ? "bg-zinc-100 text-zinc-950 dark:bg-zinc-900 dark:text-white"
      : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white",
  ].join(" ");
}

function StudentLayoutShell() {
  const { profile } = useStudentDashboardData();
  const displayName = profile?.full_name || profile?.username || "ChopBox Student";
  const username = profile?.username ? `@${profile.username}` : "@student";
  const location = [profile?.campus, profile?.hall_residence].filter(Boolean).join(" / ");
  const secondaryLabel = location ? `${username} • ${location}` : username;
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-[#f6f6f3] text-zinc-950 transition-colors duration-300 dark:bg-zinc-950 dark:text-white">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 border-r border-zinc-200/80 bg-white/90 px-5 py-6 backdrop-blur-xl transition-colors duration-300 dark:border-zinc-800 dark:bg-zinc-950/90 md:flex md:flex-col">
        <a href="/account" className="text-2xl font-black tracking-tight">
          ChopBox
        </a>

        <nav className="mt-10 flex flex-col gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink key={item.href} to={item.href} className={navClassName} end>
                <Icon className="size-5" />
                {item.label}
              </NavLink>
            );
          })}

          <div className="mt-3 rounded-3xl border border-zinc-200/80 bg-zinc-50/80 p-2 transition-colors duration-300 dark:border-zinc-800 dark:bg-zinc-900/40">
            <div className="mb-1 flex items-center gap-3 px-3 py-2 text-xs font-black uppercase tracking-[0.16em] text-zinc-400">
              <Settings className="size-4" />
              Settings
            </div>
            <div className="space-y-1">
              {settingsItems.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink key={item.href} to={item.href} className={settingsSubNavClassName} end>
                    <Icon className="size-4" />
                    {item.label}
                  </NavLink>
                );
              })}
              <a
                href="mailto:support@chopbox.club"
                className="flex items-center gap-3 rounded-2xl px-3 py-2 text-sm font-semibold text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
              >
                <Bell className="size-4" />
                Contact Us
              </a>
            </div>
          </div>
        </nav>

        <div className="mt-auto rounded-3xl border border-zinc-200 bg-zinc-50 p-4 transition-colors duration-300 dark:border-zinc-800 dark:bg-zinc-900/70">
          <div className="flex items-center gap-3">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={displayName}
                className="size-12 shrink-0 rounded-full object-cover ring-2 ring-white dark:ring-zinc-800"
              />
            ) : (
              <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-sm font-black text-white dark:bg-white dark:text-zinc-950">
                {initial}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-zinc-950 dark:text-white">{displayName}</p>
              <p className="line-clamp-2 text-xs leading-4 text-zinc-500 dark:text-zinc-400">
                {secondaryLabel}
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-zinc-400">Theme</span>
            <div className="flex items-center gap-2">
              <NotificationBell />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </aside>

      <header className="fixed inset-x-0 top-0 z-40 border-b border-zinc-200/80 bg-white/90 backdrop-blur-xl transition-colors duration-300 dark:border-zinc-800 dark:bg-zinc-950/90 md:hidden">
        <div className="flex h-16 items-center justify-between px-4">
          <a href="/account" className="text-xl font-black tracking-tight">
            ChopBox
          </a>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <NotificationBell />
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={displayName}
                className="size-10 rounded-2xl object-cover"
              />
            ) : (
              <div className="flex size-10 items-center justify-center rounded-2xl bg-zinc-950 text-sm font-black text-white dark:bg-white dark:text-zinc-950">
                {initial}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="min-h-screen overflow-y-auto bg-zinc-50 pt-16 transition-colors duration-300 dark:bg-zinc-950 md:pl-72 md:pt-0">
        <div className="mx-auto min-h-screen w-full max-w-[1600px] px-4 pb-28 pt-5 sm:px-6 md:px-8 md:py-8 xl:px-10">
          <Outlet />
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-zinc-200/80 bg-white/95 px-3 py-2 shadow-[0_-16px_40px_rgba(15,23,42,0.08)] backdrop-blur-xl transition-colors duration-300 dark:border-zinc-800 dark:bg-zinc-950/95 md:hidden">
        <div className="mx-auto flex max-w-md gap-2">
          {[...navItems, { label: "Settings", href: "/account/settings", icon: Settings }].map((item) => {
            const Icon = item.icon;

            return (
              <NavLink key={item.href} to={item.href} className={mobileNavClassName} end>
                <Icon className="size-5" />
                {item.label}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function StudentLayout() {
  return (
    <ThemeProvider>
      <StudentLayoutShell />
    </ThemeProvider>
  );
}
