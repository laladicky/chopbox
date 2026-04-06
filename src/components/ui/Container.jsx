import React from "react";

function cx(...classes) {
    return classes.filter(Boolean).join(" ");
}

const SIZE_CLASS = {
    sm: "cbx-container cbx-container-sm",
    md: "cbx-container cbx-container-md",
    lg: "cbx-container",
    xl: "cbx-container cbx-container-xl",
};

export function Container({ as: Component = "div", size = "lg", className = "", children, ...props }) {
    return (
        <Component className={cx(SIZE_CLASS[size], className)} {...props}>
            {children}
        </Component>
    );
}

export function Section({ as: Component = "section", className = "", children, ...props }) {
    return (
        <Component className={cx("cbx-section", className)} {...props}>
            {children}
        </Component>
    );
}
