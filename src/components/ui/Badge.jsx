import React from "react";
import { Sparkles } from "lucide-react";

function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

const TONE_CLASS = {
  primary: "cbx-badge-primary",
  success: "cbx-badge-success",
  warning: "cbx-badge-warning",
  danger: "cbx-badge-danger",
};

export default function Badge({
  tone = "primary",
  icon: Icon = Sparkles,
  className = "",
  children,
  ...props
}) {
  return (
    <span className={cx("cbx-badge", TONE_CLASS[tone], className)} {...props}>
      {Icon ? <Icon size={13} aria-hidden="true" /> : null}
      <span>{children}</span>
    </span>
  );
}
