import React, { forwardRef } from "react";
import { cx } from "./cx.js";

const CARD_VARIANTS = {
  default: "cbx-card-default",
  elevated: "cbx-card-elevated",
  soft: "cbx-card-soft",
};

const CARD_PADDINGS = {
  none: "cbx-card-padding-none",
  sm: "cbx-card-padding-sm",
  md: "cbx-card-padding-md",
  lg: "cbx-card-padding-lg",
  default: "",
};

const Card = forwardRef(function Card({
  as: Component = "div",
  children,
  variant = "default",
  state = "default",
  padding = "default",
  className = "",
  ...props
}, ref) {
  const resolvedVariant = CARD_VARIANTS[variant] ?? CARD_VARIANTS.default;
  const resolvedPadding = CARD_PADDINGS[padding] ?? CARD_PADDINGS.default;

  return (
    <Component
      ref={ref}
      className={cx(
        "cbx-card relative",
        state === "interactive" && "cursor-pointer",
        resolvedVariant,
        resolvedPadding,
        className,
      )}
      data-state={state}
      {...props}
    >
      {children}
    </Component>
  );
});

Card.displayName = "Card";

export default Card;
