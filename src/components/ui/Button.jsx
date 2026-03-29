import React, { forwardRef } from "react";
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

const Button = forwardRef(function Button({
  as: Component = "button",
  children,
  variant = "primary",
  state = "default",
  size = "md",
  leadingIcon = null,
  trailingIcon = null,
  fullWidth = false,
  iconOnly = false,
  className = "",
  type = "button",
  disabled = false,
  ...props
}, ref) {
  const resolvedVariant = BUTTON_VARIANTS[variant] ?? BUTTON_VARIANTS.primary;
  const resolvedSize = BUTTON_SIZES[size] ?? BUTTON_SIZES.md;
  const isDisabled = disabled || state === "disabled" || state === "loading";
  const isNativeButton = Component === "button";

  return (
    <Component
      ref={ref}
      type={isNativeButton ? type : undefined}
      className={cx(
        "cbx-btn relative isolate inline-flex max-w-full shrink-0 items-center justify-center overflow-hidden whitespace-nowrap align-middle",
        fullWidth && "w-full",
        iconOnly && "aspect-square px-0",
        !isNativeButton && isDisabled && "pointer-events-none",
        resolvedVariant,
        resolvedSize,
        className,
      )}
      data-state={state}
      disabled={isNativeButton ? isDisabled : undefined}
      aria-disabled={!isNativeButton && isDisabled ? "true" : undefined}
      aria-busy={state === "loading" ? "true" : undefined}
      {...props}
    >
      <span className={cx("cbx-btn__content inline-flex items-center justify-center gap-3", state === "loading" && "opacity-0")}>
        {leadingIcon ? <span className="inline-flex items-center justify-center" aria-hidden="true">{leadingIcon}</span> : null}
        {children != null ? <span>{children}</span> : null}
        {trailingIcon ? <span className="inline-flex items-center justify-center" aria-hidden="true">{trailingIcon}</span> : null}
      </span>
      {state === "loading" ? (
        <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <span className="cbx-btn__spinner" />
        </span>
      ) : null}
    </Component>
  );
});

Button.displayName = "Button";

export default Button;
