import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type MediaSlotId = "home-hero" | "home-about" | "home-trust";

export type MediaSlotProps = {
  id: MediaSlotId;
  /** Future: static poster URL — not used in 2.1B */
  posterSrc?: string | null;
  /** Future: editorial video URL — not used in 2.1B */
  videoSrc?: string | null;
  className?: string;
  /** Graphic fallback when no media (always used in 2.1B). */
  fallback?: ReactNode;
  /** Accessible label for the decorative region. */
  label?: string;
};

/**
 * Institutional media slot contract.
 * Without media, renders a finished graphic composition — never an empty box.
 * Future image/video can plug in without rebuilding the section.
 * @see docs/PART-2-1-VISUAL-AUDIT.md §9
 */
export function MediaSlot({
  id,
  posterSrc,
  videoSrc,
  className,
  fallback,
  label = "Composição gráfica institucional",
}: MediaSlotProps) {
  const hasMedia = Boolean(posterSrc || videoSrc);

  return (
    <div
      data-media-slot={id}
      data-media-state={hasMedia ? "ready" : "graphic"}
      className={cn("relative overflow-hidden", className)}
      role="img"
      aria-label={label}
    >
      {hasMedia && posterSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={posterSrc}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}
      {!hasMedia ? fallback : null}
    </div>
  );
}

/** Finished graphic for hero / about — no “add photo” copy. */
export function FieldGraphic({
  variant = "field",
  className,
}: {
  variant?: "field" | "machine" | "rural";
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "absolute inset-0",
        variant === "field" && "graphic-field",
        variant === "machine" && "graphic-machine",
        variant === "rural" && "graphic-rural",
        className,
      )}
    >
      <div className="absolute inset-x-8 top-1/3 h-px bg-white/15" />
      <div className="absolute inset-y-10 left-1/4 w-px bg-white/10" />
      <div className="absolute bottom-10 right-10 size-16 rounded-full border border-white/20" />
      <div className="absolute bottom-14 right-14 size-8 rounded-full bg-brand-orange/40" />
    </div>
  );
}
