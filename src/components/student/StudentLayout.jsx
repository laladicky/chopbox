import { useEffect, useMemo, useState } from "react";
import { Home, Settings, WalletCards } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { supabase } from "@/lib/supabase";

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
  {
    label: "Settings",
    href: "/account/settings",
    icon: Settings,
  },
];

function navClassName({ isActive }) {
  return [
    "group flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition",
    isActive
      ? "bg-zinc-950 text-white shadow-lg shadow-zinc-950/10"
      : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950",
  ].join(" ");
}

function mobileNavClassName({ isActive }) {
  return [
    "flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-3 py-2 text-[11px] font-bold transition",
    isActive ? "bg-zinc-950 text-white" : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950",
  ].join(" ");
}

export default function StudentLayout() {
  const [userEmail, setUserEmail] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadUser() {
      const { data } = await supabase.auth.getUser();

      if (isMounted) {
        setUserEmail(data.user?.email ?? "");
      }
    }

    loadUser();

    return () => {
      isMounted = false;
    };
  }, []);

  const profileLabel = useMemo(() => {
    if (!userEmail) return "Student";
    return userEmail.split("@")[0] || "Student";
  }, [userEmail]);

  const initial = profileLabel.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-[#f6f6f3] text-zinc-950">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 border-r border-zinc-200/80 bg-white/90 px-5 py-6 backdrop-blur-xl md:flex md:flex-col">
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
        </nav>

        <div className="mt-auto rounded-3xl border border-zinc-200 bg-zinc-50 p-4">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-zinc-950 text-sm font-black text-white">
              {initial}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-zinc-950">{profileLabel}</p>
              <p className="truncate text-xs text-zinc-500">Student account</p>
            </div>
          </div>
        </div>
      </aside>

      <header className="fixed inset-x-0 top-0 z-40 border-b border-zinc-200/80 bg-white/90 backdrop-blur-xl md:hidden">
        <div className="flex h-16 items-center justify-between px-4">
          <a href="/account" className="text-xl font-black tracking-tight">
            ChopBox
          </a>
          <div className="flex size-10 items-center justify-center rounded-2xl bg-zinc-950 text-sm font-black text-white">
            {initial}
          </div>
        </div>
      </header>

      <main className="min-h-screen overflow-y-auto pt-16 md:pl-72 md:pt-0">
        <div className="mx-auto min-h-screen w-full max-w-[1600px] px-4 pb-28 pt-5 sm:px-6 md:px-8 md:py-8 xl:px-10">
          <Outlet />
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-zinc-200/80 bg-white/95 px-3 py-2 shadow-[0_-16px_40px_rgba(15,23,42,0.08)] backdrop-blur-xl md:hidden">
        <div className="mx-auto flex max-w-md gap-2">
          {navItems.map((item) => {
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
