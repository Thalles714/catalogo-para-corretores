"use client";

import { useCallback, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import {
  CATALOG_VIEW_EVENT,
  CATALOG_VIEW_STORAGE_KEY,
  readCatalogViewMode,
  writeCatalogViewMode,
  type CatalogViewMode,
} from "@/lib/listings/catalog-view-mode";

function subscribe(onStoreChange: () => void) {
  const onCustom = () => onStoreChange();
  const onStorage = (event: StorageEvent) => {
    if (event.key === CATALOG_VIEW_STORAGE_KEY) onStoreChange();
  };
  window.addEventListener(CATALOG_VIEW_EVENT, onCustom);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CATALOG_VIEW_EVENT, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}

function useCatalogViewMode(): [
  CatalogViewMode,
  (mode: CatalogViewMode) => void,
] {
  const mode = useSyncExternalStore(
    subscribe,
    readCatalogViewMode,
    () => "grid" as const,
  );
  const setMode = useCallback((next: CatalogViewMode) => {
    writeCatalogViewMode(next);
  }, []);
  return [mode, setMode];
}

/**
 * Grade | Lista — preference in localStorage (default Grade).
 * Place next to “Ordenar”.
 */
export function CatalogViewToggle({ className }: { className?: string }) {
  const [mode, setMode] = useCatalogViewMode();

  return (
    <div
      role="radiogroup"
      aria-label="Modo de visualização do catálogo"
      className={cn("flex items-end gap-2", className)}
    >
      <p className="sr-only">Escolha Grade ou Lista</p>
      <ViewOption
        label="Grade"
        checked={mode === "grid"}
        onSelect={() => setMode("grid")}
        title="Ver anúncios em grade"
      />
      <ViewOption
        label="Lista"
        checked={mode === "list"}
        onSelect={() => setMode("list")}
        title="Ver anúncios em lista"
      />
    </div>
  );
}

export function useCatalogViewModeValue(): CatalogViewMode {
  return useSyncExternalStore(
    subscribe,
    readCatalogViewMode,
    () => "grid" as const,
  );
}

function ViewOption({
  label,
  checked,
  onSelect,
  title,
}: {
  label: string;
  checked: boolean;
  onSelect: () => void;
  title: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      title={title}
      className={cn(
        "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
        checked
          ? "border-brand-green bg-brand-green-soft text-brand-green"
          : "border-line bg-paper-elevated text-ink-muted hover:text-ink",
      )}
      onClick={onSelect}
    >
      {label}
    </button>
  );
}
