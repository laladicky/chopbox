import { useEffect, useMemo, useState } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ChevronDown, LogOut, Power, RefreshCw } from "lucide-react";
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

function DigitalClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-2 font-mono text-lg font-semibold tracking-[0.18em] text-lime-300 shadow-inner shadow-black/30">
      {now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      })}
    </div>
  );
}

function VendorAvatar({ profile, size = "md" }) {
  const name = profile?.business_name || "Vendor";
  const initial = name.trim().charAt(0).toUpperCase() || "V";
  const sizeClass = size === "lg" ? "size-12 text-lg" : "size-10 text-sm";

  if (profile?.avatar_url) {
    return (
      <img
        src={profile.avatar_url}
        alt={`${name} logo`}
        className={`${sizeClass} rounded-full border border-zinc-700 object-cover`}
      />
    );
  }

  return (
    <div className={`${sizeClass} flex items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 font-black text-zinc-100`}>
      {initial}
    </div>
  );
}

function StoreStatusToggle({ isOpen, isSaving, onToggle }) {
  return (
    <button
      type="button"
      aria-pressed={isOpen}
      disabled={isSaving}
      onClick={onToggle}
      className={`group flex min-h-14 items-center gap-3 rounded-full border px-3 py-2 pr-5 text-left shadow-2xl transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-70 ${
        isOpen
          ? "border-lime-400/50 bg-lime-400 text-zinc-950 shadow-lime-950/30"
          : "border-red-400/40 bg-red-500 text-white shadow-red-950/30"
      }`}
    >
      <span className={`relative flex h-10 w-20 items-center rounded-full border p-1 transition-colors ${
        isOpen ? "border-zinc-950/10 bg-zinc-950/15" : "border-white/20 bg-black/20"
      }`}>
        <span className={`flex size-8 items-center justify-center rounded-full bg-white shadow-lg transition-transform duration-300 ${
          isOpen ? "translate-x-10 text-lime-600" : "translate-x-0 text-red-600"
        }`}>
          {isSaving ? <RefreshCw className="size-4 animate-spin" /> : <Power className="size-4" />}
        </span>
      </span>
      <span className="leading-tight">
        <span className="block text-xs font-black uppercase tracking-[0.22em] opacity-70">
          Store Status
        </span>
        <span className="block text-lg font-black tracking-tight">
          {isOpen ? "OPEN" : "CLOSED"}
        </span>
      </span>
    </button>
  );
}

export default function VendorLayout() {
  const navigate = useNavigate();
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
      <div className="dark flex min-h-screen items-center justify-center bg-zinc-950 px-4 text-zinc-50">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="size-12 animate-spin rounded-full border-4 border-zinc-800 border-t-lime-300" />
          <p className="font-mono text-sm uppercase tracking-[0.28em] text-zinc-400">
            Loading vendor state
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dark flex min-h-screen items-center justify-center bg-zinc-950 px-4 text-zinc-50">
        <div className="max-w-md rounded-3xl border border-red-500/30 bg-red-950/20 p-6 text-center shadow-2xl shadow-black/40">
          <p className="text-xs font-black uppercase tracking-[0.28em] text-red-300">Access blocked</p>
          <h1 className="mt-3 text-2xl font-black tracking-tight">Vendor session required</h1>
          <p className="mt-3 text-sm leading-6 text-zinc-300">{error}</p>
          <Button asChild className="mt-6 h-11 rounded-full px-6">
            <Link to="/auth">Go to Vendor Login</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="dark min-h-screen bg-zinc-950 text-zinc-50">
      <header className="sticky top-0 z-40 border-b border-zinc-800 bg-zinc-950/95 shadow-2xl shadow-black/30 backdrop-blur-xl">
        <div className="flex min-h-20 flex-col gap-4 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <VendorAvatar profile={profile} size="lg" />
            <div className="min-w-0">
              <p className="text-xs font-black uppercase tracking-[0.24em] text-zinc-500">ChopBox KDS</p>
              <h1 className="truncate text-xl font-black tracking-tight text-white md:text-2xl">
                {vendorName}
              </h1>
            </div>
            <div className="hidden sm:block">
              <DigitalClock />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 md:justify-end">
            <div className="sm:hidden">
              <DigitalClock />
            </div>
            <StoreStatusToggle
              isOpen={isOpen}
              isSaving={isSaving}
              onToggle={handleToggleStore}
            />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="relative flex size-12 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-100 transition-colors hover:bg-zinc-800"
                  aria-label="Vendor account menu"
                >
                  <VendorAvatar profile={profile} />
                  <ChevronDown className="absolute mr-[-2rem] mt-8 size-3 rounded-full bg-zinc-950 text-zinc-400" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="dark border-zinc-800 bg-zinc-900 text-zinc-50">
                <DropdownMenuLabel>
                  <span className="block truncate font-semibold text-zinc-100">{vendorName}</span>
                  <span className="block truncate text-xs text-zinc-400">{profile?.status ?? "vendor"}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-zinc-800" />
                <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-red-300 focus:bg-red-950/40 focus:text-red-200">
                  <LogOut className="size-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {!profile?.is_approved ? (
        <main className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-2xl items-center justify-center px-4 py-12">
          <div className="rounded-3xl border border-amber-400/30 bg-amber-950/20 p-6 text-center shadow-2xl shadow-black/30">
            <p className="text-xs font-black uppercase tracking-[0.28em] text-amber-300">Approval pending</p>
            <h2 className="mt-3 text-2xl font-black tracking-tight">Kitchen display is locked</h2>
            <p className="mt-3 text-sm leading-6 text-zinc-300">
              Your vendor profile must be approved before orders can flow into this KDS.
              {profile?.review_note ? ` Admin note: ${profile.review_note}` : ""}
            </p>
          </div>
        </main>
      ) : (
        <main className="min-h-[calc(100vh-5rem)] px-4 py-5 md:px-6">
          <Outlet context={{ vendor: profile, isOpen }} />
        </main>
      )}
    </div>
  );
}
