import React from "react";
import { Loader2 } from "lucide-react";

function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

const VARIANT_CLASS = {
  primary: "cbx-btn-primary",
  secondary: "cbx-btn-secondary",
  ghost: "cbx-btn-ghost",
};

const SIZE_CLASS = {
  sm: "cbx-btn-sm",
  md: "",
  lg: "cbx-btn-lg",
};

export default function Button({
  as: Component = "button",
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  children,
  disabled,
  leftIcon: LeftIcon,
  rightIcon: RightIcon,
  ...props
}) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <Component
      className={cx("cbx-btn", VARIANT_CLASS[variant], SIZE_CLASS[size], className)}
      disabled={Component === "button" ? isDisabled : undefined}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
      {!loading && LeftIcon ? <LeftIcon size={16} aria-hidden="true" /> : null}
      <span>{children}</span>
      {!loading && RightIcon ? <RightIcon size={16} aria-hidden="true" /> : null}
    </Component>
  );
}
