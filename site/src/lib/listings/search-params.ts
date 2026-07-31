import type { RuralPropertyType } from "@/types/database";
import { CATALOG_PAGE_SIZE } from "./constants";
import type {
  MachineCatalogFilters,
  MachineSort,
  RuralCatalogFilters,
  RuralSort,
} from "./types";

const MACHINE_SORTS: readonly MachineSort[] = [
  "recent",
  "year_desc",
  "year_asc",
  "price_asc",
  "price_desc",
];

const RURAL_SORTS: readonly RuralSort[] = [
  "recent",
  "price_asc",
  "price_desc",
  "area_desc",
  "area_asc",
];

const RURAL_TYPES: readonly RuralPropertyType[] = [
  "farm",
  "homestead",
  "smallholding",
  "other",
];

function firstString(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function parsePositiveInt(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return n;
}

function parsePage(raw: string | undefined): number {
  const n = parsePositiveInt(raw);
  if (!n || n < 1) return 1;
  return n;
}

function slugifyParam(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || undefined;
}

function parseStatus(
  raw: string | undefined,
): "available" | "reserved" | undefined {
  if (raw === "available" || raw === "reserved") return raw;
  return undefined;
}

/** Normalize /maquinas search params. Invalid values are dropped. */
export function parseMachineSearchParams(
  input: Record<string, string | string[] | undefined>,
): MachineCatalogFilters {
  const ano_min = parsePositiveInt(firstString(input.ano_min));
  const ano_max = parsePositiveInt(firstString(input.ano_max));
  let min = ano_min;
  let max = ano_max;
  if (min !== undefined && max !== undefined && min > max) {
    const swap = min;
    min = max;
    max = swap;
  }

  const sortRaw = firstString(input.sort) as MachineSort | undefined;
  const sort = sortRaw && MACHINE_SORTS.includes(sortRaw) ? sortRaw : "recent";

  return {
    categoria: slugifyParam(firstString(input.categoria)),
    marca: slugifyParam(firstString(input.marca)),
    status: parseStatus(firstString(input.status)),
    ano_min: min,
    ano_max: max,
    cidade: firstString(input.cidade)?.trim() || undefined,
    sort,
    page: parsePage(firstString(input.page)),
  };
}

/** Normalize /fazendas-sitios search params. */
export function parseRuralSearchParams(
  input: Record<string, string | string[] | undefined>,
): RuralCatalogFilters {
  const area_min = parsePositiveInt(firstString(input.area_min));
  const area_max = parsePositiveInt(firstString(input.area_max));
  let amin = area_min;
  let amax = area_max;
  if (amin !== undefined && amax !== undefined && amin > amax) {
    const swap = amin;
    amin = amax;
    amax = swap;
  }

  const preco_min = parsePositiveInt(firstString(input.preco_min));
  const preco_max = parsePositiveInt(firstString(input.preco_max));
  let pmin = preco_min;
  let pmax = preco_max;
  if (pmin !== undefined && pmax !== undefined && pmin > pmax) {
    const swap = pmin;
    pmin = pmax;
    pmax = swap;
  }

  const tipoRaw = firstString(input.tipo) as RuralPropertyType | undefined;
  const tipo =
    tipoRaw && RURAL_TYPES.includes(tipoRaw) ? tipoRaw : undefined;

  const sortRaw = firstString(input.sort) as RuralSort | undefined;
  const sort = sortRaw && RURAL_SORTS.includes(sortRaw) ? sortRaw : "recent";

  return {
    tipo,
    area_min: amin,
    area_max: amax,
    cidade: firstString(input.cidade)?.trim() || undefined,
    status: parseStatus(firstString(input.status)),
    preco_min: pmin,
    preco_max: pmax,
    sort,
    page: parsePage(firstString(input.page)),
  };
}

export function clampPage(page: number, pageCount: number): number {
  if (pageCount < 1) return 1;
  return Math.min(Math.max(1, page), pageCount);
}

export function pageCountFromTotal(
  total: number,
  pageSize = CATALOG_PAGE_SIZE,
): number {
  if (total <= 0) return 0;
  return Math.ceil(total / pageSize);
}

/** Build query string preserving known filters (for pagination links). */
export function toSearchParams(
  filters: Record<string, string | number | undefined>,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === "") continue;
    if (key === "page" && value === 1) continue;
    if (key === "sort" && value === "recent") continue;
    params.set(key, String(value));
  }
  return params;
}

export function machineFiltersToParams(
  filters: MachineCatalogFilters,
): URLSearchParams {
  return toSearchParams({
    categoria: filters.categoria,
    marca: filters.marca,
    status: filters.status,
    ano_min: filters.ano_min,
    ano_max: filters.ano_max,
    cidade: filters.cidade,
    sort: filters.sort,
    page: filters.page,
  });
}

export function ruralFiltersToParams(
  filters: RuralCatalogFilters,
): URLSearchParams {
  return toSearchParams({
    tipo: filters.tipo,
    area_min: filters.area_min,
    area_max: filters.area_max,
    cidade: filters.cidade,
    status: filters.status,
    preco_min: filters.preco_min,
    preco_max: filters.preco_max,
    sort: filters.sort,
    page: filters.page,
  });
}

export function countActiveMachineFilters(
  filters: MachineCatalogFilters,
): number {
  let n = 0;
  if (filters.categoria) n += 1;
  if (filters.marca) n += 1;
  if (filters.status) n += 1;
  if (filters.ano_min !== undefined) n += 1;
  if (filters.ano_max !== undefined) n += 1;
  if (filters.cidade) n += 1;
  return n;
}

export function countActiveRuralFilters(filters: RuralCatalogFilters): number {
  let n = 0;
  if (filters.tipo) n += 1;
  if (filters.area_min !== undefined) n += 1;
  if (filters.area_max !== undefined) n += 1;
  if (filters.cidade) n += 1;
  if (filters.status) n += 1;
  if (filters.preco_min !== undefined) n += 1;
  if (filters.preco_max !== undefined) n += 1;
  return n;
}
