import React from "react";
import { cx } from "./cx.js";

const BUTTON_VARIANTS = {
  primary: "cbx-btn-primary",
  secondary: "cbx-btn-secondary",
  ghost: "cbx-btn-ghost",
};

const BUTTON_SIZES = {
  sm: "cbx-btn-sm",
  md: "",
  lg: "cbx-btn-lg",
};

export default function Button({
  children,
  variant = "primary",
  state = "default",
  size = "md",
  className = "",
  type = "button",
  disabled = false,
  ...props
}) {
  const resolvedVariant = BUTTON_VARIANTS[variant] ?? BUTTON_VARIANTS.primary;
  const resolvedSize = BUTTON_SIZES[size] ?? BUTTON_SIZES.md;
  const isDisabled = disabled || state === "disabled" || state === "loading";

  return (
    <button
      type={type}
      className={cx("cbx-btn", resolvedVariant, resolvedSize, className)}
      data-state={state}
      disabled={isDisabled}
      aria-busy={state === "loading" ? "true" : undefined}
      {...props}
    >
      {children}
    </button>
  );
}
