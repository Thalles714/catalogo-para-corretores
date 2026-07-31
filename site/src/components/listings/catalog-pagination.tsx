import Link from "next/link";
import { cn } from "@/lib/cn";

function pageWindow(page: number, pageCount: number): number[] {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, i) => i + 1);
  }
  const pages = new Set<number>([1, pageCount, page, page - 1, page + 1]);
  return [...pages].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b);
}

export function CatalogPagination({
  page,
  pageCount,
  hrefForPage,
}: {
  page: number;
  pageCount: number;
  hrefForPage: (page: number) => string;
}) {
  if (pageCount <= 1) return null;

  const prevDisabled = page <= 1;
  const nextDisabled = page >= pageCount;
  const pages = pageWindow(page, pageCount);

  return (
    <nav
      className="mt-10 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
      aria-label="Paginação"
    >
      <p className="text-sm text-ink-muted">
        Página <span className="font-semibold text-ink">{page}</span> de{" "}
        <span className="font-semibold text-ink">{pageCount}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {prevDisabled ? (
          <span
            className="inline-flex min-h-11 items-center rounded-md border border-line px-4 text-sm text-ink-muted opacity-50"
            aria-disabled="true"
          >
            Anterior
          </span>
        ) : (
          <Link
            href={hrefForPage(page - 1)}
            className="inline-flex min-h-11 items-center rounded-md border border-line bg-paper-elevated px-4 text-sm font-semibold text-ink no-underline hover:bg-brand-green-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
            rel="prev"
          >
            Anterior
          </Link>
        )}

        {pages.map((p, i) => {
          const prev = pages[i - 1];
          const showEllipsis = prev !== undefined && p - prev > 1;
          return (
            <span key={p} className="contents">
              {showEllipsis ? (
                <span className="px-1 text-ink-muted" aria-hidden>
                  …
                </span>
              ) : null}
              {p === page ? (
                <span
                  aria-current="page"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md bg-brand-green px-3 text-sm font-semibold text-white"
                >
                  {p}
                </span>
              ) : (
                <Link
                  href={hrefForPage(p)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-line bg-paper-elevated px-3 text-sm font-semibold text-ink no-underline hover:bg-brand-green-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
                >
                  {p}
                </Link>
              )}
            </span>
          );
        })}

        {nextDisabled ? (
          <span
            className="inline-flex min-h-11 items-center rounded-md border border-line px-4 text-sm text-ink-muted opacity-50"
            aria-disabled="true"
          >
            Próxima
          </span>
        ) : (
          <Link
            href={hrefForPage(page + 1)}
            className={cn(
              "inline-flex min-h-11 items-center rounded-md border border-line bg-paper-elevated px-4 text-sm font-semibold text-ink no-underline hover:bg-brand-green-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
            )}
            rel="next"
          >
            Próxima
          </Link>
        )}
      </div>
    </nav>
  );
}
