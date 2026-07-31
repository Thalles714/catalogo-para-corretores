import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ButtonSweepVariant = "orange" | "outline" | "ink" | "whatsapp";
export type ButtonSweepSize = "sm" | "md" | "lg";

const sizeClass: Record<ButtonSweepSize, string> = {
  sm: "min-h-11 h-11 px-3 text-sm",
  md: "min-h-11 h-11 px-4 text-sm",
  lg: "min-h-12 h-12 px-5 text-base",
};

/**
 * Horizontal fill CTA — left→right sweep on hover/focus-visible.
 * Do not animate width; fill uses transform only.
 */
export function buttonSweepClassName(options?: {
  variant?: ButtonSweepVariant;
  size?: ButtonSweepSize;
  className?: string;
}): string {
  const variant = options?.variant ?? "orange";
  return cn(
    "btn-sweep group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-md font-semibold no-underline",
    /* Enter/exit durations live in globals.css (.btn-sweep / .btn-sweep__fill) */
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
    "active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50",
    "motion-reduce:transition-[color,background-color,border-color] motion-reduce:duration-150 motion-reduce:active:scale-100",
    sizeClass[options?.size ?? "md"],
    variant === "orange" &&
      "btn-sweep--orange border border-brand-orange bg-brand-orange text-ink focus-visible:outline-brand-orange",
    variant === "outline" &&
      "btn-sweep--outline border border-current bg-transparent focus-visible:outline-current",
    variant === "ink" &&
      "btn-sweep--ink border border-ink bg-ink text-white focus-visible:outline-ink",
    variant === "whatsapp" &&
      "btn-sweep--whatsapp border border-brand-green bg-[color-mix(in_srgb,var(--piaui-brand-green)_18%,white)] text-brand-green-hover shadow-none focus-visible:outline-brand-green",
    options?.className,
  );
}

type CommonProps = {
  variant?: ButtonSweepVariant;
  size?: ButtonSweepSize;
  children: ReactNode;
  className?: string;
};

export type ButtonSweepLinkProps = CommonProps &
  Omit<ComponentPropsWithoutRef<typeof Link>, "className" | "children"> & {
    href: string;
  };

export type ButtonSweepAnchorProps = CommonProps &
  Omit<ComponentPropsWithoutRef<"a">, "className" | "children" | "href"> & {
    href: string;
    external?: true;
  };

/**
 * Sweep button as Next Link (internal) or external <a> (WhatsApp).
 */
export function ButtonSweep(
  props: ButtonSweepLinkProps | ButtonSweepAnchorProps,
) {
  const {
    variant = "orange",
    size = "md",
    className,
    children,
    ...rest
  } = props;

  const classes = buttonSweepClassName({ variant, size, className });
  const inner = (
    <>
      <span className="btn-sweep__fill" aria-hidden />
      <span className="btn-sweep__label relative z-[1] inline-flex items-center gap-2">
        {children}
      </span>
    </>
  );

  if ("external" in props && props.external) {
    const { external: _e, href, ...anchorRest } = rest as ButtonSweepAnchorProps;
    void _e;
    return (
      <a href={href} className={classes} {...anchorRest}>
        {inner}
      </a>
    );
  }

  const { href, ...linkRest } = rest as ButtonSweepLinkProps;
  return (
    <Link href={href} className={classes} {...linkRest}>
      {inner}
    </Link>
  );
}
