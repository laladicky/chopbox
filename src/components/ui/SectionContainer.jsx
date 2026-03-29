import React from "react";
import { cx } from "./cx.js";

const SECTION_VARIANTS = {
  default: "",
  narrow: "cbx-section--narrow",
  wide: "cbx-section--wide",
  full: "cbx-section--full",
};

export default function SectionContainer({
  as: Component = "section",
  children,
  variant = "default",
  state = "default",
  className = "",
  ...props
}) {
  const resolvedVariant = SECTION_VARIANTS[variant] ?? SECTION_VARIANTS.default;

  return (
    <Component
      className={cx("cbx-section", resolvedVariant, className)}
      data-state={state}
      {...props}
    >
      {children}
    </Component>
  );
}
