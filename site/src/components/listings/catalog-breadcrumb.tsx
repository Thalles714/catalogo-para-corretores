import Link from "next/link";
import type { ReactElement } from "react";

export type CatalogBreadcrumbItem = {
  label: string;
  href?: string;
  /** Explicit current page — preferred over inferring from list position. */
  current?: boolean;
};

/**
 * Server-stable breadcrumb. Receives fully resolved items from the page —
 * no browser globals or routing hooks. Separators are their own list items (aria-hidden)
 * so the current label is never prefixed with "/" in the a11y name.
 */
export function CatalogBreadcrumb({
  items,
}: {
  items: CatalogBreadcrumbItem[];
}) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-ink-muted">
        {items.flatMap((item, index) => {
          const isCurrent =
            item.current === true ||
            (item.current !== false && index === items.length - 1);
          const showLink = Boolean(item.href) && !isCurrent;

          const nodes: ReactElement[] = [];

          if (index > 0) {
            nodes.push(
              <li key={`sep-${index}`} aria-hidden="true" className="px-0.5">
                /
              </li>,
            );
          }

          nodes.push(
            <li key={`item-${index}`} className="inline-flex min-h-11 items-center">
              {showLink ? (
                <Link
                  href={item.href!}
                  className="inline-flex min-h-11 items-center underline-offset-2 hover:text-ink hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  className={isCurrent ? "font-medium text-ink" : undefined}
                  aria-current={isCurrent ? "page" : undefined}
                >
                  {item.label}
                </span>
              )}
            </li>,
          );

          return nodes;
        })}
      </ol>
    </nav>
  );
}
