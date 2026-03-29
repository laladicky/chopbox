import React from "react";
import { cx } from "./cx.js";

const CARD_VARIANTS = {
  default: "cbx-card-default",
  elevated: "cbx-card-elevated",
  soft: "cbx-card-soft",
};

export default function Card({
  as: Component = "div",
  children,
  variant = "default",
  state = "default",
  className = "",
  ...props
}) {
  const resolvedVariant = CARD_VARIANTS[variant] ?? CARD_VARIANTS.default;

  return (
    <Component
      className={cx("cbx-card", resolvedVariant, className)}
      data-state={state}
      {...props}
    >
      {children}
    </Component>
  );
}
