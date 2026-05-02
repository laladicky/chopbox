import { useEffect, useMemo, useState } from "react";
import { Bell, ChevronRight } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/services/api";

function formatElapsedTime(value) {
  const timestamp = new Date(value ?? 0).getTime();

  if (!timestamp) {
    return "just now";
  }

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));

  if (diffSeconds < 60) return "just now";

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(new Date(timestamp));
}

function NotificationBadge({ count }) {
  if (count <= 0) {
    return null;
  }

  if (count < 10) {
    return (
      <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-orange-500 px-1.5 py-0.5 text-[10px] font-black leading-none text-white ring-2 ring-zinc-100 dark:ring-zinc-900">
        {count}
      </span>
    );
  }

  return (
    <span className="absolute -right-1 -top-1 size-3 rounded-full bg-orange-500 ring-2 ring-zinc-100 dark:ring-zinc-900" />
  );
}

export default function NotificationPopover({
  unreadCount = 0,
  onNotificationsChanged,
  onNotificationSelected,
}) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isMutating, setIsMutating] = useState(false);

  const localUnreadCount = useMemo(
    () => notifications.filter((notification) => !notification.is_read).length,
    [notifications],
  );
  const visibleUnreadCount = notifications.length > 0 ? localUnreadCount : unreadCount;

  async function loadNotifications() {
    setIsLoading(true);
    setError(null);

    try {
      const rows = await getMyNotifications();
      setNotifications(rows);
    } catch (loadError) {
      setError(loadError.message ?? "Unable to load notifications.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (open) {
      loadNotifications();
    }
  }, [open]);

  async function handleMarkAllRead() {
    if (visibleUnreadCount <= 0 || isMutating) {
      return;
    }

    setIsMutating(true);
    setError(null);

    try {
      await markAllNotificationsRead();
      const readAt = new Date().toISOString();
      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
          read_at: notification.read_at ?? readAt,
        })),
      );
      await onNotificationsChanged?.();
    } catch (markError) {
      setError(markError.message ?? "Unable to mark notifications read.");
    } finally {
      setIsMutating(false);
    }
  }

  async function handleNotificationClick(notification) {
    if (isMutating) {
      return;
    }

    setIsMutating(true);
    setError(null);

    try {
      if (!notification.is_read) {
        await markNotificationRead(notification.id);
        const readAt = new Date().toISOString();
        setNotifications((current) =>
          current.map((item) =>
            item.id === notification.id
              ? { ...item, is_read: true, read_at: item.read_at ?? readAt }
              : item,
          ),
        );
        await onNotificationsChanged?.();
      }

      await onNotificationSelected?.(notification);
      setOpen(false);
    } catch (markError) {
      setError(markError.message ?? "Unable to update notification.");
    } finally {
      setIsMutating(false);
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Notifications"
          className="relative flex size-10 items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-100 text-zinc-700 transition hover:bg-zinc-200 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          <Bell className="size-4" />
          <NotificationBadge count={visibleUnreadCount} />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={12}
        className="w-[min(calc(100vw-2rem),24rem)] overflow-hidden rounded-[1.5rem] border border-zinc-200 bg-white p-0 text-zinc-950 shadow-2xl shadow-zinc-950/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white dark:shadow-black/40"
      >
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
          <div>
            <p className="text-sm font-black tracking-tight">Notifications</p>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Campus food updates in one place.
            </p>
          </div>
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={visibleUnreadCount <= 0 || isMutating}
            className="rounded-full px-3 py-1.5 text-xs font-black text-orange-600 transition hover:bg-orange-50 disabled:pointer-events-none disabled:text-zinc-300 dark:text-orange-300 dark:hover:bg-orange-950/30 dark:disabled:text-zinc-700"
          >
            Mark all as read
          </button>
        </div>

        <div className="max-h-[400px] overflow-y-auto p-2">
          {isLoading ? (
            <div className="space-y-2 p-2">
              <div className="h-20 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
              <div className="h-20 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
              <div className="h-20 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              <p className="font-bold">Could not load notifications</p>
              <p className="mt-1 text-xs leading-5">{error}</p>
              <button
                type="button"
                onClick={loadNotifications}
                className="mt-3 rounded-full bg-red-600 px-3 py-1.5 text-xs font-black text-white transition hover:bg-red-700"
              >
                Try again
              </button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
                <Bell className="size-5" />
              </div>
              <p className="mt-4 text-sm font-black text-zinc-950 dark:text-white">
                You're all caught up!
              </p>
              <p className="mt-1 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
                Order updates and support messages will show up here.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {notifications.map((notification) => {
                const isUnread = !notification.is_read;

                return (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => handleNotificationClick(notification)}
                    className={`group flex w-full gap-3 rounded-2xl p-3 text-left transition hover:translate-x-0.5 ${
                      isUnread
                        ? "bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/30 dark:hover:bg-orange-950/45"
                        : "hover:bg-zinc-50 dark:hover:bg-zinc-900"
                    }`}
                  >
                    <span
                      className={`mt-1 size-2.5 shrink-0 rounded-full ${
                        isUnread ? "bg-orange-500" : "bg-zinc-200 dark:bg-zinc-700"
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-3">
                        <span className="line-clamp-1 text-sm font-black text-zinc-950 dark:text-white">
                          {notification.title}
                        </span>
                        <span className="shrink-0 text-[11px] font-bold text-zinc-400 dark:text-zinc-500">
                          {formatElapsedTime(notification.created_at)}
                        </span>
                      </span>
                      <span className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
                        {notification.body}
                      </span>
                    </span>
                    <ChevronRight className="mt-5 size-4 shrink-0 text-zinc-300 transition group-hover:translate-x-0.5 group-hover:text-orange-500 dark:text-zinc-700" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
