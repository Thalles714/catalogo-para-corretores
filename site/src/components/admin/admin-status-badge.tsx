import { StatusBadge, type ListingBadgeKind } from "@/components/ui/status-badge";
import type {
  AdminCommercialStatus,
  AdminPublicationStatus,
} from "@/lib/admin/types";

export function AdminStatusBadge({
  publication,
  commercial,
}: {
  publication: AdminPublicationStatus;
  commercial: AdminCommercialStatus;
}) {
  const pubKind: ListingBadgeKind =
    publication === "published"
      ? commercial
      : publication === "draft"
        ? "draft"
        : "archived";

  return (
    <span className="inline-flex flex-wrap gap-1.5">
      <StatusBadge status={pubKind} />
      {publication === "published" && commercial !== "available" ? null : null}
      {publication === "published" ? (
        <StatusBadge status={commercial} />
      ) : null}
    </span>
  );
}

/** Simpler: show publication + commercial separately without duplicate. */
export function AdminPublicationBadge({
  status,
}: {
  status: AdminPublicationStatus;
}) {
  if (status === "published") {
    return (
      <span className="inline-flex min-h-7 items-center rounded-sm bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
        Publicado
      </span>
    );
  }
  return <StatusBadge status={status === "draft" ? "draft" : "archived"} />;
}

export function AdminCommercialBadge({
  status,
}: {
  status: AdminCommercialStatus;
}) {
  return <StatusBadge status={status} />;
}
