import type { Metadata } from "next";
import Link from "next/link";
import {
  buttonClassName,
  EmptyState,
  ErrorState,
} from "@/components/ui";
import { CatalogBreadcrumb } from "@/components/listings/catalog-breadcrumb";
import { CatalogPagination } from "@/components/listings/catalog-pagination";
import { CatalogResults } from "@/components/listings/catalog-results";
import { RuralFiltersForm } from "@/components/listings/rural-filters";
import { SiteShell } from "@/components/site/site-shell";
import { contact } from "@/data/contact";
import { siteContent } from "@/data/site-content";
import { fetchRuralCatalog } from "@/lib/listings/queries";
import {
  parseRuralSearchParams,
  ruralFiltersToParams,
} from "@/lib/listings/search-params";
import { absoluteUrl } from "@/lib/site-url";

/** Keep in sync with PUBLIC_LISTINGS_REVALIDATE_SEC */
export const revalidate = 60;

export const metadata: Metadata = {
  title: {
    absolute: siteContent.seo.rural.title,
  },
  description: siteContent.seo.rural.description,
  alternates: { canonical: absoluteUrl("/fazendas-sitios") },
  openGraph: {
    title: siteContent.seo.rural.title,
    description: siteContent.seo.rural.description,
    url: absoluteUrl("/fazendas-sitios"),
    locale: "pt_BR",
    type: "website",
  },
  robots: { index: true, follow: true },
};

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function FazendasSitiosPage({ searchParams }: PageProps) {
  const raw = await searchParams;
  const filters = parseRuralSearchParams(raw);
  const result = await fetchRuralCatalog(filters);

  const hrefForPage = (page: number) => {
    const params = ruralFiltersToParams({ ...filters, page });
    const qs = params.toString();
    return qs ? `/fazendas-sitios?${qs}` : "/fazendas-sitios";
  };

  const resultLabel =
    result.total === 1 ? "1 resultado" : `${result.total} resultados`;

  return (
    <SiteShell>
      <main>
        <header className="section-field border-b border-line/70 py-8 sm:py-12">
          <div className="ds-container">
            <CatalogBreadcrumb
              items={[
                { href: "/", label: "Início" },
                { label: siteContent.catalogs.rural.title, current: true },
              ]}
            />
            <h1 className="ds-display mt-4 max-w-3xl text-ink">
              {siteContent.catalogs.rural.title}
            </h1>
            <p className="mt-3 max-w-xl text-base text-ink-muted sm:text-lg">
              {siteContent.catalogs.rural.description}
            </p>
            <p className="mt-3 text-sm font-medium text-ink">{contact.creci}</p>
            <p
              className="mt-4 text-sm font-medium text-ink"
              aria-live="polite"
            >
              {result.error
                ? "Não foi possível carregar os resultados."
                : resultLabel}
            </p>
          </div>
        </header>

        <div className="ds-container section-catalog">
          <RuralFiltersForm filters={filters} />

          {result.error ? (
            <ErrorState
              title="Não foi possível carregar o catálogo"
              description="Tente novamente em instantes. Se o problema continuar, fale conosco pelo WhatsApp."
              action={
                <Link
                  href="/fazendas-sitios"
                  className={buttonClassName({ variant: "secondary" })}
                >
                  Tentar de novo
                </Link>
              }
            />
          ) : result.items.length === 0 ? (
            <EmptyState
              title="Nenhum imóvel encontrado"
              description="Ajuste os filtros ou veja o catálogo completo sem filtros."
              action={
                <Link
                  href="/fazendas-sitios"
                  className={buttonClassName({ variant: "secondary" })}
                >
                  Limpar filtros
                </Link>
              }
            />
          ) : (
            <>
              <CatalogResults
                items={result.items}
                showCreci
                priorityFirst={result.page === 1}
              />
              <CatalogPagination
                page={result.page}
                pageCount={result.pageCount}
                hrefForPage={hrefForPage}
              />
            </>
          )}
        </div>
      </main>
    </SiteShell>
  );
}
