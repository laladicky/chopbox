import React from "react";
import { cx } from "./cx.js";

const APP_SHELL_VARIANTS = {
  default: "default",
  surface: "surface",
  plain: "plain",
};

const CONTENT_WIDTHS = {
  default: "",
  narrow: "cbx-app-shell__inner--narrow",
  wide: "cbx-app-shell__inner--wide",
  full: "cbx-app-shell__inner--full",
};

export default function AppShell({
  as: Component = "main",
  children,
  variant = "default",
  state = "default",
  contentWidth = "default",
  className = "",
  contentClassName = "",
  ...props
}) {
  const resolvedVariant = APP_SHELL_VARIANTS[variant] ?? APP_SHELL_VARIANTS.default;
  const resolvedContentWidth = CONTENT_WIDTHS[contentWidth] ?? CONTENT_WIDTHS.default;

  return (
    <Component
      className={cx("cbx-app-shell", className)}
      data-variant={resolvedVariant}
      data-state={state}
      {...props}
    >
      <div className={cx("cbx-app-shell__inner", resolvedContentWidth, contentClassName)}>
        {children}
      </div>
    </Component>
  );
}
