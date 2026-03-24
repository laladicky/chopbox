import { BellRing, CheckCircle2, ShieldQuestion } from "lucide-react";

const STATUS_META = {
  success: {
    title: "Done",
    Icon: CheckCircle2,
  },
  error: {
    title: "Needs attention",
    Icon: ShieldQuestion,
  },
  info: {
    title: "Update",
    Icon: BellRing,
  },
};

export default function StatusBanner({ status }) {
  if (!status?.message) {
    return null;
  }

  const type = status.type ?? "info";
  const { title, Icon } = STATUS_META[type] ?? STATUS_META.info;

  return (
    <div
      className={`message status-banner ${type}`}
      role={type === "error" ? "alert" : "status"}
      aria-live={type === "error" ? "assertive" : "polite"}
    >
      <div className="status-banner-icon" aria-hidden="true">
        <Icon size={17} strokeWidth={1.9} />
      </div>
      <div className="status-banner-copy">
        <strong>{title}</strong>
        <p>{status.message}</p>
      </div>
    </div>
  );
}
