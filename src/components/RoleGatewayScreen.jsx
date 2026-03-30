import {
  ArrowRight,
  Bike,
  Clock3,
  GraduationCap,
  LifeBuoy,
  LogOut,
  Settings,
  Shield,
  Store,
} from "lucide-react";

const ROLE_DETAILS = {
  student: {
    label: "Student",
    icon: GraduationCap,
    summary: "Top up meal credits, order from campus vendors, and keep food spending focused.",
  },
  vendor: {
    label: "Vendor",
    icon: Store,
    summary: "Manage campus orders, kitchen flow, and delivery handoff from one role surface.",
  },
  rider: {
    label: "Rider",
    icon: Bike,
    summary: "Track pickup, delivery, and earnings in one operational campus flow.",
  },
  admin: {
    label: "Admin",
    icon: Shield,
    summary: "Review operations, approvals, payouts, and interventions from the control surface.",
  },
};

function gatewayCopy(gatewayState, roleLabel) {
  if (gatewayState.kind === "onboarding_incomplete") {
    return {
      tone: "accent",
      badge: "Resume setup",
      title: `Finish your ${roleLabel.toLowerCase()} setup`,
      description: "Your account exists, but a few profile details still need to be completed before ChopBox can route you safely.",
      guidance: "Resume onboarding to fill the required profile fields already used by the backend.",
      primaryLabel: "Resume onboarding",
      secondaryLabel: null,
    };
  }

  if (gatewayState.kind === "pending_approval") {
    return {
      tone: "neutral",
      badge: "Pending approval",
      title: `${roleLabel} review is still in progress`,
      description: "Backend approval is still the source of truth. This gateway reflects your current review state without unlocking restricted actions early.",
      guidance: `You can open the ${roleLabel.toLowerCase()} dashboard to review your current surface while ChopBox keeps live permissions locked.`,
      primaryLabel: `Open ${roleLabel.toLowerCase()} dashboard`,
      secondaryLabel: "Need help?",
    };
  }

  if (gatewayState.kind === "needs_action") {
    return {
      tone: "danger",
      badge: "Action needed",
      title: `${roleLabel} account needs attention`,
      description: "Your review came back with follow-up needed. Update the profile details tied to this role, then keep working with backend review as the authority.",
      guidance: "Refreshing these onboarding details does not self-approve the account. It only updates the profile data admins review.",
      primaryLabel: "Update details",
      secondaryLabel: `Open ${roleLabel.toLowerCase()} dashboard`,
    };
  }

  return {
    tone: "success",
    badge: "Ready",
    title: `${roleLabel} role is ready`,
    description: "Use `/start` as the safe entry point, then continue into the correct role surface with your current backend-backed state already resolved.",
    guidance: `Open the ${roleLabel.toLowerCase()} dashboard when you are ready to continue.`,
    primaryLabel: `Open ${roleLabel.toLowerCase()} dashboard`,
    secondaryLabel: "Settings",
  };
}

export default function RoleGatewayScreen({
  gatewayState,
  profileName,
  onOpenDashboard,
  onResumeOnboarding,
  onOpenSettings,
  onOpenSupport,
  onSignOut,
}) {
  const details = ROLE_DETAILS[gatewayState?.role] ?? ROLE_DETAILS.student;
  const copy = gatewayCopy(gatewayState, details.label);
  const Icon = details.icon;

  return (
    <main className="auth-shell bg-chop-sage min-h-screen flex items-center justify-center p-6">
      <section className="auth-card gateway-card bg-white rounded-[3rem] p-10 shadow-2xl border border-chop-moss/10 max-w-xl w-full">
        <div className="gateway-header">
          <span className={`status-pill ${copy.tone}`}>{copy.badge}</span>
          <div className="gateway-role-chip">
            <Icon size={16} strokeWidth={1.9} />
            <span>{details.label}</span>
          </div>
        </div>

        <div className="auth-brand gateway-brand">
          <div className="brand-lockup">
            <div className="brand-mark">
              <Icon size={18} strokeWidth={2} />
            </div>
            <div>
              <p className="eyebrow text-chop-moss font-bold uppercase tracking-widest text-xs mb-2">ChopBox start</p>
              <h1 className="text-3xl font-bold italic text-chop-dark">{copy.title}</h1>
            </div>
          </div>
        </div>

        <p className="muted gateway-summary">{copy.description}</p>

        {profileName ? (
          <div className="gateway-identity-strip">
            <strong>{profileName}</strong>
            <span>{details.summary}</span>
          </div>
        ) : null}

        <div className="gateway-guidance-card">
          <div className="gateway-guidance-heading">
            <Clock3 size={16} strokeWidth={1.9} />
            <strong>What happens next</strong>
          </div>
          <p>{copy.guidance}</p>
        </div>

        {gatewayState?.reviewNote ? (
          <p className={`message p-4 rounded-xl text-sm font-medium ${gatewayState.kind === "needs_action" ? "bg-red-50 text-red-800" : "bg-chop-sage/30 text-chop-moss"}`}>
            Review note: {gatewayState.reviewNote}
          </p>
        ) : null}

        <div className="actions">
          {gatewayState.kind === "onboarding_incomplete" || gatewayState.kind === "needs_action" ? (
            <button type="button" onClick={onResumeOnboarding}>
              <ArrowRight size={16} strokeWidth={1.9} />
              {copy.primaryLabel}
            </button>
          ) : (
            <button type="button" onClick={onOpenDashboard}>
              <ArrowRight size={16} strokeWidth={1.9} />
              {copy.primaryLabel}
            </button>
          )}

          {gatewayState.kind === "pending_approval" ? (
            <button type="button" className="secondary" onClick={onOpenSupport}>
              <LifeBuoy size={16} strokeWidth={1.9} />
              {copy.secondaryLabel}
            </button>
          ) : null}

          {gatewayState.kind === "needs_action" ? (
            <button type="button" className="secondary" onClick={onOpenDashboard}>
              <Icon size={16} strokeWidth={1.9} />
              {copy.secondaryLabel}
            </button>
          ) : null}

          {gatewayState.kind === "active" ? (
            <button type="button" className="secondary" onClick={onOpenSettings}>
              <Settings size={16} strokeWidth={1.9} />
              {copy.secondaryLabel}
            </button>
          ) : null}

          <button type="button" className="ghost" onClick={onSignOut}>
            <LogOut size={16} strokeWidth={1.9} />
            Sign out
          </button>
        </div>
      </section>
    </main>
  );
}
