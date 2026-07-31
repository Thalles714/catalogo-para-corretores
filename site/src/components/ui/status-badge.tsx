import { cn } from "@/lib/cn";

export type CommercialStatus = "available" | "reserved" | "sold";

export type ListingBadgeKind =
  | CommercialStatus
  | "featured"
  | "draft"
  | "archived";

const labels: Record<ListingBadgeKind, string> = {
  available: "Disponível",
  reserved: "Reservado",
  sold: "Vendido",
  featured: "Destaque",
  draft: "Rascunho",
  archived: "Arquivado",
};

const styles: Record<ListingBadgeKind, string> = {
  available: "bg-success-soft text-success",
  reserved: "bg-warning-soft text-warning",
  sold: "bg-danger-soft text-danger",
  featured: "bg-brand-orange-soft text-ink",
  draft: "bg-paper text-ink-muted border border-line",
  archived: "bg-line/60 text-ink-muted",
};

export function StatusBadge({
  status,
  className,
}: {
  status: ListingBadgeKind;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center rounded-sm px-2.5 py-1 text-xs font-semibold leading-none",
        styles[status],
        className,
      )}
    >
      {labels[status]}
    </span>
  );
}
