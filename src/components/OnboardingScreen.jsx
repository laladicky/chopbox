import { useMemo, useState } from "react";
import { Bike, GraduationCap, Store } from "lucide-react";

const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;
const USERNAME_ERROR_MESSAGE = "Username can only use letters, numbers, and underscores, with 3 to 20 characters.";

function roleCopy(role) {
  if (role === "vendor") {
    return {
      title: "Set up your vendor profile",
      icon: Store,
      fields: [
        { id: "business_name", label: "Business name", required: true, placeholder: "Mama T's Kitchen" },
        { id: "phone", label: "Phone", required: true, placeholder: "024 000 0000" },
        { id: "campus", label: "Campus / location", required: true, placeholder: "KNUST" },
        { id: "business_description", label: "Short description", required: false, placeholder: "Fast meals and drinks" },
      ],
    };
  }

  if (role === "rider") {
    return {
      title: "Set up your rider profile",
      icon: Bike,
      fields: [
        { id: "full_name", label: "Full name", required: true, placeholder: "Jefferson Manu" },
        { id: "phone", label: "Phone", required: true, placeholder: "024 000 0000" },
        { id: "campus", label: "Campus", required: true, placeholder: "KNUST" },
      ],
    };
  }

  return {
    title: "Set up your student profile",
    icon: GraduationCap,
    fields: [
      { id: "full_name", label: "Full name", required: true, placeholder: "Jefferson Manu" },
      { id: "phone", label: "Phone", required: true, placeholder: "024 000 0000" },
      { id: "campus", label: "Campus", required: true, placeholder: "KNUST" },
      { id: "hall_residence", label: "Hall / residence", required: false, placeholder: "Unity Hall" },
    ],
  };
}

export default function OnboardingScreen({ profile, pending, error, onComplete }) {
  const config = useMemo(() => roleCopy(profile?.role), [profile?.role]);
  const Icon = config.icon;
  const [form, setForm] = useState(() => ({
    full_name: profile?.full_name ?? "",
    username: profile?.username ?? "",
    phone: profile?.phone ?? "",
    campus: profile?.campus ?? "",
    hall_residence: profile?.hall_residence ?? "",
    business_name: profile?.business_name ?? "",
    business_description: profile?.business_description ?? "",
  }));
  const [formError, setFormError] = useState("");

  function usernameValidationMessage(value) {
    const normalized = String(value ?? "").trim().toLowerCase();
    if (!normalized) return "Username is required.";
    if (!USERNAME_PATTERN.test(normalized)) return USERNAME_ERROR_MESSAGE;
    return "";
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    const usernameError = usernameValidationMessage(form.username);
    if (usernameError) {
      setFormError(usernameError);
      return;
    }

    await onComplete(form);
  }

  return (
    <main className="auth-shell">
      <section className="auth-card onboarding-card">
        <div className="brand-lockup auth-brand">
          <div className="brand-mark">
            <Icon size={18} strokeWidth={2} />
          </div>
          <div>
            <p className="eyebrow">Onboarding</p>
            <h1>{config.title}</h1>
          </div>
        </div>

        <form className="stack" onSubmit={handleSubmit}>
          <label>
            <span>Username</span>
            <input
              value={form.username}
              onChange={(event) => {
                const value = event.target.value;
                setForm((current) => ({ ...current, username: value.toLowerCase() }));
              }}
              placeholder="jefferson_01"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
            />
          </label>

          {config.fields.map((field) => (
            <label key={field.id}>
              <span>{field.label}</span>
              <input
                type={field.id === "phone" ? "tel" : "text"}
                inputMode={field.id === "phone" ? "numeric" : undefined}
                autoComplete={field.id === "phone" ? "tel" : undefined}
                value={form[field.id] ?? ""}
                onChange={(event) => {
                  const value = event.target.value;
                  setForm((current) => ({ ...current, [field.id]: value }));
                }}
                placeholder={field.placeholder}
                required={field.required}
              />
            </label>
          ))}

          <button type="submit" disabled={pending}>
            {pending ? "Saving..." : "Continue to dashboard"}
          </button>
        </form>

        {formError ? <p className="message error">{formError}</p> : null}
        {error ? <p className="message error">{error}</p> : null}
      </section>
    </main>
  );
}
