import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleAlert,
  CircleX,
  Clock3,
  MapPinned,
  Phone,
  ShieldCheck,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import { getVendorApplicationStatus, submitVendorApplication } from "../lib/api.js";
import "./PublicVendorApplicationPage.css";

const STORAGE_KEY = "chopbox.vendorApplication.latest.v1";

const STATUS_CONTENT = {
  pending: {
    label: "Pending review",
    tone: "pending",
    Icon: Clock3,
    title: "Your application is in review",
    body: "We are checking campus fit, operating readiness, and whether your kitchen fits ChopBox's prepaid campus delivery flow.",
    noteLabel: "What happens next",
    noteFallback: "You do not need to do anything right now. We will move this application forward once review is complete.",
  },
  approved: {
    label: "Approved",
    tone: "approved",
    Icon: CheckCircle2,
    title: "You are cleared for the next step",
    body: "Your application is approved. Create or sign in to your ChopBox vendor account using the same email address to activate this approval in-app.",
    noteLabel: "Next step",
    noteFallback: "Use the same email address when creating your vendor account so the approval can carry into your vendor access.",
  },
  action_needed: {
    label: "Action needed",
    tone: "action-needed",
    Icon: CircleAlert,
    title: "More details are required",
    body: "We still need corrections or missing information before this application can be approved.",
    noteLabel: "What to fix",
    noteFallback: "Review the requested updates below, then submit a fresh application with the corrected details.",
  },
  rejected: {
    label: "Rejected",
    tone: "rejected",
    Icon: CircleX,
    title: "This application was not approved",
    body: "This application was reviewed and not approved for the ChopBox vendor network in its current form.",
    noteLabel: "Review note",
    noteFallback: "You can return later with a stronger operational fit for the platform.",
  },
};

function readStoredApplication() {
  if (typeof window === "undefined") return { application_code: "", email: "" };

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;

    return {
      application_code: typeof parsed?.application_code === "string" ? parsed.application_code : "",
      email: typeof parsed?.email === "string" ? parsed.email : "",
    };
  } catch {
    return { application_code: "", email: "" };
  }
}

function persistStoredApplication(values) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
      application_code: String(values?.application_code ?? "").trim().toUpperCase(),
      email: String(values?.email ?? "").trim().toLowerCase(),
    }));
  } catch {
    // Ignore storage failures in the public flow.
  }
}

function formatDateTime(value) {
  if (!value) return "Not available";
  return new Date(value).toLocaleString();
}

function StatusBadge({ status }) {
  const content = STATUS_CONTENT[status] ?? STATUS_CONTENT.pending;
  return <span className={`cbx-vendor-status-badge cbx-vendor-status-badge--${content.tone}`}>{content.label}</span>;
}

function DetailRow({ Icon, label, value }) {
  return (
    <div className="cbx-vendor-detail-row">
      <span className="cbx-vendor-detail-row__label">
        <Icon size={15} strokeWidth={2} />
        {label}
      </span>
      <strong>{value || "Not provided"}</strong>
    </div>
  );
}

function StatusStep({ status, active }) {
  const content = STATUS_CONTENT[status];
  const Icon = content.Icon;

  return (
    <article className={active ? "cbx-vendor-step is-active" : "cbx-vendor-step"}>
      <span className="cbx-vendor-step__icon" aria-hidden="true">
        <Icon size={17} strokeWidth={2} />
      </span>
      <div>
        <strong>{content.label}</strong>
        <p>{content.body}</p>
      </div>
    </article>
  );
}

function SuccessState({ result, onBackHome, onOpenStatus }) {
  return (
    <div className="cbx-vendor-success">
      <span className="cbx-vendor-success__icon" aria-hidden="true">
        <CheckCircle2 size={22} strokeWidth={2} />
      </span>
      <div>
        <p className="cbx-vendor-section-label">Application received</p>
        <h2>We have your vendor application</h2>
        <p>Save your application code and use it with your email address to check status later.</p>
      </div>

      <div className="cbx-vendor-code-card">
        <span>Application code</span>
        <strong>{result.application_code}</strong>
        <p>{result.email}</p>
      </div>

      <div className="cbx-vendor-actions">
        <button type="button" className="cbx-vendor-button cbx-vendor-button--primary" onClick={onOpenStatus}>
          Check application status
          <ArrowRight size={16} strokeWidth={2} />
        </button>
        <button type="button" className="cbx-vendor-button cbx-vendor-button--secondary" onClick={onBackHome}>
          Return home
        </button>
      </div>
    </div>
  );
}

export default function PublicVendorApplicationPage({
  mode = "apply",
  onBackHome,
  onOpenStatus,
  onOpenApplicationForm,
  onOpenVendorAuth,
}) {
  const stored = readStoredApplication();
  const autoLoadedRef = useRef(false);
  const [applyForm, setApplyForm] = useState({
    business_name: "",
    contact_name: "",
    phone: "",
    email: stored.email,
    campus: "",
    operating_area: "",
    cuisine_type: "",
    business_description: "",
  });
  const [statusForm, setStatusForm] = useState({
    application_code: stored.application_code,
    email: stored.email,
  });
  const [submissionPending, setSubmissionPending] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const [submissionResult, setSubmissionResult] = useState(null);
  const [lookupPending, setLookupPending] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [lookupResult, setLookupResult] = useState(null);

  async function lookupApplication(overrideValues = null) {
    const nextValues = overrideValues ?? statusForm;
    setLookupPending(true);
    setLookupError("");

    try {
      const result = await getVendorApplicationStatus(nextValues);
      setLookupResult(result);
      setStatusForm({
        application_code: result.application_code ?? nextValues.application_code,
        email: result.email ?? nextValues.email,
      });
      persistStoredApplication({
        application_code: result.application_code,
        email: result.email,
      });
      return result;
    } catch (error) {
      setLookupResult(null);
      setLookupError(error instanceof Error ? error.message : "Could not load application status.");
      return null;
    } finally {
      setLookupPending(false);
    }
  }

  useEffect(() => {
    if (mode !== "status" || autoLoadedRef.current || !stored.application_code || !stored.email) {
      return;
    }

    autoLoadedRef.current = true;
    void lookupApplication({
      application_code: stored.application_code,
      email: stored.email,
    });
  }, [mode, stored.application_code, stored.email]);

  async function handleApplySubmit(event) {
    event.preventDefault();
    setSubmissionPending(true);
    setSubmissionError("");

    try {
      const result = await submitVendorApplication(applyForm);
      setSubmissionResult(result);
      setStatusForm({
        application_code: result.application_code ?? "",
        email: result.email ?? applyForm.email,
      });
      persistStoredApplication({
        application_code: result.application_code,
        email: result.email ?? applyForm.email,
      });
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : "Could not submit the application.");
    } finally {
      setSubmissionPending(false);
    }
  }

  function handleStatusSubmit(event) {
    event.preventDefault();
    void lookupApplication();
  }

  const headerTitle = mode === "apply" ? "Apply to join the ChopBox vendor network" : "Check your vendor application status";
  const headerBody = mode === "apply"
    ? "Share the practical details we need to review your kitchen, campus coverage, and operating fit before vendor access is opened."
    : "Use your application code and email address to see where your onboarding review stands.";
  const currentStatus = lookupResult?.status ?? null;
  const statusContent = STATUS_CONTENT[currentStatus] ?? STATUS_CONTENT.pending;
  const StatusIcon = statusContent.Icon;

  return (
    <main className={`cbx-vendor-public cbx-vendor-public--${mode}`}>
      <div className="cbx-vendor-public__frame">
        <header className="cbx-vendor-public__nav">
          <button type="button" className="cbx-vendor-brand" onClick={onBackHome}>
            <span className="cbx-vendor-brand__mark">CB</span>
            <span>
              <strong>ChopBox</strong>
              <small>Vendor onboarding</small>
            </span>
          </button>

          <div className="cbx-vendor-public__nav-actions">
            {mode === "apply" ? (
              <button type="button" className="cbx-vendor-nav-link" onClick={onOpenStatus}>Check status</button>
            ) : (
              <button type="button" className="cbx-vendor-nav-link" onClick={onOpenApplicationForm}>New application</button>
            )}
            <button type="button" className="cbx-vendor-button cbx-vendor-button--secondary" onClick={onBackHome}>
              <ArrowLeft size={16} strokeWidth={2} />
              Back home
            </button>
          </div>
        </header>

        {mode === "apply" ? (
          <div className="mb-20">
            <section className="relative overflow-hidden rounded-[4rem] bg-[#1A2E22] px-8 py-24 text-white shadow-2xl lg:px-16 mb-8">
              <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: "radial-gradient(white 2px, transparent 2px)", backgroundSize: "32px 32px" }} />
              <div className="absolute -top-32 -right-32 h-[500px] w-[500px] rounded-full bg-[#3A4D39]/40 blur-[120px]" />
              
              <div className="relative z-10 max-w-4xl">
                <div className="mb-6 inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/5 px-4 py-2 backdrop-blur-md">
                  <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#A4C3A3]">
                    Vendor Network Expansion
                  </span>
                </div>
                
                <h1 className="mb-8 font-display text-5xl font-black uppercase italic leading-[0.9] tracking-tighter md:text-7xl">
                  End the <span className="text-[#10B981]">Ghost Order</span> Era. <br/> Get Paid Before You Cook.
                </h1>
                
                <p className="mb-10 max-w-2xl text-lg font-medium leading-relaxed text-white/70">
                  Phone calls are unpredictable. "Pay on delivery" is a liability. ChopBox routes 100% pre-funded Meal Credit (MC) orders directly to your kitchen.
                </p>
                
                <button 
                  onClick={() => document.getElementById("vendor-form-anchor")?.scrollIntoView({ behavior: "smooth" })}
                  className="rounded-full bg-[#3A4D39] px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition-colors hover:bg-white hover:text-[#1A2E22]"
                >
                  Start Application
                </button>
              </div>
            </section>

            <section className="grid gap-6 md:grid-cols-3 mb-8">
              <div className="p-10 rounded-[3rem] bg-[#F6F8F6] border border-black/5 hover:border-[#3A4D39] transition-colors">
                <Store size={32} className="text-[#3A4D39] mb-6" />
                <h3 className="font-display text-2xl font-black italic uppercase tracking-tighter mb-4 text-[#1A2E22]">Why join if students can call me?</h3>
                <p className="text-gray-500 font-medium text-sm leading-relaxed">
                  When a student calls, your operation assumes all the financial risk. When an order arrives via ChopBox, the funds are already locked in Escrow. Zero risk.
                </p>
              </div>
              <div className="p-10 rounded-[3rem] bg-[#F6F8F6] border border-black/5 hover:border-[#3A4D39] transition-colors">
                <CheckCircle2 size={32} className="text-[#3A4D39] mb-6" />
                <h3 className="font-display text-2xl font-black italic uppercase tracking-tighter mb-4 text-[#1A2E22]">Smarter Batching</h3>
                <p className="text-gray-500 font-medium text-sm leading-relaxed">
                  Stop pausing the kitchen for one delivery. ChopBox groups demand by hall (e.g. 15 plates to Casely Hayford), allowing you to prep and fulfill efficiently.
                </p>
              </div>
              <div className="p-10 rounded-[3rem] bg-[#F6F8F6] border border-black/5 hover:border-[#3A4D39] transition-colors">
                <ShieldCheck size={32} className="text-[#3A4D39] mb-6" />
                <h3 className="font-display text-2xl font-black italic uppercase tracking-tighter mb-4 text-[#1A2E22]">Structured Handoff</h3>
                <p className="text-gray-500 font-medium text-sm leading-relaxed">
                  No more fighting over which rider took which pack. Assigned riders collect batched orders cleanly, and the network tracks the exact destination.
                </p>
              </div>
            </section>
            
            <div id="vendor-form-anchor" className="h-10" />
          </div>
        ) : (
          <section className="cbx-vendor-hero">
            <div className="cbx-vendor-hero__copy">
              <span className="cbx-vendor-kicker">Public vendor flow</span>
              <h1>Check your vendor application status</h1>
              <p>Use your application code and email address to see where your onboarding review stands.</p>
              <div className="cbx-vendor-hero__chips">
                <span>Campus-first review</span>
                <span>Clear lifecycle states</span>
                <span>Approval carries into vendor access</span>
              </div>
            </div>

            <aside className="cbx-vendor-hero__panel">
              <div className="cbx-vendor-hero__panel-head">
                <ShieldCheck size={18} strokeWidth={2} />
                <div>
                  <strong>What we review</strong>
                  <p>Operational fit for a prepaid campus food system.</p>
                </div>
              </div>
              <div className="cbx-vendor-hero__panel-list">
                <p>Reliable contact details and business identity</p>
                <p>Campus coverage and operating area clarity</p>
                <p>Food category fit and concise kitchen description</p>
              </div>
            </aside>
          </section>
        )}

        <section className="cbx-vendor-layout">
          <article className="cbx-vendor-surface cbx-vendor-surface--main">
            {mode === "apply" ? (
              submissionResult ? (
                <SuccessState result={submissionResult} onBackHome={onBackHome} onOpenStatus={onOpenStatus} />
              ) : (
                <form className="cbx-vendor-form" onSubmit={handleApplySubmit}>
                  <div className="cbx-vendor-form__head">
                    <div>
                      <p className="cbx-vendor-section-label">Vendor application</p>
                      <h2>Tell us about your kitchen</h2>
                    </div>
                    <p>Keep the details practical and complete so review can move quickly.</p>
                  </div>

                  <div className="cbx-vendor-form__grid">
                    <label>
                      <span>Business name</span>
                      <input value={applyForm.business_name} onChange={(event) => setApplyForm((current) => ({ ...current, business_name: event.target.value }))} placeholder="Mama T's Kitchen" required />
                    </label>
                    <label>
                      <span>Contact name</span>
                      <input value={applyForm.contact_name} onChange={(event) => setApplyForm((current) => ({ ...current, contact_name: event.target.value }))} placeholder="Akosua Mensah" required />
                    </label>
                    <label>
                      <span>Phone</span>
                      <input type="tel" value={applyForm.phone} onChange={(event) => setApplyForm((current) => ({ ...current, phone: event.target.value }))} placeholder="024 000 0000" required />
                    </label>
                    <label>
                      <span>Email</span>
                      <input type="email" value={applyForm.email} onChange={(event) => setApplyForm((current) => ({ ...current, email: event.target.value }))} placeholder="vendor@example.com" required />
                    </label>
                    <label>
                      <span>Campus</span>
                      <input value={applyForm.campus} onChange={(event) => setApplyForm((current) => ({ ...current, campus: event.target.value }))} placeholder="KNUST" required />
                    </label>
                    <label>
                      <span>Operating area</span>
                      <input value={applyForm.operating_area} onChange={(event) => setApplyForm((current) => ({ ...current, operating_area: event.target.value }))} placeholder="Campus gate / Ayeduase" />
                    </label>
                    <label className="cbx-vendor-form__wide">
                      <span>Food category or cuisine type</span>
                      <input value={applyForm.cuisine_type} onChange={(event) => setApplyForm((current) => ({ ...current, cuisine_type: event.target.value }))} placeholder="Rice dishes, breakfast, local meals" required />
                    </label>
                    <label className="cbx-vendor-form__wide">
                      <span>Short description</span>
                      <textarea rows={4} value={applyForm.business_description} onChange={(event) => setApplyForm((current) => ({ ...current, business_description: event.target.value }))} placeholder="What you sell, when you operate, and why students buy from you." />
                    </label>
                  </div>

                  {submissionError ? <p className="cbx-vendor-message cbx-vendor-message--error">{submissionError}</p> : null}

                  <div className="cbx-vendor-actions">
                    <button type="submit" className="cbx-vendor-button cbx-vendor-button--primary" disabled={submissionPending}>
                      {submissionPending ? "Submitting..." : "Submit application"}
                      <ArrowRight size={16} strokeWidth={2} />
                    </button>
                    <button type="button" className="cbx-vendor-button cbx-vendor-button--secondary" onClick={onOpenStatus}>
                      Already applied? Check status
                    </button>
                  </div>
                </form>
              )
            ) : (
              <div className="cbx-vendor-status-shell">
                <form className="cbx-vendor-form cbx-vendor-form--compact" onSubmit={handleStatusSubmit}>
                  <div className="cbx-vendor-form__head">
                    <div>
                      <p className="cbx-vendor-section-label">Status lookup</p>
                      <h2>Find your application</h2>
                    </div>
                    <p>Use the code from your submission confirmation with the same email you applied with.</p>
                  </div>

                  <div className="cbx-vendor-form__grid cbx-vendor-form__grid--status">
                    <label>
                      <span>Application code</span>
                      <input value={statusForm.application_code} onChange={(event) => setStatusForm((current) => ({ ...current, application_code: event.target.value.toUpperCase() }))} placeholder="VEN-AB12CD34" required />
                    </label>
                    <label>
                      <span>Email</span>
                      <input type="email" value={statusForm.email} onChange={(event) => setStatusForm((current) => ({ ...current, email: event.target.value }))} placeholder="vendor@example.com" required />
                    </label>
                  </div>

                  {lookupError ? <p className="cbx-vendor-message cbx-vendor-message--error">{lookupError}</p> : null}

                  <div className="cbx-vendor-actions">
                    <button type="submit" className="cbx-vendor-button cbx-vendor-button--primary" disabled={lookupPending}>
                      {lookupPending ? "Checking..." : "Check status"}
                      <ArrowRight size={16} strokeWidth={2} />
                    </button>
                    <button type="button" className="cbx-vendor-button cbx-vendor-button--secondary" onClick={onOpenApplicationForm}>
                      Submit a new application
                    </button>
                  </div>
                </form>

                {lookupResult ? (
                  <section className={`cbx-vendor-status-card cbx-vendor-status-card--${statusContent.tone}`}>
                    <div className="cbx-vendor-status-card__head">
                      <div>
                        <p className="cbx-vendor-section-label">Current state</p>
                        <h2>{statusContent.title}</h2>
                      </div>
                      <StatusBadge status={lookupResult.status} />
                    </div>

                    <p className="cbx-vendor-status-card__body">{statusContent.body}</p>

                    <div className="cbx-vendor-status-card__note">
                      <span className="cbx-vendor-status-card__note-icon" aria-hidden="true">
                        <StatusIcon size={18} strokeWidth={2} />
                      </span>
                      <div>
                        <strong>{statusContent.noteLabel}</strong>
                        <p>{lookupResult.review_note || statusContent.noteFallback}</p>
                      </div>
                    </div>

                    <div className="cbx-vendor-detail-grid">
                      <DetailRow Icon={Building2} label="Business" value={lookupResult.business_name} />
                      <DetailRow Icon={MapPinned} label="Campus" value={lookupResult.campus} />
                      <DetailRow Icon={UtensilsCrossed} label="Cuisine" value={lookupResult.cuisine_type} />
                      <DetailRow Icon={Phone} label="Phone" value={lookupResult.phone} />
                      <DetailRow Icon={Clock3} label="Submitted" value={formatDateTime(lookupResult.submitted_at)} />
                      <DetailRow Icon={Store} label="Reviewed" value={formatDateTime(lookupResult.reviewed_at)} />
                    </div>

                    <div className="cbx-vendor-actions">
                      {lookupResult.status === "approved" ? (
                        <button type="button" className="cbx-vendor-button cbx-vendor-button--primary" onClick={onOpenVendorAuth}>
                          Create vendor account
                          <ArrowRight size={16} strokeWidth={2} />
                        </button>
                      ) : null}
                      {lookupResult.status === "action_needed" || lookupResult.status === "rejected" ? (
                        <button type="button" className="cbx-vendor-button cbx-vendor-button--primary" onClick={onOpenApplicationForm}>
                          Submit updated application
                          <ArrowRight size={16} strokeWidth={2} />
                        </button>
                      ) : null}
                      <button type="button" className="cbx-vendor-button cbx-vendor-button--secondary" onClick={onBackHome}>
                        Return home
                      </button>
                    </div>
                  </section>
                ) : null}
              </div>
            )}
          </article>

          <aside className="cbx-vendor-surface cbx-vendor-surface--aside">
            <div className="cbx-vendor-aside__section">
              <p className="cbx-vendor-section-label">Lifecycle</p>
              <h2>How review moves</h2>
              <div className="cbx-vendor-steps">
                {Object.keys(STATUS_CONTENT).map((status) => (
                  <StatusStep key={status} status={status} active={currentStatus ? currentStatus === status : mode === "apply" && status === "pending"} />
                ))}
              </div>
            </div>

            <div className="cbx-vendor-aside__section">
              <p className="cbx-vendor-section-label">What to keep ready</p>
              <div className="cbx-vendor-facts">
                <div>
                  <Store size={16} strokeWidth={2} />
                  <span>A stable kitchen or pickup identity students can recognize</span>
                </div>
                <div>
                  <Phone size={16} strokeWidth={2} />
                  <span>A reachable phone number and email for review follow-up</span>
                </div>
                <div>
                  <MapPinned size={16} strokeWidth={2} />
                  <span>Campus area details that help ChopBox structure fulfillment cleanly</span>
                </div>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
