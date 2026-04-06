import React from "react";

function cx(...classes) {
    return classes.filter(Boolean).join(" ");
}

export default function AppTopbar({
    className = "",
    brand = null,
    actions = null,
    subtitle = "",
}) {
    return (
        <div className={cx("cbx-topbar", className)}>
            <div className="cbx-topbar__brand">
                {brand}
                {subtitle ? <p className="cbx-topbar__subtitle">{subtitle}</p> : null}
            </div>
            {actions ? <div className="cbx-topbar__actions">{actions}</div> : null}
        </div>
    );
}
