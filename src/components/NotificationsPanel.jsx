import { ArrowLeft, BellRing, ReceiptText, ShieldQuestion, WalletMinimal } from "lucide-react";

function formatDateTime(value) {
  if (!value) return "n/a";
  return new Date(value).toLocaleString();
}

function shortOrderId(orderId) {
  if (!orderId) return "";
  return String(orderId).replace(/-/g, "").slice(0, 8).toUpperCase();
}

function notificationDescriptor(notification) {
  const haystack = `${notification?.title ?? ""} ${notification?.body ?? ""}`.toLowerCase();

  if (notification?.order_id) {
    return {
      label: "Order",
      Icon: ReceiptText,
    };
  }

  if (haystack.includes("wallet") || haystack.includes("top-up") || haystack.includes("credit")) {
    return {
      label: "Wallet",
      Icon: WalletMinimal,
    };
  }

  if (haystack.includes("issue") || haystack.includes("support")) {
    return {
      label: "Support",
      Icon: ShieldQuestion,
    };
  }

  return {
    label: "Update",
    Icon: BellRing,
  };
}

export default function NotificationsPanel({ notifications, unreadCount, onMarkRead, onMarkAllRead, onBack, actionPending }) {
  return (
    <article className="notification-panel">
      <div className="notification-panel-handle" aria-hidden="true" />
      <div className="notification-panel-header">
        <div className="notification-panel-header-main">
          <button type="button" className="secondary compact-button back-button" onClick={onBack}>
            <ArrowLeft size={15} strokeWidth={1.9} />
            Back
          </button>
          <div className="notification-panel-heading">
            <h2 className="heading-with-icon">
              <BellRing size={17} strokeWidth={1.9} />
              Updates
            </h2>
            <span className="notification-panel-count">{unreadCount} unread</span>
          </div>
        </div>
        <button
          type="button"
          className="secondary"
          onClick={onMarkAllRead}
          aria-busy={actionPending}
          disabled={actionPending || unreadCount === 0}
        >
          {actionPending ? "Updating..." : "Mark all as read"}
        </button>
      </div>

      {notifications.length === 0 ? (
        <div className="notification-empty empty-state">
          <strong>No updates yet</strong>
          <p>New order, wallet, and support updates will appear here.</p>
        </div>
      ) : (
        <div className="list notification-list">
          {notifications.map((notification) => {
            const { label, Icon } = notificationDescriptor(notification);

            return (
              <div className="notification-item" key={notification.id}>
                <div className="notification-kind" aria-hidden="true">
                  <Icon size={16} strokeWidth={1.9} />
                </div>
                <div className="notification-copy">
                  <div className="notification-topline">
                    <strong>{notification.title}</strong>
                    <span className="muted">{formatDateTime(notification.created_at)}</span>
                  </div>
                  <p className="notification-meta-label">{label}</p>
                  {notification.order_id ? (
                    <p className="muted">Order #{shortOrderId(notification.order_id)}</p>
                  ) : null}
                  <p className="muted">{notification.body}</p>
                </div>
                <div className="stack compact-actions">
                  <span className={`notification-badge ${notification.is_read ? "read" : "unread"}`}>
                    {notification.is_read ? "Read" : "Unread"}
                  </span>
                  {!notification.is_read ? (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => onMarkRead(notification.id)}
                      aria-busy={actionPending}
                      disabled={actionPending}
                    >
                      {actionPending ? "Updating..." : "Mark read"}
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
