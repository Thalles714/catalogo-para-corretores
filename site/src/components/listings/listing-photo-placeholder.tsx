import { cn } from "@/lib/cn";

/**
 * Local graphic fallback when a listing has no cover photo.
 * Not a logo, not a load-error state — clearly labeled “Sem foto”.
 */
export function ListingPhotoPlaceholder({
  variant,
  className,
}: {
  variant: "machine" | "rural";
  className?: string;
}) {
  const isMachine = variant === "machine";

  return (
    <div
      className={cn(
        "relative flex h-full min-h-[12rem] flex-col items-center justify-center gap-1.5 px-6 text-center",
        isMachine ? "graphic-machine" : "graphic-rural",
        className,
      )}
      role="img"
      aria-label={
        isMachine ? "Sem foto — máquina agrícola" : "Sem foto — imóvel rural"
      }
    >
      <span
        className={cn(
          "absolute inset-x-0 top-0 h-1",
          isMachine ? "bg-machine/35" : "bg-rural/40",
        )}
        aria-hidden
      />
      <span className="font-display-safe text-base font-semibold text-ink">
        Sem foto
      </span>
      <span className="text-sm text-ink-muted">
        {isMachine ? "Máquina agrícola" : "Imóvel rural"}
      </span>
    </div>
  );
}
