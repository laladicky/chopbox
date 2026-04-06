import React from "react";

function cx(...classes) {
    return classes.filter(Boolean).join(" ");
}

export function Input({ className = "", ...props }) {
    return <input className={cx("cbx-input", className)} {...props} />;
}

export function Select({ className = "", children, ...props }) {
    return (
        <select className={cx("cbx-select", className)} {...props}>
            {children}
        </select>
    );
}

export function Textarea({ className = "", ...props }) {
    return <textarea className={cx("cbx-textarea", className)} {...props} />;
}

export function FieldGroup({ className = "", children, ...props }) {
    return (
        <div className={cx("cbx-stack-3", className)} {...props}>
            {children}
        </div>
    );
}
