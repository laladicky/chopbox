import React from "react";

function cx(...classes) {
    return classes.filter(Boolean).join(" ");
}

export default function AppNavShell({
    items = [],
    className = "",
    orientation = "auto",
}) {
    return (
        <nav className={cx("cbx-nav-shell", `is-${orientation}`, className)} aria-label="Application navigation">
            {items.map((item) => (
                <button
                    key={item.key}
                    type="button"
                    className={cx("cbx-nav-shell__item", item.active ? "is-active" : "")}
                    onClick={item.onClick}
                    disabled={item.disabled}
                    aria-current={item.active ? "page" : undefined}
                >
                    {item.icon ? <item.icon size={17} aria-hidden="true" /> : null}
                    <span>{item.label}</span>
                </button>
            ))}
        </nav>
    );
}
