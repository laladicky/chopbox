import React, { useEffect } from "react";
import { CheckCircle2, Info, TriangleAlert, XCircle } from "lucide-react";

const ICON_MAP = {
    success: CheckCircle2,
    info: Info,
    warning: TriangleAlert,
    error: XCircle,
};

function cx(...classes) {
    return classes.filter(Boolean).join(" ");
}

export default function Toast({
    open = false,
    title = "",
    message = "",
    tone = "info",
    duration = 3000,
    onClose,
}) {
    const Icon = ICON_MAP[tone] ?? Info;

    useEffect(() => {
        if (!open || !onClose || duration <= 0) return undefined;
        const timer = window.setTimeout(onClose, duration);
        return () => window.clearTimeout(timer);
    }, [open, duration, onClose]);

    if (!open) return null;

    return (
        <div className={cx("cbx-toast", `is-${tone}`)} role="status" aria-live="polite">
            <div className="cbx-toast__icon">
                <Icon size={16} aria-hidden="true" />
            </div>
            <div className="cbx-toast__copy">
                {title ? <strong>{title}</strong> : null}
                {message ? <p>{message}</p> : null}
            </div>
        </div>
    );
}
