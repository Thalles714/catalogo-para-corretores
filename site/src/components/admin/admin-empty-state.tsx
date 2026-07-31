import Link from "next/link";
import { cn } from "@/lib/cn";

export function AdminEmptyState({
  title,
  description,
  actionHref,
  actionLabel,
}: {
  title: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div
      role="status"
      className="rounded-md border border-dashed border-line bg-paper px-6 py-12 text-center"
    >
      <p className="font-display text-lg font-semibold text-ink">{title}</p>
      {description ? (
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          {description}
        </p>
      ) : null}
      {actionHref && actionLabel ? (
        <Link
          href={actionHref}
          className="mt-6 inline-flex min-h-11 items-center rounded-md bg-brand-green px-4 text-sm font-medium text-white no-underline hover:bg-brand-green-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}

export function AdminPagination({
  page,
  totalPages,
  total,
  basePath,
  searchParams,
}: {
  page: number;
  totalPages: number;
  total: number;
  basePath: string;
  searchParams: Record<string, string | undefined>;
}) {
  if (totalPages <= 1) {
    return (
      <p className="mt-4 text-sm text-ink-muted">
        {total} {total === 1 ? "registro" : "registros"}
      </p>
    );
  }

  const buildHref = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) {
      if (v && k !== "page") q.set(k, v);
    }
    if (p > 1) q.set("page", String(p));
    const qs = q.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  return (
    <nav
      className="mt-6 flex flex-wrap items-center justify-between gap-3"
      aria-label="Paginação"
    >
      <p className="text-sm text-ink-muted">
        Página {page} de {totalPages} · {total} registros
      </p>
      <div className="flex gap-2">
        <Link
          href={buildHref(Math.max(1, page - 1))}
          aria-disabled={page <= 1}
          className={cn(
            "inline-flex min-h-11 items-center rounded-md border border-line bg-paper px-3 text-sm no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
            page <= 1 && "pointer-events-none opacity-40",
          )}
        >
          Anterior
        </Link>
        <Link
          href={buildHref(Math.min(totalPages, page + 1))}
          aria-disabled={page >= totalPages}
          className={cn(
            "inline-flex min-h-11 items-center rounded-md border border-line bg-paper px-3 text-sm no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
            page >= totalPages && "pointer-events-none opacity-40",
          )}
        >
          Próxima
        </Link>
      </div>
    </nav>
  );
}
