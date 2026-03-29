import React, { forwardRef } from "react";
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

const CONTENT_PADDING = {
  default: "",
  tight: "cbx-app-shell__inner--tight",
  flush: "cbx-app-shell__inner--flush",
};

const AppShell = forwardRef(function AppShell({
  as: Component = "main",
  children,
  variant = "default",
  state = "default",
  contentWidth = "default",
  contentPadding = "default",
  header = null,
  footer = null,
  className = "",
  contentClassName = "",
  ...props
}, ref) {
  const resolvedVariant = APP_SHELL_VARIANTS[variant] ?? APP_SHELL_VARIANTS.default;
  const resolvedContentWidth = CONTENT_WIDTHS[contentWidth] ?? CONTENT_WIDTHS.default;
  const resolvedContentPadding = CONTENT_PADDING[contentPadding] ?? CONTENT_PADDING.default;

  return (
    <Component
      ref={ref}
      className={cx("cbx-app-shell relative isolate", className)}
      data-variant={resolvedVariant}
      data-state={state}
      {...props}
    >
      {header ? <div className="cbx-app-shell__slot cbx-app-shell__slot--header">{header}</div> : null}
      <div className={cx("cbx-app-shell__inner", resolvedContentWidth, resolvedContentPadding, contentClassName)}>
        {children}
      </div>
      {footer ? <div className="cbx-app-shell__slot cbx-app-shell__slot--footer">{footer}</div> : null}
    </Component>
  );
});

AppShell.displayName = "AppShell";

export default AppShell;
