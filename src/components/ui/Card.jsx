import React from "react";

function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

const TONE_CLASS = {
  base: "",
  soft: "cbx-card-soft",
  elevated: "cbx-card-elevated",
};

export default function Card({
  as: Component = "section",
  tone = "base",
  interactive = false,
  className = "",
  children,
  ...props
}) {
  return (
    <Component
      className={cx("cbx-card", TONE_CLASS[tone], className)}
      data-state={interactive ? "interactive" : undefined}
      {...props}
    >
      {children}
    </Component>
  );
}
