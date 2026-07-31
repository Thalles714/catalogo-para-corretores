"use client";

import Link from "next/link";
import type { FormEvent, ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";

export type FilterChip = {
  id: string;
  label: string;
  href?: string;
};

export type FilterBarProps = {
  /** Label for the expand toggle (default: Filtros avançados). */
  title?: string;
  children: ReactNode;
  className?: string;
  method?: "get" | "post";
  action?: string;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  onReset?: () => void;
  clearHref?: string;
  activeFilters?: FilterChip[];
  onRemoveFilter?: (id: string) => void;
  defaultExpanded?: boolean;
  /** Flat catalog style (no card shadow). */
  appearance?: "flat" | "card";
};

/**
 * Advanced filters shell — one toggle, no redundant title.
 * Simple filters stay outside; this only opens the advanced panel.
 */
export function FilterBar({
  title = "Filtros avançados",
  children,
  className,
  method = "get",
  action,
  onSubmit,
  onReset,
  clearHref,
  activeFilters = [],
  onRemoveFilter,
  defaultExpanded = false,
  appearance = "flat",
}: FilterBarProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const activeCount = activeFilters.length;

  useEffect(() => {
    if (!expanded) return;
    const prev = document.body.style.overflow;
    const isMobile =
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 639px)").matches;
    if (isMobile) document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setExpanded(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [expanded]);

  const toggleLabel = expanded ? "Ocultar filtros avançados" : title;

  return (
    <form
      method={method}
      action={action}
      className={cn(
        appearance === "flat" &&
          "border-b border-line bg-transparent px-0 py-4 sm:py-5",
        appearance === "card" &&
          "rounded-md border border-line bg-paper-elevated p-4",
        className,
      )}
      onSubmit={onSubmit}
      onReset={onReset}
    >
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Button
          ref={toggleRef}
          type="button"
          variant="secondary"
          size="lg"
          className="px-6 py-3"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((v) => !v)}
        >
          {toggleLabel}
          {activeCount > 0 ? (
            <span className="ml-1.5 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-brand-green px-1.5 text-xs font-semibold text-white tabular-nums">
              {activeCount}
            </span>
          ) : null}
        </Button>
      </div>

      {activeCount > 0 ? (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {activeFilters.map((chip) =>
            chip.href ? (
              <Link
                key={chip.id}
                href={chip.href}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-paper-elevated px-3 text-sm text-ink no-underline transition-colors duration-[var(--motion-fast)] hover:bg-brand-green-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
              >
                <span>{chip.label}</span>
                <span aria-hidden className="text-ink-muted">
                  ×
                </span>
                <span className="sr-only">Remover filtro {chip.label}</span>
              </Link>
            ) : (
              <button
                key={chip.id}
                type="button"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-paper-elevated px-3 text-sm text-ink hover:bg-brand-green-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
                onClick={() => onRemoveFilter?.(chip.id)}
              >
                <span>{chip.label}</span>
                <span aria-hidden className="text-ink-muted">
                  ×
                </span>
                <span className="sr-only">Remover filtro {chip.label}</span>
              </button>
            ),
          )}
          {clearHref ? (
            <Link
              href={clearHref}
              className="inline-flex min-h-9 items-center px-2 text-sm font-semibold text-ink no-underline hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
            >
              Limpar tudo
            </Link>
          ) : (
            <Button
              type="reset"
              variant="ghost"
              className="min-h-9 h-9 px-2 text-sm"
              onClick={onReset}
            >
              Limpar tudo
            </Button>
          )}
        </div>
      ) : null}

      {expanded && (
        <div
          className="fixed inset-0 z-40 bg-ink/35 sm:hidden"
          aria-hidden
          onClick={() => {
            setExpanded(false);
            toggleRef.current?.focus();
          }}
        />
      )}

      <div
        id={panelId}
        className={cn(
          "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
          !expanded && "hidden",
          expanded &&
            "fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-lg border border-line bg-paper p-4 shadow-md sm:static sm:z-auto sm:max-h-none sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none",
        )}
      >
        {children}
        <div className="col-span-full mt-2 flex flex-col gap-2 sm:flex-row sm:justify-end">
          {clearHref ? (
            <Link
              href={clearHref}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-md px-4 text-sm font-semibold text-ink no-underline hover:bg-brand-green-soft sm:w-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
            >
              Limpar
            </Link>
          ) : (
            <Button type="reset" variant="ghost" className="w-full sm:w-auto">
              Limpar
            </Button>
          )}
          <Button type="submit" variant="primary" className="w-full sm:w-auto">
            Aplicar filtros
          </Button>
        </div>
      </div>
    </form>
  );
}
