import React from "react";
import { cx } from "./cx.js";

const BADGE_VARIANTS = {
  status: "cbx-badge-status",
  trust: "cbx-badge-trust",
  mc: "cbx-badge-mc",
};

export default function Badge({
  as: Component = "span",
  children,
  variant = "status",
  state = "neutral",
  icon = null,
  className = "",
  ...props
}) {
  const resolvedVariant = BADGE_VARIANTS[variant] ?? BADGE_VARIANTS.status;

  return (
    <Component
      className={cx("cbx-badge", resolvedVariant, className)}
      data-state={state}
      {...props}
    >
      {icon ? <span className="cbx-badge__icon" aria-hidden="true">{icon}</span> : null}
      {children}
    </Component>
  );
}
