import { useEffect, useRef, useState } from "react";
import { ArrowLeft, AtSign, Camera, Mail, ShieldCheck, Trash2 } from "lucide-react";
import ProfileAvatar from "./ProfileAvatar.jsx";

const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;

function displayName(profile, roleLabel) {
  return profile?.business_name || profile?.full_name || profile?.username || roleLabel;
}

function usernameValidationMessage(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (!normalized) return "Username is required.";
  if (!USERNAME_PATTERN.test(normalized)) {
    return "Username can only use letters, numbers, and underscores, with 3 to 20 characters.";
  }
  return "";
}

export default function ProfilePage({
  profile,
  email,
  roleLabel,
  pending,
  onBack,
  onSaveUsername,
  onUploadAvatar,
  onRemoveAvatar,
}) {
  const inputRef = useRef(null);
  const [username, setUsername] = useState(profile?.username ?? "");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setUsername(profile?.username ?? "");
    setFormError("");
  }, [profile?.username]);

  async function handleSubmit(event) {
    event.preventDefault();
    const nextUsername = String(username ?? "").trim().toLowerCase();
    const validationMessage = usernameValidationMessage(nextUsername);

    if (validationMessage) {
      setFormError(validationMessage);
      return;
    }

    setFormError("");
    await onSaveUsername(nextUsername);
  }

  async function handleFileChange(event) {
    const [file] = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!file) return;
    setFormError("");
    await onUploadAvatar(file);
  }

  const normalizedUsername = String(username ?? "").trim().toLowerCase();
  const usernameChanged = normalizedUsername && normalizedUsername !== (profile?.username ?? "");

  return (
    <section className="profile-page">
      <div className="profile-page-header">
        <button type="button" className="ghost profile-page-back" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={1.9} />
          Back
        </button>
        <div>
          <p className="eyebrow">Identity</p>
          <h2>Your profile</h2>
          <p className="muted">Manage the account details people see across ChopBox.</p>
        </div>
      </div>

      <div className="profile-page-grid">
        <article className="card profile-hero-card">
          <div className="profile-hero-topline">
            <ProfileAvatar
              src={profile?.avatar_url}
              name={displayName(profile, roleLabel)}
              size="lg"
              className="profile-hero-avatar"
            />
            <div className="profile-hero-copy">
              <p className="eyebrow-label">Account identity</p>
              <h3>{displayName(profile, roleLabel)}</h3>
              <p className="muted">@{profile?.username || "username"}</p>
            </div>
          </div>

          <div className="profile-photo-actions">
            <input
              ref={inputRef}
              className="profile-upload-input"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
            />
            <button
              type="button"
              className="secondary"
              onClick={() => inputRef.current?.click()}
              aria-busy={pending}
              disabled={pending}
            >
              <Camera size={16} strokeWidth={1.9} />
              {profile?.avatar_url ? "Update photo" : "Upload photo"}
            </button>
            <button
              type="button"
              className="ghost"
              onClick={onRemoveAvatar}
              aria-busy={pending}
              disabled={pending || !profile?.avatar_url}
            >
              <Trash2 size={16} strokeWidth={1.9} />
              Remove photo
            </button>
          </div>

          <div className="profile-meta-grid">
            <div className="profile-meta-item">
              <span className="profile-meta-label">
                <ShieldCheck size={15} strokeWidth={1.9} />
                Role
              </span>
              <strong>{roleLabel}</strong>
            </div>
            <div className="profile-meta-item">
              <span className="profile-meta-label">
                <Mail size={15} strokeWidth={1.9} />
                Email
              </span>
              <strong>{email || "Not available"}</strong>
            </div>
          </div>
        </article>

        <article className="card profile-form-card">
          <div className="section-title-row">
            <div>
              <p className="eyebrow-label">Username</p>
              <h3>Update your username</h3>
            </div>
            <span className="status-pill neutral">Unique across ChopBox</span>
          </div>

          <form className="stack" onSubmit={handleSubmit}>
            <label>
              <span>Username</span>
              <div className="profile-input-row">
                <span className="profile-input-prefix">
                  <AtSign size={15} strokeWidth={1.9} />
                </span>
                <input
                  value={username}
                  onChange={(event) => setUsername(event.target.value.toLowerCase())}
                  placeholder="jefferson_01"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                />
              </div>
            </label>

            <p className="muted profile-helper-copy">
              Use 3 to 20 lowercase letters, numbers, or underscores. People will see this on your account.
            </p>

            <button type="submit" aria-busy={pending} disabled={pending || !usernameChanged}>
              {pending ? "Saving..." : "Save username"}
            </button>
          </form>

          {formError ? <p className="message error">{formError}</p> : null}
        </article>
      </div>
    </section>
  );
}
