import { useState } from "react";
import {
  Home,
  MessageCircle,
  Moon,
  Settings,
  Sun,
  UserRound,
  WalletCards,
  X,
} from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { toast } from "sonner";
import { ThemeProvider, useTheme } from "@/context/ThemeContext";
import {
  OrderDetailModal,
  TransactionDetailModal,
} from "@/components/student/HistoryDetails";
import SuspendedNotice from "@/components/SuspendedNotice";
import NotificationPopover from "@/components/student/NotificationPopover";
import useMySuspension from "@/hooks/useMySuspension";
import useStudentDashboardData from "@/hooks/useStudentDashboardData";
import {
  getMyOrders,
  getMyTopupTransactions,
} from "@/services/api";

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

function settingsSubNavClassName({ isActive }) {
  return [
    "flex items-center gap-3 rounded-2xl px-3 py-2 text-sm font-semibold transition",
    isActive
      ? "bg-zinc-100 text-zinc-950 dark:bg-zinc-900 dark:text-white"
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

function ProfileAvatar({ displayName, initial, onClick, profile, shape = "rounded-full", size = "size-12" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${size} shrink-0 ${shape} transition hover:scale-105 focus:outline-none focus:ring-4 focus:ring-orange-500/20`}
      aria-label="View profile"
    >
      {profile?.avatar_url ? (
        <img
          src={profile.avatar_url}
          alt={displayName}
          className={`h-full w-full ${shape} object-cover ring-2 ring-white dark:ring-zinc-800`}
        />
      ) : (
        <span className={`flex h-full w-full items-center justify-center ${shape} bg-zinc-950 text-sm font-black text-white dark:bg-white dark:text-zinc-950`}>
          {initial}
        </span>
      )}
    </button>
  );
}

function ViewProfileModal({ displayName, initial, location, onClose, profile, username }) {
  if (!profile) {
    return null;
  }

  const detailRows = [
    ["Full Name", displayName],
    ["Email", profile.email || "Not available"],
    ["Mobile Number", profile.phone || "Not added"],
    ["Handle", username],
    ["Campus", profile.campus || "Not added"],
    ["Hall", profile.hall_residence || "Not added"],
  ];

  return (
    <div className="fixed inset-0 z-[90] flex items-end bg-zinc-950/60 px-3 pb-3 pt-16 backdrop-blur-sm md:items-center md:justify-center md:p-6">
      <div className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-[2rem] border border-zinc-200 bg-white p-5 text-zinc-950 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 dark:text-white">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="flex size-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-950 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            aria-label="Close profile"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex flex-col items-center text-center">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={displayName}
              className="size-24 rounded-full object-cover ring-4 ring-orange-500/15"
            />
          ) : (
            <span className="flex size-24 items-center justify-center rounded-full bg-zinc-950 text-3xl font-black text-white dark:bg-white dark:text-zinc-950">
              {initial}
            </span>
          )}
          <h2 className="mt-4 text-2xl font-black tracking-tight">{displayName}</h2>
          <p className="mt-1 text-sm font-semibold text-zinc-500 dark:text-zinc-400">
            {location || "Campus location not added"}
          </p>
        </div>

        <div className="mt-6 overflow-hidden rounded-[1.5rem] border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
          {detailRows.map(([label, value], index) => (
            <div key={label}>
              {index > 0 ? <div className="mx-4 border-t border-zinc-200 dark:border-zinc-800" /> : null}
              <div className="px-4 py-3">
                <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-400">{label}</p>
                <p className="mt-1 break-words text-sm font-bold text-zinc-950 dark:text-white">{value}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StudentLayoutShell() {
  const { profile, actionItems, refetch } = useStudentDashboardData();
  const isSuspended = useMySuspension();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const unreadNotificationsCount = actionItems?.unreadNotificationsCount ?? 0;
  const displayName = profile?.full_name || profile?.username || "ChopBox Student";
  const username = profile?.username ? `@${profile.username}` : "@student";
  const location = [profile?.campus, profile?.hall_residence].filter(Boolean).join(" / ");
  const initial = displayName.charAt(0).toUpperCase();

  async function handleNotificationSelected(notification) {
    const category = String(notification?.category ?? "").toLowerCase();
    const text = `${notification?.title ?? ""} ${notification?.body ?? ""}`.toLowerCase();

    try {
      if (notification?.order_id || category.includes("order")) {
        const orders = await getMyOrders({ limit: null });
        const order = orders.find((item) => item.id === notification.order_id) ?? orders[0];

        if (!order) {
          toast.error("Order details are not available yet.");
          return;
        }

        setSelectedOrder(order);
        return;
      }

      if (
        category.includes("wallet")
        || category.includes("topup")
        || category.includes("top-up")
        || category.includes("payment")
        || text.includes("wallet")
        || text.includes("top-up")
        || text.includes("top up")
        || text.includes("meal credit")
        || text.includes("payment")
      ) {
        const transactions = await getMyTopupTransactions();
        const transaction = transactions.find((item) => {
          const reference = String(item.external_reference ?? item.id ?? "").toLowerCase();
          return reference && text.includes(reference);
        }) ?? transactions[0];

        if (!transaction) {
          toast.error("Transaction details are not available yet.");
          return;
        }

        setSelectedTransaction(transaction);
      }
    } catch (error) {
      toast.error(error.message ?? "Could not open notification details.");
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f6f3] text-zinc-950 transition-colors duration-300 dark:bg-zinc-950 dark:text-white">
      <ViewProfileModal
        displayName={displayName}
        initial={initial}
        location={location}
        onClose={() => setIsProfileModalOpen(false)}
        profile={isProfileModalOpen ? profile : null}
        username={username}
      />
      <OrderDetailModal order={selectedOrder} onClose={() => setSelectedOrder(null)} />
      <TransactionDetailModal
        transaction={selectedTransaction}
        onClose={() => setSelectedTransaction(null)}
      />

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
                <MessageCircle className="size-4" />
                Contact Us
              </a>
            </div>
          </div>
        </nav>

        <div className="mt-auto rounded-3xl border border-zinc-200 bg-zinc-50 p-4 transition-colors duration-300 dark:border-zinc-800 dark:bg-zinc-900/70">
          <div className="flex items-center gap-3">
            <ProfileAvatar
              displayName={displayName}
              initial={initial}
              onClick={() => setIsProfileModalOpen(true)}
              profile={profile}
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-zinc-950 dark:text-white">{username}</p>
              <p className="line-clamp-2 text-xs leading-4 text-zinc-500 dark:text-zinc-400">{location || "Campus not set"}</p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-zinc-400">Theme</span>
            <div className="flex items-center gap-2">
              <NotificationPopover
                unreadCount={unreadNotificationsCount}
                onNotificationsChanged={refetch}
                onNotificationSelected={handleNotificationSelected}
              />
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
            <NotificationPopover
              unreadCount={unreadNotificationsCount}
              onNotificationsChanged={refetch}
              onNotificationSelected={handleNotificationSelected}
            />
            <ProfileAvatar
              displayName={displayName}
              initial={initial}
              onClick={() => setIsProfileModalOpen(true)}
              profile={profile}
              shape="rounded-2xl"
              size="size-10"
            />
          </div>
        </div>
      </header>

      <main className="min-h-screen overflow-y-auto bg-zinc-50 pt-16 transition-colors duration-300 dark:bg-zinc-950 md:pl-72 md:pt-0">
        <div className="mx-auto min-h-screen w-full max-w-[1600px] px-4 pb-28 pt-5 sm:px-6 md:px-8 md:py-8 xl:px-10">
          {isSuspended ? (
            <SuspendedNotice className="mb-6">
              You can't place new orders. You can still see your wallet, and refunds still reach you.
            </SuspendedNotice>
          ) : null}
          <Outlet
            context={{
              openOrderDetails: setSelectedOrder,
              openTransactionDetails: setSelectedTransaction,
              refreshLayoutData: refetch,
            }}
          />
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
