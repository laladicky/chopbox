import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ChevronDown, LogOut, RefreshCw } from "lucide-react";
import SuspendedNotice from "@/components/SuspendedNotice";
import { ThemeToggle } from "@/components/theme-toggle";
import useMySuspension from "@/hooks/useMySuspension";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getVendorProfile, signOut, updateVendorState } from "@/services/api";

function VendorAvatar({ profile, size = "md" }) {
  const name = profile?.business_name || "Vendor";
  const initial = name.trim().charAt(0).toUpperCase() || "V";
  const sizeClass = size === "lg" ? "size-11 text-base" : "size-9 text-sm";

  if (profile?.avatar_url) {
    return (
      <img
        src={profile.avatar_url}
        alt={`${name} logo`}
        className={`${sizeClass} rounded-full border border-zinc-200 object-cover dark:border-zinc-700`}
      />
    );
  }

  return (
    <div className={`${sizeClass} flex items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 font-black text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100`}>
      {initial}
    </div>
  );
}

function StoreStatusToggle({ isOpen, isSaving, onToggle }) {
  return (
    <div className="flex w-full items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-3 py-2 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 sm:w-auto">
      <span
        className={`text-sm font-black uppercase tracking-[0.18em] ${
          isOpen
            ? "text-emerald-600 dark:text-emerald-400"
            : "text-zinc-500 dark:text-zinc-500"
        }`}
      >
        {isOpen ? "OPEN" : "CLOSED"}
      </span>
      <button
        type="button"
        aria-pressed={isOpen}
        disabled={isSaving}
        onClick={onToggle}
        className={`relative h-7 w-12 rounded-full border transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-60 ${
          isOpen
            ? "border-emerald-500 bg-emerald-500"
            : "border-zinc-300 bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800"
        }`}
        aria-label={isOpen ? "Close kitchen" : "Open kitchen"}
      >
        <span
          className={`absolute left-0.5 top-0.5 flex size-6 items-center justify-center rounded-full bg-white text-zinc-500 shadow-sm transition-transform duration-300 ${
            isOpen ? "translate-x-5" : "translate-x-0"
          }`}
        >
          {isSaving ? <RefreshCw className="size-3 animate-spin" /> : null}
        </span>
      </button>
    </div>
  );
}

function VendorTab({ to, end = false, children }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => `whitespace-nowrap rounded-full px-4 py-2 text-sm font-black uppercase tracking-[0.14em] transition-colors ${
        isActive
          ? "bg-zinc-950 text-white shadow-lg shadow-zinc-950/10 dark:bg-lime-300 dark:text-zinc-950 dark:shadow-lime-950/20"
          : "text-zinc-500 hover:bg-white hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
      }`}
    >
      {children}
    </NavLink>
  );
}

export default function VendorLayout() {
  const navigate = useNavigate();
  const isSuspended = useMySuspension();
  const [profile, setProfile] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  const vendorName = useMemo(() => (
    profile?.business_name || profile?.full_name || "Vendor Kitchen"
  ), [profile]);

  useEffect(() => {
    let isMounted = true;

    async function loadVendorState() {
      try {
        setError(null);
        const nextProfile = await getVendorProfile();

        if (!isMounted) return;

        setProfile(nextProfile);
        setIsOpen(nextProfile.is_open !== false);
      } catch (err) {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : "Unable to load vendor profile.");
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadVendorState();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleToggleStore = async () => {
    if (isSaving || !profile?.is_approved) return;

    const nextState = !isOpen;
    const previousState = isOpen;

    setIsOpen(nextState);
    setIsSaving(true);

    try {
      await updateVendorState(nextState);
      toast.success(nextState ? "Kitchen is now open for orders." : "Kitchen is now closed.");
      setProfile((current) => current ? { ...current, is_open: nextState } : current);
    } catch (err) {
      setIsOpen(previousState);
      toast.error(err instanceof Error ? err.message : "Could not update store status.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      toast.success("Signed out.");
      navigate("/auth", { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to sign out.");
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-4 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
        <div className="space-y-3 text-center">
          <p className="text-4xl font-extrabold tracking-tight text-orange-500">
            ChopBox
          </p>
          <div className="mx-auto h-2 w-40 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-zinc-950 dark:bg-lime-300" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-4 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
        <div className="max-w-md rounded-3xl border border-red-200 bg-red-50 p-6 text-center shadow-2xl shadow-zinc-950/10 dark:border-red-500/30 dark:bg-red-950/20 dark:shadow-black/40">
          <p className="text-xs font-black uppercase tracking-[0.28em] text-red-500 dark:text-red-300">Access blocked</p>
          <h1 className="mt-3 text-2xl font-black tracking-tight">Vendor session required</h1>
          <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-300">{error}</p>
          <Button asChild className="mt-6 h-11 rounded-full px-6">
            <Link to="/auth">Go to Vendor Login</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-zinc-900 transition-colors duration-300 dark:bg-zinc-950 dark:text-white">
      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur-xl transition-colors duration-300 dark:border-zinc-800 dark:bg-zinc-950/95">
        <div className="flex h-16 items-center justify-between gap-3 px-4 md:px-6">
          <Link to="/" className="text-2xl font-extrabold tracking-tight text-zinc-950 transition-colors hover:text-orange-500 dark:text-white">
            ChopBox
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="group flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 p-1 pr-2 text-zinc-900 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                  aria-label="Vendor account menu"
                >
                  <VendorAvatar profile={profile} />
                  <ChevronDown className="size-4 text-zinc-400 transition-transform group-data-[state=open]:rotate-180" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-56">
                <DropdownMenuLabel>
                  <span className="block truncate font-semibold">{vendorName}</span>
                  <span className="block truncate text-xs text-muted-foreground">{profile?.status ?? "vendor"}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-red-600 focus:text-red-600">
                  <LogOut className="size-4" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="border-t border-zinc-200 bg-zinc-50 px-4 py-3 transition-colors duration-300 dark:border-zinc-800 dark:bg-zinc-900/50 md:px-6">
          <div className="mx-auto flex max-w-[1800px] flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <nav className="flex gap-2 overflow-x-auto pb-1 md:pb-0">
              <VendorTab to="/" end>KDS Board</VendorTab>
              <VendorTab to="/menu">Menu Manager</VendorTab>
              <VendorTab to="/wallet">Wallet</VendorTab>
              <VendorTab to="/settings">Settings</VendorTab>
            </nav>

            <div className="md:flex md:justify-end">
              <StoreStatusToggle
                isOpen={isOpen}
                isSaving={isSaving}
                onToggle={handleToggleStore}
              />
            </div>
          </div>
        </div>
      </header>

      {!profile?.is_approved ? (
        <main className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-2xl items-center justify-center px-4 py-12">
          <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-center shadow-2xl shadow-zinc-950/10 dark:border-amber-400/30 dark:bg-amber-950/20 dark:shadow-black/30">
            <p className="text-xs font-black uppercase tracking-[0.28em] text-amber-600 dark:text-amber-300">Approval pending</p>
            <h2 className="mt-3 text-2xl font-black tracking-tight">Kitchen display is locked</h2>
            <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              Your vendor profile must be approved before orders can flow into this KDS.
              {profile?.review_note ? ` Admin note: ${profile.review_note}` : ""}
            </p>
          </div>
        </main>
      ) : (
        <main className="min-h-[calc(100vh-8rem)] bg-zinc-50 px-4 py-5 transition-colors duration-300 dark:bg-zinc-950 md:px-6">
          {isSuspended ? (
            <SuspendedNotice className="mb-5">
              Students can't place new orders with you. You can still finish orders already in your kitchen.
            </SuspendedNotice>
          ) : null}
          <Outlet context={{ vendor: profile, isOpen, setVendorProfile: setProfile }} />
        </main>
      )}
    </div>
  );
}
