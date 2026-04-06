import React from "react";
import { X } from "lucide-react";

function cx(...classes) {
    return classes.filter(Boolean).join(" ");
}

export default function Modal({
    open = false,
    title = "",
    children,
    onClose,
    className = "",
}) {
    if (!open) return null;

    return (
        <div className="cbx-overlay" role="presentation">
            <div className="cbx-overlay__backdrop" onClick={onClose} />
            <div role="dialog" aria-modal="true" className={cx("cbx-modal", className)}>
                <div className="cbx-modal__header">
                    <h3>{title}</h3>
                    <button type="button" className="cbx-btn cbx-btn-ghost cbx-btn-sm" onClick={onClose} aria-label="Close modal">
                        <X size={16} />
                    </button>
                </div>
                <div className="cbx-modal__body">{children}</div>
            </div>
        </div>
    );
}
