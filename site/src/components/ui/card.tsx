import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ListingCardVariant = "machine" | "rural-property";

export type CardProps = HTMLAttributes<HTMLElement> & {
  variant?: ListingCardVariant;
  as?: "article" | "div" | "li";
  children: ReactNode;
};

/**
 * Catalog product unit: boxed card with solid fill + outer shadow.
 */
export function Card({
  variant = "machine",
  as: Tag = "article",
  className,
  children,
  ...props
}: CardProps) {
  return (
    <Tag
      className={cn(
        "group flex h-full flex-col transition-transform duration-[var(--motion-fast)] ease-[var(--ease-standard)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
        className,
      )}
      data-listing-type={variant}
      {...props}
    >
      {children}
    </Tag>
  );
}

export type CardMediaProps = HTMLAttributes<HTMLDivElement> & {
  src?: string;
  alt?: string;
  soldOverlay?: boolean;
  /** Unified 4/3 frame for grade stability (brief). */
  aspect?: "machine" | "rural" | "card";
};

export function CardMedia({
  className,
  children,
  src,
  alt = "",
  soldOverlay = false,
  aspect = "card",
  ...props
}: CardMediaProps) {
  return (
    <div
      className={cn(
        "relative w-full shrink-0 overflow-hidden rounded-md",
        (aspect === "card" || aspect === "machine" || aspect === "rural") &&
          "aspect-[4/3]",
        className,
      )}
      {...props}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- local demo / catalog assets
        <img
          src={src}
          alt={alt}
          className="h-full w-full object-cover transition-transform duration-[var(--motion-base)] ease-[var(--ease-standard)] group-hover:scale-[var(--motion-hover-scale)] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      ) : null}
      {children}
      {soldOverlay ? (
        <div className="absolute inset-0 z-[1] flex items-center justify-center bg-ink/45">
          <span className="rounded-sm bg-paper-elevated px-3 py-1.5 text-sm font-semibold text-ink">
            Vendido
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function CardBody({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-1 flex-col gap-1.5", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        "text-pretty text-base font-semibold text-ink sm:text-lg",
        className,
      )}
      {...props}
    >
      {children}
    </h3>
  );
}

export function CardMeta({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn(
        "flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-ink-muted",
        className,
      )}
      {...props}
    >
      {children}
    </p>
  );
}

export function CardPrice({
  className,
  children = "Consulte o valor",
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn(
        "font-display-safe text-lg font-bold text-ink sm:text-xl",
        className,
      )}
      {...props}
    >
      {children}
    </p>
  );
}

export function CardActions({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "mt-auto flex flex-wrap items-stretch gap-2 pt-1 sm:items-center",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/** Skeleton matching boxed listing card proportions. */
export function CardSkeleton({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Carregando anúncio"
      className={cn("listing-product-card flex h-full flex-col", className)}
      {...props}
    >
      <div className="aspect-[4/3] w-full animate-pulse bg-line/70 motion-reduce:animate-none" />
      <div className="listing-product-card__body">
        <div className="h-5 w-[85%] animate-pulse rounded-sm bg-line/70 motion-reduce:animate-none" />
        <div className="h-5 w-36 animate-pulse rounded-sm bg-line/70 motion-reduce:animate-none" />
        <div className="h-4 w-[55%] animate-pulse rounded-sm bg-line/60 motion-reduce:animate-none" />
        <div className="h-4 w-[40%] animate-pulse rounded-sm bg-line/60 motion-reduce:animate-none" />
      </div>
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
