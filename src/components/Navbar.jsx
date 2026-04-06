import { useState, useRef, useEffect } from "react";
import { Bell, RefreshCw, ChevronDown, Settings, LifeBuoy, ReceiptText, LogOut } from "lucide-react";
import ProfileAvatar from "./ProfileAvatar.jsx";
import { Card } from "./ui/index.js";
import { cx } from "./ui/cx.js";

export default function Navbar({
  roleLabel = "Dashboard",
  profileName,
  profileUsername,
  profileAvatarUrl,
  unreadNotificationCount = 0,
  notificationsOpen = false,
  refreshPending = false,
  onToggleNotifications = () => { },
  onRefresh = () => { },
  onOpenProfile = () => { },
  onOpenSupport = () => { },
  onOpenTerms = () => { },
  onSignOut = () => { },
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    function handlePointerDown(event) {
      if (!menuRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    }
    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [menuOpen]);

  useEffect(() => {
    if (notificationsOpen) setMenuOpen(false);
  }, [notificationsOpen]);

  const resolvedName = profileUsername || profileName || "User";
  const firstName = String(resolvedName).trim().split(" ")[0] || "User";

  function closeMenuThen(action) {
    setMenuOpen(false);
    action();
  }

  return (
    <header className="cbx-navbar">
      <div className="cbx-navbar-brand">
        <span className="cbx-eyebrow">ChopBox</span>
        <div className="cbx-brand-role-row">
          <h1 className="cbx-h3 cbx-brand-role-text">{firstName}</h1>
          <span className="cbx-small">· {roleLabel}</span>
        </div>
      </div>

      <div className="cbx-navbar-actions" aria-label="Header actions">
        <button
          type="button"
          className={cx("cbx-icon-button", notificationsOpen && "is-active")}
          aria-label="Notifications"
          onClick={onToggleNotifications}
        >
          <Bell size={18} strokeWidth={1.9} />
          {unreadNotificationCount > 0 ? (
            <span className="cbx-icon-button-count">{unreadNotificationCount}</span>
          ) : null}
        </button>

        <button
          type="button"
          className="cbx-icon-button"
          aria-label="Refresh data"
          onClick={onRefresh}
          disabled={refreshPending}
        >
          <RefreshCw size={18} strokeWidth={1.9} className={refreshPending ? "cbx-spin" : undefined} />
        </button>

        <div className="cbx-navbar-profile" ref={menuRef}>
          <button
            type="button"
            className={cx("cbx-profile-trigger", menuOpen && "is-open")}
            onClick={() => setMenuOpen((current) => !current)}
            aria-label="Account menu"
          >
            <ProfileAvatar src={profileAvatarUrl} name={resolvedName} size="sm" />
            <span className="cbx-profile-name">{firstName}</span>
            <ChevronDown size={16} strokeWidth={2} />
          </button>

          {menuOpen ? (
            <Card variant="default" className="cbx-profile-menu">
              <button type="button" className="cbx-profile-menu-item" onClick={() => closeMenuThen(onOpenProfile)}>
                <Settings size={16} strokeWidth={1.9} />
                <span>Settings</span>
              </button>
              <button type="button" className="cbx-profile-menu-item" onClick={() => closeMenuThen(onOpenSupport)}>
                <LifeBuoy size={16} strokeWidth={1.9} />
                <span>Support</span>
              </button>
              <button type="button" className="cbx-profile-menu-item" onClick={() => closeMenuThen(onOpenTerms)}>
                <ReceiptText size={16} strokeWidth={1.9} />
                <span>Terms</span>
              </button>
              <button type="button" className="cbx-profile-menu-item is-danger" onClick={() => closeMenuThen(onSignOut)}>
                <LogOut size={16} strokeWidth={1.9} />
                <span>Sign out</span>
              </button>
            </Card>
          ) : null}
        </div>
      </div>
    </header>
  );
}
