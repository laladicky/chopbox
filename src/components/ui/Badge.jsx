import React, { forwardRef } from "react";
import { cx } from "./cx.js";

const BADGE_VARIANTS = {
  status: "cbx-badge-status",
  trust: "cbx-badge-trust",
  mc: "cbx-badge-mc",
};

const BADGE_SIZES = {
  sm: "cbx-badge-sm",
  md: "",
  lg: "cbx-badge-lg",
};

const Badge = forwardRef(function Badge({
  as: Component = "span",
  children,
  variant = "status",
  state = "neutral",
  icon = null,
  size = "md",
  className = "",
  ...props
}, ref) {
  const resolvedVariant = BADGE_VARIANTS[variant] ?? BADGE_VARIANTS.status;
  const resolvedSize = BADGE_SIZES[size] ?? BADGE_SIZES.md;

  return (
    <Component
      ref={ref}
      className={cx("cbx-badge", resolvedVariant, resolvedSize, className)}
      data-state={state}
      {...props}
    >
      {icon ? <span className="cbx-badge__icon" aria-hidden="true">{icon}</span> : null}
      {children}
    </Component>
  );
});

Badge.displayName = "Badge";

export default Badge;
