import { ArrowLeft } from "lucide-react";

function formatDateTime(value) {
  if (!value) return "n/a";
  return new Date(value).toLocaleString();
}

function shortOrderId(orderId) {
  if (!orderId) return "";
  return String(orderId).replace(/-/g, "").slice(0, 8).toUpperCase();
}

export default function NotificationsPanel({ notifications, unreadCount, onMarkRead, onMarkAllRead, onBack, actionPending }) {
  return (
    <article className="notification-panel">
      <div className="notification-panel-header">
        <div className="notification-panel-header-main">
          <button type="button" className="secondary compact-button back-button" onClick={onBack}>
            <ArrowLeft size={15} strokeWidth={1.9} />
            Back
          </button>
          <div>
            <h2>Updates</h2>
            <p className="muted">{unreadCount} unread</p>
          </div>
        </div>
        <button
          type="button"
          className="secondary"
          onClick={onMarkAllRead}
          disabled={actionPending || unreadCount === 0}
        >
          Mark all as read
        </button>
      </div>

      {notifications.length === 0 ? (
        <div className="notification-empty">
          <p className="muted">No updates yet.</p>
        </div>
      ) : (
        <div className="list">
          {notifications.map((notification) => (
            <div className="notification-item" key={notification.id}>
              <div className="notification-copy">
                <div className="notification-topline">
                  <strong>{notification.title}</strong>
                  <span className="muted">{formatDateTime(notification.created_at)}</span>
                </div>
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
                    disabled={actionPending}
                  >
                    Mark read
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
