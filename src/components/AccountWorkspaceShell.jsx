import Navbar from "./Navbar.jsx";
import { AppShell } from "./ui/index.js";

export default function AccountWorkspaceShell({
  roleLabel = "Workspace",
  profileName = "",
  profileUsername = "",
  profileAvatarUrl = "",
  unreadNotificationCount = 0,
  notificationsOpen = false,
  refreshPending = false,
  onToggleNotifications = () => { },
  onRefresh = () => { },
  onOpenProfile = () => { },
  onOpenSupport = () => { },
  onOpenTerms = () => { },
  onSignOut = () => { },
  children,
}) {
  return (
    <AppShell variant="surface" contentWidth="wide" className="cbx-account-workspace">
      <div className="cbx-account-workspace__stack">
        <Navbar
          roleLabel={roleLabel}
          profileName={profileName}
          profileUsername={profileUsername}
          profileAvatarUrl={profileAvatarUrl}
          unreadNotificationCount={unreadNotificationCount}
          notificationsOpen={notificationsOpen}
          refreshPending={refreshPending}
          onToggleNotifications={onToggleNotifications}
          onRefresh={onRefresh}
          onOpenProfile={onOpenProfile}
          onOpenSupport={onOpenSupport}
          onOpenTerms={onOpenTerms}
          onSignOut={onSignOut}
        />
        <div className="cbx-account-workspace__content">
          {children}
        </div>
      </div>
    </AppShell>
  );
}
