export type CatalogViewMode = "grid" | "list";

export const CATALOG_VIEW_STORAGE_KEY = "piaui.catalogView";
export const CATALOG_VIEW_EVENT = "piaui:catalog-view";

export function isCatalogViewMode(value: unknown): value is CatalogViewMode {
  return value === "grid" || value === "list";
}

export function readCatalogViewMode(): CatalogViewMode {
  if (typeof window === "undefined") return "grid";
  try {
    const raw = window.localStorage.getItem(CATALOG_VIEW_STORAGE_KEY);
    return isCatalogViewMode(raw) ? raw : "grid";
  } catch {
    return "grid";
  }
}

export function writeCatalogViewMode(mode: CatalogViewMode) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CATALOG_VIEW_STORAGE_KEY, mode);
  } catch {
    /* private mode / quota */
  }
  window.dispatchEvent(
    new CustomEvent(CATALOG_VIEW_EVENT, { detail: { mode } }),
  );
}
