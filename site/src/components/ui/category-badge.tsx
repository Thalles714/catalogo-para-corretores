import { cn } from "@/lib/cn";

export type CategoryBadgeProps = {
  /** Optional category detail; type label is always Máquina / Imóvel rural. */
  label?: string;
  listingType?: "machine" | "rural_property";
  className?: string;
  /** outline = catalog default; soft = legacy filled */
  appearance?: "outline" | "soft";
};

const typeLabel = {
  machine: "Máquina",
  rural_property: "Imóvel rural",
} as const;

export function CategoryBadge({
  listingType = "machine",
  label,
  className,
  appearance = "outline",
}: CategoryBadgeProps) {
  const text = label?.trim() ? label : typeLabel[listingType];

  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-wide leading-none",
        appearance === "outline" &&
          listingType === "machine" &&
          "border border-machine/40 text-machine",
        appearance === "outline" &&
          listingType === "rural_property" &&
          "border border-rural/45 text-rural",
        appearance === "soft" &&
          listingType === "machine" &&
          "bg-machine-soft text-machine",
        appearance === "soft" &&
          listingType === "rural_property" &&
          "bg-rural-soft text-rural",
        className,
      )}
    >
      {text}
    </span>
  );
}
