import Link from "next/link";
import {
  Button,
  CurrencyReaisField,
  FieldLabel,
  FilterBar,
  Input,
  Select,
} from "@/components/ui";
import type { FilterChip } from "@/components/ui";
import { CatalogViewToggle } from "@/components/listings/catalog-view-toggle";
import { cn } from "@/lib/cn";
import { formatBrlFromReais } from "@/lib/format/brl-mask";
import {
  countActiveRuralFilters,
  ruralFiltersToParams,
} from "@/lib/listings/search-params";
import type { RuralCatalogFilters } from "@/lib/listings/types";
import type { RuralPropertyType } from "@/types/database";

const TYPE_LABELS: Record<string, string> = {
  farm: "Fazenda",
  homestead: "Sítio",
  smallholding: "Chácara",
  other: "Outro",
};

const TYPE_TABS: { slug: RuralPropertyType | undefined; name: string }[] = [
  { slug: undefined, name: "Todos" },
  { slug: "farm", name: "Fazenda" },
  { slug: "homestead", name: "Sítio" },
  { slug: "smallholding", name: "Chácara" },
  { slug: "other", name: "Outro" },
];

function chipHref(
  filters: RuralCatalogFilters,
  removeKey: keyof RuralCatalogFilters,
): string {
  const next = { ...filters, page: 1, [removeKey]: undefined };
  const params = ruralFiltersToParams(next as RuralCatalogFilters);
  const qs = params.toString();
  return qs ? `/fazendas-sitios?${qs}` : "/fazendas-sitios";
}

export function ruralTypeHref(
  filters: RuralCatalogFilters,
  tipo: RuralPropertyType | undefined,
): string {
  const next = { ...filters, page: 1, tipo };
  const params = ruralFiltersToParams(next);
  const qs = params.toString();
  return qs ? `/fazendas-sitios?${qs}` : "/fazendas-sitios";
}

export function RuralPrimaryFilters({
  filters,
}: {
  filters: RuralCatalogFilters;
}) {
  return (
    <nav aria-label="Tipo de imóvel" className="mb-4 overflow-x-auto py-1">
      <ul className="flex min-w-max items-center gap-3 sm:gap-3.5">
        {TYPE_TABS.map((item) => {
          const active =
            (item.slug === undefined && !filters.tipo) ||
            item.slug === filters.tipo;
          return (
            <li key={item.name}>
              <Link
                href={ruralTypeHref(filters, item.slug)}
                className={cn(
                  "catalog-filter-pill",
                  active
                    ? "catalog-filter-pill--active-rural"
                    : "catalog-filter-pill--idle",
                )}
                aria-current={active ? "page" : undefined}
              >
                {item.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function RuralFiltersForm({
  filters,
}: {
  filters: RuralCatalogFilters;
}) {
  const advancedCount =
    countActiveRuralFilters(filters) - (filters.tipo ? 1 : 0);
  const chips: FilterChip[] = [];
  if (filters.status) {
    chips.push({
      id: "status",
      label: filters.status === "available" ? "Disponível" : "Reservado",
      href: chipHref(filters, "status"),
    });
  }
  if (filters.area_min !== undefined) {
    chips.push({
      id: "area_min",
      label: `Área ≥ ${filters.area_min} ha`,
      href: chipHref(filters, "area_min"),
    });
  }
  if (filters.area_max !== undefined) {
    chips.push({
      id: "area_max",
      label: `Área ≤ ${filters.area_max} ha`,
      href: chipHref(filters, "area_max"),
    });
  }
  if (filters.cidade) {
    chips.push({
      id: "cidade",
      label: filters.cidade,
      href: chipHref(filters, "cidade"),
    });
  }
  if (filters.preco_min !== undefined) {
    chips.push({
      id: "preco_min",
      label: `Preço ≥ ${formatBrlFromReais(filters.preco_min)}`,
      href: chipHref(filters, "preco_min"),
    });
  }
  if (filters.preco_max !== undefined) {
    chips.push({
      id: "preco_max",
      label: `Preço ≤ ${formatBrlFromReais(filters.preco_max)}`,
      href: chipHref(filters, "preco_max"),
    });
  }

  return (
    <div className="mb-6 flex flex-col gap-4">
      <RuralPrimaryFilters filters={filters} />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <FilterBar
          title="Filtros avançados"
          method="get"
          action="/fazendas-sitios"
          clearHref={
            filters.tipo
              ? `/fazendas-sitios?tipo=${encodeURIComponent(filters.tipo)}`
              : "/fazendas-sitios"
          }
          defaultExpanded={advancedCount > 0}
          activeFilters={chips}
          appearance="flat"
          className="flex-1"
        >
          {filters.tipo ? (
            <input type="hidden" name="tipo" value={filters.tipo} />
          ) : null}
          <input type="hidden" name="sort" value={filters.sort} />
          <div>
            <FieldLabel htmlFor="r-status">Status</FieldLabel>
            <Select
              id="r-status"
              name="status"
              defaultValue={filters.status ?? ""}
            >
              <option value="">Disponível e reservado</option>
              <option value="available">Disponível</option>
              <option value="reserved">Reservado</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="r-city">Cidade</FieldLabel>
            <Input
              id="r-city"
              name="cidade"
              defaultValue={filters.cidade ?? ""}
              placeholder="Ex.: Oeiras"
            />
          </div>
          <div>
            <FieldLabel htmlFor="r-area-min">Área mín. (ha)</FieldLabel>
            <Input
              id="r-area-min"
              name="area_min"
              type="number"
              defaultValue={filters.area_min ?? ""}
              placeholder="50"
            />
          </div>
          <div>
            <FieldLabel htmlFor="r-area-max">Área máx. (ha)</FieldLabel>
            <Input
              id="r-area-max"
              name="area_max"
              type="number"
              defaultValue={filters.area_max ?? ""}
              placeholder="500"
            />
          </div>
          <div>
            <FieldLabel htmlFor="r-preco-min">Preço mín.</FieldLabel>
            <CurrencyReaisField
              id="r-preco-min"
              name="preco_min"
              defaultReais={filters.preco_min ?? null}
              placeholder="R$ 0,00"
            />
          </div>
          <div>
            <FieldLabel htmlFor="r-preco-max">Preço máx.</FieldLabel>
            <CurrencyReaisField
              id="r-preco-max"
              name="preco_max"
              defaultReais={filters.preco_max ?? null}
              placeholder="R$ 0,00"
            />
          </div>
        </FilterBar>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <CatalogViewToggle />
          <RuralSortSelect filters={filters} />
        </div>
      </div>
    </div>
  );
}

export function RuralSortSelect({ filters }: { filters: RuralCatalogFilters }) {
  const base = ruralFiltersToParams({ ...filters, page: 1 });
  base.delete("sort");

  return (
    <form
      method="get"
      action="/fazendas-sitios"
      className="flex shrink-0 flex-wrap items-end gap-3 lg:justify-end"
    >
      {[...base.entries()].map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <div>
        <FieldLabel htmlFor="r-sort">Ordenar</FieldLabel>
        <Select id="r-sort" name="sort" defaultValue={filters.sort}>
          <option value="recent">Mais recentes</option>
          <option value="area_desc">Maior área</option>
          <option value="area_asc">Menor área</option>
          <option value="price_asc">Menor preço</option>
          <option value="price_desc">Maior preço</option>
        </Select>
      </div>
      <Button type="submit" variant="secondary">
        Aplicar
      </Button>
    </form>
  );
}

export { TYPE_LABELS };
