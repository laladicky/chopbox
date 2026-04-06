import React from "react";
import { X } from "lucide-react";

function cx(...classes) {
    return classes.filter(Boolean).join(" ");
}

export default function Drawer({
    open = false,
    side = "right",
    title = "",
    children,
    onClose,
    className = "",
}) {
    if (!open) return null;

    return (
        <div className="cbx-overlay" role="presentation">
            <div className="cbx-overlay__backdrop" onClick={onClose} />
            <aside className={cx("cbx-drawer", `is-${side}`, className)} aria-label={title || "Drawer"}>
                <div className="cbx-drawer__header">
                    <h3>{title}</h3>
                    <button type="button" className="cbx-btn cbx-btn-ghost cbx-btn-sm" onClick={onClose} aria-label="Close drawer">
                        <X size={16} />
                    </button>
                </div>
                <div className="cbx-drawer__body">{children}</div>
            </aside>
        </div>
    );
}
