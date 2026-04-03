import { ArrowRight, Bike, GraduationCap, Shield, Store } from "lucide-react";

const ROLE_OPTIONS = [
  {
    id: "student",
    label: "Student",
    icon: GraduationCap,
    summary: "Order meals, manage meal credits, and track your deliveries.",
  },
  {
    id: "vendor",
    label: "Vendor",
    icon: Store,
    summary: "Manage your store, incoming campus orders, and payouts.",
  },
  {
    id: "rider",
    label: "Rider",
    icon: Bike,
    summary: "Claim jobs, handle deliveries, and monitor your earnings.",
  },
  {
    id: "admin",
    label: "Admin",
    icon: Shield,
    summary: "Review approvals, payouts, and operational incidents.",
  },
];

function selectedRoleDetails(selectedRole) {
  return ROLE_OPTIONS.find((option) => option.id === selectedRole) ?? ROLE_OPTIONS[0];
}

function readRoleIntentFromQuery() {
  if (typeof window === "undefined") {
    return "";
  }

  return new URLSearchParams(window.location.search).get("role") ?? "";
}

export default function StartLauncherScreen({
  selectedRole,
  onSelectRole,
  onContinue,
  onBackHome,
  onOpenTerms,
  error = "",
}) {
  const resolvedSelectedRole = selectedRoleDetails(selectedRole || readRoleIntentFromQuery()).id;
  const activeRole = selectedRoleDetails(resolvedSelectedRole);

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="auth-header">
          <div
            className="auth-brand-badge"
            onClick={onBackHome}
            title="Return to home"
          >
            CB
          </div>

          <h1 className="selection:bg-[#3A4D39] selection:text-white">
            Choose your ChopBox portal
          </h1>
          <p className="auth-subheading">
            Sign in and account creation now happen inside each role portal. Pick the role you want to continue with, then we will open the correct ChopBox app.
          </p>
        </div>

        <div className="auth-role-picker mb-8">
          {ROLE_OPTIONS.map((option) => {
            const Icon = option.icon;

            return (
              <button
                key={option.id}
                type="button"
                className={resolvedSelectedRole === option.id ? "role-choice active" : "role-choice"}
                onClick={() => onSelectRole(option.id)}
              >
                <Icon size={20} strokeWidth={2} />
                <span className="text-[0.7rem] uppercase tracking-wider">{option.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mb-6 rounded-[2rem] border border-[#3A4D39]/12 bg-[#F6F8F6] px-5 py-4 text-left">
          <p className="eyebrow mb-2 text-[0.65rem] font-bold uppercase tracking-widest text-chop-moss">
            Selected portal
          </p>
          <strong className="block text-base text-chop-dark">{activeRole.label}</strong>
          <p className="mt-1 text-sm text-chop-muted">{activeRole.summary}</p>
        </div>

        <button
          type="button"
          className="cbx-btn cbx-btn-primary w-full"
          onClick={onContinue}
        >
          Continue to {activeRole.label} portal
          <ArrowRight size={16} strokeWidth={2} />
        </button>

        <div className="auth-helper-row">
          <button type="button" className="link-button" onClick={onBackHome}>
            Back to home
          </button>
          <button type="button" className="link-button" onClick={onOpenTerms}>
            Read terms
          </button>
        </div>

        {error ? <p className="message error">{error}</p> : null}
      </section>
    </main>
  );
}
