import {
  forwardRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant =
  | "primary"
  | "cta"
  | "secondary"
  | "ink"
  | "ghost"
  | "danger";
export type ButtonSize = "md" | "sm" | "lg";

const variantClass: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-green text-white hover:bg-brand-green-hover active:bg-brand-green-hover active:brightness-95 disabled:bg-brand-green/40",
  /** Conversion CTA — orange (Coffee-Tech–style attention). */
  cta: "bg-brand-orange text-ink hover:bg-brand-orange-hover active:bg-brand-orange-hover active:brightness-95 disabled:bg-brand-orange/40",
  secondary:
    "border border-line bg-paper-elevated text-ink hover:bg-brand-green-soft active:bg-brand-green-soft disabled:opacity-50",
  /** Dark fill for “Ver detalhes” on white/elevated surfaces — distinct at rest. */
  ink: "bg-ink text-white hover:bg-ink/90 active:bg-ink/85 disabled:bg-ink/40",
  ghost:
    "bg-transparent text-ink hover:bg-brand-green-soft active:bg-brand-green-soft disabled:opacity-50",
  danger:
    "bg-danger text-white hover:bg-danger-hover active:bg-danger-hover active:brightness-95 disabled:bg-danger/40",
};

const sizeClass: Record<ButtonSize, string> = {
  sm: "min-h-11 h-11 px-3 text-sm",
  md: "min-h-11 h-11 px-4 text-sm",
  lg: "min-h-12 h-12 px-5 text-base",
};

export function buttonClassName(options?: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  loading?: boolean;
}): string {
  const variant = options?.variant ?? "primary";
  const size = options?.size ?? "md";
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-[background-color,color,opacity,transform,box-shadow] duration-[var(--duration-base)] ease-[var(--ease-standard)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green active:scale-[0.99] disabled:pointer-events-none motion-reduce:transition-none motion-reduce:active:scale-100",
    variantClass[variant],
    sizeClass[size],
    options?.loading && "cursor-wait opacity-80",
    options?.className,
  );
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children: ReactNode;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      loading = false,
      className,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        className={buttonClassName({ variant, size, className, loading })}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <span className="ds-caption text-current">Carregando…</span>
        ) : (
          children
        )}
      </button>
    );
  },
);
