"use client";

import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { siteContent } from "@/data/site-content";
import {
  buildWhatsAppUrl,
  type WhatsAppListingContext,
} from "@/lib/whatsapp";
import { cn } from "@/lib/cn";
import { trackGenerateLead } from "@/lib/tracking/data-layer";
import {
  DEMO_PORTFOLIO,
  isDemoBlockedHref,
} from "@/lib/demo-portfolio";
import { interceptDemoOutboundClick } from "@/components/site/demo-contact-notice";
import {
  ButtonSweep,
  type ButtonSweepSize,
  type ButtonSweepVariant,
} from "./button-sweep";

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("size-4 shrink-0", className)}
      aria-hidden
      fill="currentColor"
    >
      <path d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.94.57 3.76 1.56 5.3L2 22l5.05-1.65a9.9 9.9 0 0 0 4.99 1.27h.01c5.46 0 9.89-4.4 9.89-9.83C21.94 6.4 17.5 2 12.04 2Zm5.5 13.97c-.23.64-1.34 1.18-1.86 1.26-.48.07-1.08.1-1.74-.11-.4-.12-.91-.28-1.57-.55-2.76-1.19-4.56-3.97-4.7-4.15-.14-.18-1.15-1.53-1.15-2.92 0-1.39.73-2.07.99-2.35.26-.28.57-.35.76-.35h.55c.17 0 .4-.07.63.48.23.56.79 1.93.86 2.07.07.14.12.3.02.48-.1.18-.14.3-.28.46-.14.16-.3.36-.43.48-.14.14-.29.29-.12.56.16.28.73 1.2 1.56 1.94 1.08.96 1.98 1.26 2.26 1.4.28.14.44.12.6-.07.17-.18.7-.81.88-1.09.19-.28.37-.23.63-.14.26.1 1.64.77 1.92.91.28.14.47.21.54.32.07.12.07.67-.16 1.31Z" />
    </svg>
  );
}

export type WhatsAppButtonProps = {
  listing?: WhatsAppListingContext;
  genericMessage?: string;
  source?: string;
  /** Effective digits (company or listing). Prefer passing from server resolution. */
  whatsappDigits?: string | null;
  children?: ReactNode;
  size?: ButtonSweepSize;
  className?: string;
  /** Visual sweep variant — default soft-green conversion CTA. */
  variant?: Extract<ButtonSweepVariant, "whatsapp" | "orange" | "outline">;
  /** Hide the inline WhatsApp mark (default shows icon). */
  hideIcon?: boolean;
  /**
   * When false, render a plain bordered control (no ButtonSweep).
   * Used in the topbar so header chrome stays free of sweep motion.
   */
  sweep?: boolean;
} & Omit<ComponentPropsWithoutRef<"a">, "href" | "children" | "className">;

const plainSizeClass: Record<ButtonSweepSize, string> = {
  sm: "min-h-11 px-3.5 text-sm",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-12 px-6 text-base",
};

/**
 * Conversion CTA — ButtonSweep left→right fill; soft green by default.
 * Pass `sweep={false}` for topbar (border + color only).
 * Renders nothing when no valid WhatsApp number is available (safe absence).
 * In DEMO_PORTFOLIO mode, clicks show a notice instead of opening wa.me.
 */
export function WhatsAppButton({
  listing,
  genericMessage,
  source = "site",
  whatsappDigits,
  children = siteContent.cta.whatsapp,
  size = "md",
  className,
  variant = "whatsapp",
  hideIcon = false,
  sweep = true,
  onClick,
  ...anchorProps
}: WhatsAppButtonProps) {
  const realHref = buildWhatsAppUrl({
    listing: listing
      ? { ...listing, whatsappDigits: whatsappDigits ?? listing.whatsappDigits }
      : undefined,
    genericMessage,
    source,
    whatsappDigits,
  });

  if (!realHref) {
    return null;
  }

  const demo = DEMO_PORTFOLIO && isDemoBlockedHref(realHref);
  const href = demo ? "#contato-demo" : realHref;

  const handleClick = (
    event: Parameters<NonNullable<WhatsAppButtonProps["onClick"]>>[0],
  ) => {
    if (demo) {
      interceptDemoOutboundClick(event, realHref);
    }
    trackGenerateLead({
      source,
      itemId: listing?.id,
      itemName: listing?.title,
      itemCategory: listing?.listingType,
    });
    onClick?.(event);
  };

  if (!sweep) {
    return (
      <a
        href={href}
        {...(demo
          ? { role: "button" as const }
          : { target: "_blank", rel: "noopener noreferrer" })}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-md border font-medium no-underline transition-[color,background-color,border-color] duration-[280ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green motion-reduce:transition-none",
          plainSizeClass[size],
          variant === "outline"
            ? "border-current bg-transparent"
            : "border-brand-green bg-brand-green-soft text-brand-green hover:border-brand-green-hover hover:bg-brand-green-hover hover:text-paper",
          className,
        )}
        onClick={handleClick}
        {...anchorProps}
      >
        {hideIcon ? null : <WhatsAppIcon />}
        {children}
      </a>
    );
  }

  return (
    <ButtonSweep
      href={href}
      {...(demo
        ? {}
        : { external: true as const, target: "_blank", rel: "noopener noreferrer" })}
      variant={variant}
      size={size}
      className={className}
      onClick={handleClick}
      {...anchorProps}
    >
      {hideIcon ? null : <WhatsAppIcon />}
      {children}
    </ButtonSweep>
  );
}
