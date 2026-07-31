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
import { MachineFiltersForm } from "@/components/listings/machine-filters";
import { SiteShell } from "@/components/site/site-shell";
import { siteContent } from "@/data/site-content";
import {
  fetchFilterOptions,
  fetchMachineCatalog,
} from "@/lib/listings/queries";
import {
  machineFiltersToParams,
  parseMachineSearchParams,
} from "@/lib/listings/search-params";
import { absoluteUrl } from "@/lib/site-url";

/** Keep in sync with PUBLIC_LISTINGS_REVALIDATE_SEC */
export const revalidate = 60;

export const metadata: Metadata = {
  title: {
    absolute: siteContent.seo.machines.title,
  },
  description: siteContent.seo.machines.description,
  alternates: { canonical: absoluteUrl("/maquinas") },
  openGraph: {
    title: siteContent.seo.machines.title,
    description: siteContent.seo.machines.description,
    url: absoluteUrl("/maquinas"),
    locale: "pt_BR",
    type: "website",
  },
  robots: { index: true, follow: true },
};

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function MaquinasPage({ searchParams }: PageProps) {
  const raw = await searchParams;
  const filters = parseMachineSearchParams(raw);

  const [result, options] = await Promise.all([
    fetchMachineCatalog(filters),
    fetchFilterOptions("machine"),
  ]);

  const hrefForPage = (page: number) => {
    const params = machineFiltersToParams({ ...filters, page });
    const qs = params.toString();
    return qs ? `/maquinas?${qs}` : "/maquinas";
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
                { label: siteContent.catalogs.machines.title, current: true },
              ]}
            />
            <h1 className="ds-display mt-4 max-w-3xl text-ink">
              {siteContent.catalogs.machines.title}
            </h1>
            <p className="mt-3 max-w-xl text-base text-ink-muted sm:text-lg">
              {siteContent.catalogs.machines.description}
            </p>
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
          <MachineFiltersForm
            filters={filters}
            categories={options.categories}
            brands={options.brands}
          />

          {result.error ? (
            <ErrorState
              title="Não foi possível carregar o catálogo"
              description="Tente novamente em instantes. Se o problema continuar, fale conosco pelo WhatsApp."
              action={
                <Link
                  href="/maquinas"
                  className={buttonClassName({ variant: "secondary" })}
                >
                  Tentar de novo
                </Link>
              }
            />
          ) : result.items.length === 0 ? (
            <EmptyState
              title="Nenhuma máquina encontrada"
              description="Ajuste os filtros ou veja o catálogo completo sem filtros."
              action={
                <Link
                  href="/maquinas"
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
