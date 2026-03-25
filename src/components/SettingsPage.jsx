import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BellRing,
  ChevronRight,
  LockKeyhole,
  LogOut,
  Mail,
  ReceiptText,
  ShieldQuestion,
  WalletMinimal,
} from "lucide-react";
import ProfileAvatar from "./ProfileAvatar.jsx";
import { passwordValidationMessage } from "../lib/passwords.js";

const DEFAULT_NOTIFICATION_PREFERENCES = {
  order_updates: true,
  offers_promotions: false,
  support_updates: true,
};

function displayName(profile, roleLabel) {
  return profile?.business_name || profile?.full_name || profile?.username || roleLabel;
}

function normalizePreferences(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    order_updates: source.order_updates !== false,
    offers_promotions: Boolean(source.offers_promotions),
    support_updates: source.support_updates !== false,
  };
}

export default function SettingsPage({
  profile,
  email,
  emailVerified,
  roleLabel,
  pending,
  verificationPending,
  pushConfigured,
  pushSupported,
  pushPermissionState,
  pushEnabled,
  pushPending,
  onBack,
  onOpenProfile,
  onOpenSupport,
  onOpenTerms,
  onResendVerification,
  onSaveNotificationPreferences,
  onEnablePushNotifications,
  onDisablePushNotifications,
  onChangePassword,
  onSignOut,
}) {
  const [preferences, setPreferences] = useState(() => normalizePreferences(profile?.notification_preferences ?? DEFAULT_NOTIFICATION_PREFERENCES));
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    password: "",
    confirm: "",
  });
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setPreferences(normalizePreferences(profile?.notification_preferences ?? DEFAULT_NOTIFICATION_PREFERENCES));
  }, [profile?.notification_preferences]);

  const preferenceSignature = JSON.stringify(preferences);
  const savedPreferenceSignature = useMemo(
    () => JSON.stringify(normalizePreferences(profile?.notification_preferences ?? DEFAULT_NOTIFICATION_PREFERENCES)),
    [profile?.notification_preferences],
  );
  const preferencesChanged = preferenceSignature !== savedPreferenceSignature;
  const pushStatusMessage = !pushConfigured
    ? "Push notifications are not configured for this deployment yet."
    : !pushSupported
      ? "This browser does not support push notifications."
      : pushPermissionState === "denied"
        ? "Notifications are blocked in this browser. Allow them in browser settings to receive live updates."
        : pushEnabled
          ? `This ${roleLabel.toLowerCase()} install can receive live order and delivery updates on this device.`
          : "Enable push notifications for faster order, payout, and delivery updates on this device.";

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    const nextPassword = String(passwordForm.password ?? "");
    const confirmPassword = String(passwordForm.confirm ?? "");
    const validationMessage = passwordValidationMessage(nextPassword);

    if (validationMessage) {
      setFormError(validationMessage);
      return;
    }

    if (nextPassword !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    setFormError("");
    await onChangePassword(nextPassword);
    setPasswordForm({
      password: "",
      confirm: "",
    });
    setPasswordOpen(false);
  }

  return (
    <section className="settings-page">
      <div className="settings-page-header surface-strip">
        <button type="button" className="ghost settings-page-back" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={1.9} />
          Back
        </button>
        <div className="settings-page-copy">
          <p className="eyebrow">Settings</p>
          <h2>Account & controls</h2>
          <p className="muted">Manage how your ChopBox account behaves, communicates, and signs you in.</p>
        </div>
      </div>

      <div className="settings-page-grid">
        <article className="card settings-section">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">Account</p>
              <h3>Profile & account info</h3>
            </div>
            <span className="status-pill neutral">{roleLabel}</span>
          </div>

          <div className="settings-account-row">
            <div className="settings-account-summary">
              <ProfileAvatar
                src={profile?.avatar_url}
                name={displayName(profile, roleLabel)}
                size="md"
              />
              <div className="settings-account-copy">
                <strong>{displayName(profile, roleLabel)}</strong>
                <p className="muted">@{profile?.username || "username"}</p>
              </div>
            </div>
            <button type="button" className="secondary" onClick={onOpenProfile}>
              Edit profile
              <ChevronRight size={16} strokeWidth={1.9} />
            </button>
          </div>

          <div className="profile-meta-grid settings-account-meta">
            <div className="profile-meta-item">
              <span className="profile-meta-label">
                <Mail size={15} strokeWidth={1.9} />
                Email
              </span>
              <strong>{email || "Not available"}</strong>
            </div>
            <div className="profile-meta-item">
              <span className="profile-meta-label">
                <ShieldQuestion size={15} strokeWidth={1.9} />
                Role
              </span>
              <strong>{roleLabel}</strong>
            </div>
          </div>

          <div className={emailVerified ? "settings-verification-callout surface-strip verified" : "settings-verification-callout surface-strip"}>
            <div className="settings-row-copy">
              <strong>{emailVerified ? "Email verified" : "Please verify your email to continue"}</strong>
              <p className="muted">
                {emailVerified
                  ? "Your email has been confirmed for trusted ordering and payout actions."
                  : `Orders and payout requests stay locked until you confirm ${email || "this email address"}.`}
              </p>
            </div>
            {!emailVerified ? (
              <button
                type="button"
                className="secondary"
                onClick={() => onResendVerification?.(email)}
                disabled={verificationPending || !email}
              >
                {verificationPending ? "Sending..." : "Resend verification"}
              </button>
            ) : null}
          </div>

          <div className="settings-row">
            <div className="settings-row-copy">
              <strong>Change password</strong>
              <p className="muted">Update the password you use to sign in to ChopBox.</p>
            </div>
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setPasswordOpen((current) => !current);
                setFormError("");
              }}
            >
              <LockKeyhole size={16} strokeWidth={1.9} />
              {passwordOpen ? "Close" : "Open"}
            </button>
          </div>

          {passwordOpen ? (
            <form className="stack settings-inline-form" onSubmit={handlePasswordSubmit}>
              <label>
                <span>New password</span>
                <input
                  type="password"
                  value={passwordForm.password}
                  onChange={(event) => setPasswordForm((current) => ({ ...current, password: event.target.value }))}
                  placeholder="8+ characters, one number, one symbol"
                  autoComplete="new-password"
                />
              </label>
              <label>
                <span>Confirm password</span>
                <input
                  type="password"
                  value={passwordForm.confirm}
                  onChange={(event) => setPasswordForm((current) => ({ ...current, confirm: event.target.value }))}
                  placeholder="Repeat the new password"
                  autoComplete="new-password"
                />
              </label>
              <button type="submit" aria-busy={pending} disabled={pending}>
                {pending ? "Updating..." : "Update password"}
              </button>
            </form>
          ) : null}

          {formError ? <p className="message error">{formError}</p> : null}
        </article>

        <article className="card settings-section">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">Notifications</p>
              <h3>Preference controls</h3>
            </div>
            <BellRing size={18} strokeWidth={1.9} />
          </div>

          <div className="stack">
            <div className={pushEnabled ? "settings-push-callout surface-strip verified" : "settings-push-callout surface-strip"}>
              <div className="settings-row-copy">
                <strong>Push notifications</strong>
                <p className="muted">{pushStatusMessage}</p>
              </div>
              <button
                type="button"
                className="secondary"
                onClick={pushEnabled ? onDisablePushNotifications : onEnablePushNotifications}
                aria-busy={pushPending}
                disabled={pushPending || !pushConfigured || !pushSupported || pushPermissionState === "denied"}
              >
                {pushPending ? "Updating..." : pushEnabled ? "Disable push" : "Enable push"}
              </button>
            </div>

            {[
              {
                id: "order_updates",
                title: "Order updates",
                description: "Acceptance, preparation, pickup, delivery, and related order state changes.",
              },
              {
                id: "offers_promotions",
                title: "Offers & promotions",
                description: "Optional promos, vendor highlights, and product announcements.",
              },
              {
                id: "support_updates",
                title: "Issue & support updates",
                description: "Responses to issues, reviews, admin follow-up, and account-related notices.",
              },
            ].map((item) => (
              <label className="settings-toggle-row" key={item.id}>
                <div className="settings-toggle-copy">
                  <strong>{item.title}</strong>
                  <p className="muted">{item.description}</p>
                </div>
                <span className="settings-switch">
                  <input
                    type="checkbox"
                    checked={preferences[item.id]}
                    onChange={(event) => {
                      const nextChecked = event.target.checked;
                      setPreferences((current) => ({
                        ...current,
                        [item.id]: nextChecked,
                      }));
                    }}
                  />
                  <span className="settings-switch-track" />
                </span>
              </label>
            ))}

            <button
              type="button"
              className="secondary"
              onClick={() => onSaveNotificationPreferences(preferences)}
              aria-busy={pending}
              disabled={pending || !preferencesChanged}
            >
              <BellRing size={16} strokeWidth={1.9} />
              {pending ? "Saving..." : "Save notification preferences"}
            </button>
          </div>
        </article>

        <article className="card settings-section">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">Support / Legal</p>
              <h3>Help & policy access</h3>
            </div>
            <ReceiptText size={18} strokeWidth={1.9} />
          </div>

          <div className="settings-row">
            <div className="settings-row-copy">
              <strong>Terms & Conditions</strong>
              <p className="muted">Review the current ChopBox terms and legal usage rules.</p>
            </div>
            <button type="button" className="ghost" onClick={onOpenTerms}>
              <ReceiptText size={16} strokeWidth={1.9} />
              View terms
            </button>
          </div>

          <div className="settings-row">
            <div className="settings-row-copy">
              <strong>Support & Help</strong>
              <p className="muted">Open quick answers about orders, wallet reservations, disputes, and account help.</p>
            </div>
            <button type="button" className="ghost" onClick={onOpenSupport}>
              <ShieldQuestion size={16} strokeWidth={1.9} />
              Open help
            </button>
          </div>

          <div className="settings-help-note">
            <strong>Need help?</strong>
            <p className="muted">
              Use the help page for general guidance, and use the issue-report flow inside orders when a specific live order needs review.
            </p>
          </div>

          <div className="settings-help-note wallet">
            <span className="profile-meta-label">
              <WalletMinimal size={15} strokeWidth={1.9} />
              Wallet policy
            </span>
            <p className="muted">
              ChopBox wallet balances are meal-use credits inside the platform. Reservation and refund details are explained more fully in Support & Help.
            </p>
          </div>
        </article>

        <article className="card settings-section">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">Session</p>
              <h3>Current session</h3>
            </div>
            <LogOut size={18} strokeWidth={1.9} />
          </div>

          <div className="settings-row">
            <div className="settings-row-copy">
              <strong>Sign out</strong>
              <p className="muted">End your current ChopBox session on this device.</p>
            </div>
            <button type="button" className="danger" onClick={onSignOut}>
              <LogOut size={16} strokeWidth={1.9} />
              Sign out
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
