function formatDateTime(value) {
  if (!value) return "n/a";
  return new Date(value).toLocaleString();
}

function shortOrderId(orderId) {
  if (!orderId) return "";
  return String(orderId).replace(/-/g, "").slice(0, 8).toUpperCase();
}

export default function NotificationsPanel({ notifications, unreadCount, onMarkRead, actionPending }) {
  return (
    <article className="card full-width">
      <div className="card-header">
        <div>
          <h2>Notifications</h2>
          <p className="muted">Unread: {unreadCount}</p>
        </div>
      </div>

      {notifications.length === 0 ? (
        <p className="muted">No notifications yet.</p>
      ) : (
        <div className="list">
          {notifications.map((notification) => (
            <div className="list-row" key={notification.id}>
              <div>
                <strong>{notification.title}</strong>
                {notification.order_id ? (
                  <p className="muted">Order #{shortOrderId(notification.order_id)}</p>
                ) : null}
                <p className="muted">{notification.body}</p>
                <p className="muted">{formatDateTime(notification.created_at)}</p>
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
