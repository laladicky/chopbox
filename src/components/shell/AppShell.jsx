import React from "react";

function cx(...classes) {
    return classes.filter(Boolean).join(" ");
}

export default function AppShell({
    className = "",
    topbar = null,
    nav = null,
    aside = null,
    children,
}) {
    return (
        <div className={cx("cbx-app-frame", aside ? "has-aside" : "", className)}>
            {topbar ? <header className="cbx-app-frame__topbar">{topbar}</header> : null}
            <div className="cbx-app-frame__body">
                {nav ? <aside className="cbx-app-frame__nav">{nav}</aside> : null}
                <main className="cbx-app-frame__main">{children}</main>
                {aside ? <aside className="cbx-app-frame__aside">{aside}</aside> : null}
            </div>
        </div>
    );
}
