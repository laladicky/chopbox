import React, { forwardRef } from "react";
import { cx } from "./cx.js";

const SECTION_VARIANTS = {
  default: "",
  narrow: "cbx-section--narrow",
  wide: "cbx-section--wide",
  full: "cbx-section--full",
};

const SECTION_TONES = {
  default: "",
  surface: "cbx-section-surface",
  dark: "cbx-section-surface-dark",
};

const SectionContainer = forwardRef(function SectionContainer({
  as: Component = "section",
  children,
  variant = "default",
  state = "default",
  tone = "default",
  className = "",
  ...props
}, ref) {
  const resolvedVariant = SECTION_VARIANTS[variant] ?? SECTION_VARIANTS.default;
  const resolvedTone = SECTION_TONES[tone] ?? SECTION_TONES.default;

  return (
    <Component
      ref={ref}
      className={cx("cbx-section relative", resolvedVariant, resolvedTone, className)}
      data-state={state}
      {...props}
    >
      {children}
    </Component>
  );
});

SectionContainer.displayName = "SectionContainer";

export default SectionContainer;
