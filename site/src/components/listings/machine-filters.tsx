import Link from "next/link";
import { Button, FieldLabel, FilterBar, Input, Select } from "@/components/ui";
import type { FilterChip } from "@/components/ui";
import { CatalogViewToggle } from "@/components/listings/catalog-view-toggle";
import { cn } from "@/lib/cn";
import {
  countActiveMachineFilters,
  machineFiltersToParams,
} from "@/lib/listings/search-params";
import type { MachineCatalogFilters } from "@/lib/listings/types";

function chipHref(
  filters: MachineCatalogFilters,
  removeKey: keyof MachineCatalogFilters,
): string {
  const next = { ...filters, page: 1, [removeKey]: undefined };
  const params = machineFiltersToParams(next as MachineCatalogFilters);
  const qs = params.toString();
  return qs ? `/maquinas?${qs}` : "/maquinas";
}

/** Primary category tab — preserves advanced filters. */
export function machineCategoryHref(
  filters: MachineCatalogFilters,
  categoria: string | undefined,
): string {
  const next = { ...filters, page: 1, categoria };
  const params = machineFiltersToParams(next);
  const qs = params.toString();
  return qs ? `/maquinas?${qs}` : "/maquinas";
}

export function MachinePrimaryFilters({
  filters,
  categories,
}: {
  filters: MachineCatalogFilters;
  categories: { slug: string; name: string }[];
}) {
  const items = [
    { slug: undefined as string | undefined, name: "Todas" },
    ...categories.map((c) => ({ slug: c.slug as string | undefined, name: c.name })),
  ];

  return (
    <nav aria-label="Categorias" className="mb-4 overflow-x-auto py-1">
      <ul className="flex min-w-max items-center gap-3 sm:gap-3.5">
        {items.map((item) => {
          const active =
            (item.slug === undefined && !filters.categoria) ||
            item.slug === filters.categoria;
          return (
            <li key={item.name}>
              <Link
                href={machineCategoryHref(filters, item.slug)}
                className={cn(
                  "catalog-filter-pill",
                  active
                    ? "catalog-filter-pill--active-machine"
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

export function MachineFiltersForm({
  filters,
  categories,
  brands,
}: {
  filters: MachineCatalogFilters;
  categories: { slug: string; name: string }[];
  brands: { slug: string; name: string }[];
}) {
  const advancedCount =
    countActiveMachineFilters(filters) - (filters.categoria ? 1 : 0);
  const chips: FilterChip[] = [];
  if (filters.marca) {
    chips.push({
      id: "marca",
      label:
        brands.find((b) => b.slug === filters.marca)?.name ?? filters.marca,
      href: chipHref(filters, "marca"),
    });
  }
  if (filters.status) {
    chips.push({
      id: "status",
      label: filters.status === "available" ? "Disponível" : "Reservado",
      href: chipHref(filters, "status"),
    });
  }
  if (filters.ano_min !== undefined) {
    chips.push({
      id: "ano_min",
      label: `Ano ≥ ${filters.ano_min}`,
      href: chipHref(filters, "ano_min"),
    });
  }
  if (filters.ano_max !== undefined) {
    chips.push({
      id: "ano_max",
      label: `Ano ≤ ${filters.ano_max}`,
      href: chipHref(filters, "ano_max"),
    });
  }
  if (filters.cidade) {
    chips.push({
      id: "cidade",
      label: filters.cidade,
      href: chipHref(filters, "cidade"),
    });
  }

  return (
    <div className="mb-6 flex flex-col gap-4">
      <MachinePrimaryFilters filters={filters} categories={categories} />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <FilterBar
          title="Filtros avançados"
          method="get"
          action="/maquinas"
          clearHref={
            filters.categoria
              ? `/maquinas?categoria=${encodeURIComponent(filters.categoria)}`
              : "/maquinas"
          }
          defaultExpanded={advancedCount > 0}
          activeFilters={chips}
          appearance="flat"
          className="flex-1"
        >
          {filters.categoria ? (
            <input type="hidden" name="categoria" value={filters.categoria} />
          ) : null}
          <input type="hidden" name="sort" value={filters.sort} />
          <div>
            <FieldLabel htmlFor="f-brand">Marca</FieldLabel>
            <Select
              id="f-brand"
              name="marca"
              defaultValue={filters.marca ?? ""}
            >
              <option value="">Todas</option>
              {brands.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="f-status">Status</FieldLabel>
            <Select
              id="f-status"
              name="status"
              defaultValue={filters.status ?? ""}
            >
              <option value="">Disponível e reservado</option>
              <option value="available">Disponível</option>
              <option value="reserved">Reservado</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="f-city">Cidade</FieldLabel>
            <Input
              id="f-city"
              name="cidade"
              defaultValue={filters.cidade ?? ""}
              placeholder="Ex.: Teresina"
            />
          </div>
          <div>
            <FieldLabel htmlFor="f-ano-min">Ano mín.</FieldLabel>
            <Input
              id="f-ano-min"
              name="ano_min"
              type="number"
              defaultValue={filters.ano_min ?? ""}
              placeholder="2015"
            />
          </div>
          <div>
            <FieldLabel htmlFor="f-ano-max">Ano máx.</FieldLabel>
            <Input
              id="f-ano-max"
              name="ano_max"
              type="number"
              defaultValue={filters.ano_max ?? ""}
              placeholder="2024"
            />
          </div>
        </FilterBar>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <CatalogViewToggle />
          <MachineSortSelect filters={filters} />
        </div>
      </div>
    </div>
  );
}

export function MachineSortSelect({
  filters,
}: {
  filters: MachineCatalogFilters;
}) {
  const base = machineFiltersToParams({ ...filters, page: 1 });
  base.delete("sort");

  return (
    <form
      method="get"
      action="/maquinas"
      className="flex shrink-0 flex-wrap items-end gap-3 lg:justify-end"
    >
      {[...base.entries()].map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <div>
        <FieldLabel htmlFor="f-sort">Ordenar</FieldLabel>
        <Select id="f-sort" name="sort" defaultValue={filters.sort}>
          <option value="recent">Mais recentes</option>
          <option value="year_desc">Ano mais novo</option>
          <option value="year_asc">Ano mais antigo</option>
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
