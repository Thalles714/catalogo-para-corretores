"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { SEARCH_QUERY_MIN_CHARS } from "@/lib/listings/constants";
import { cn } from "@/lib/cn";

export type SearchHit = {
  id: string;
  title: string;
  href: string;
  priceLabel: string;
  location: string;
  listingType: string;
  category: string | null;
  brandModel: string | null;
  coverUrl: string | null;
  coverAlt: string;
};

type SearchResponse = {
  q: string;
  rural: SearchHit[];
  machines: SearchHit[];
};

function useDebouncedValue(value: string, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

function subscribeReducedMotion(onStoreChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onStoreChange);
  return () => mq.removeEventListener("change", onStoreChange);
}

function getReducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
}

/**
 * Search as expanded topbar — full-width band at the top, not a centered modal.
 * Soft glass keeps the page (hero) visible behind (Vostok-like).
 */
export function SearchOverlay({
  onClose,
}: {
  onClose: (reason: "escape" | "dismiss" | "navigate") => void;
}) {
  const titleId = useId();
  const statusId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState("");
  const debounced = useDebouncedValue(query, 250);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const qReady = debounced.trim().length >= SEARCH_QUERY_MIN_CHARS;

  useEffect(() => {
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose("escape");
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!qReady) return;
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      try {
        const url = `/api/search?q=${encodeURIComponent(debounced.trim())}`;
        const res = await fetch(url);
        const data = (await res.json()) as SearchResponse;
        if (!cancelled) setResult(data);
      } catch {
        if (!cancelled) {
          setResult({ q: debounced, rural: [], machines: [] });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [debounced, qReady]);

  const displayResult = qReady ? result : null;
  const hitCount =
    (displayResult?.rural.length ?? 0) + (displayResult?.machines.length ?? 0);
  const showEmpty =
    !loading &&
    qReady &&
    displayResult &&
    displayResult.rural.length === 0 &&
    displayResult.machines.length === 0;
  const expanded = qReady;

  let statusText = "";
  if (loading) statusText = "Buscando…";
  else if (showEmpty) statusText = `Nenhum anúncio para “${debounced.trim()}”.`;
  else if (displayResult && !loading) {
    statusText =
      hitCount === 1
        ? "1 resultado encontrado."
        : `${hitCount} resultados encontrados.`;
  }

  return (
    <div className="fixed inset-0 z-50" role="presentation">
      {/* Soft cloud — hero stays recognizable */}
      <button
        type="button"
        aria-label="Fechar busca"
        className={cn(
          "absolute inset-0 border-0 bg-ink/6 backdrop-blur-[5px] supports-[backdrop-filter]:bg-ink/4",
          !reducedMotion &&
            "motion-safe:animate-[search-fade_var(--motion-base)_var(--ease-standard)]",
        )}
        onClick={() => onClose("dismiss")}
      />

      {/* Expanded header band — anchored top, full width */}
      <div
        ref={panelRef}
        id="site-search-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={statusId}
        className={cn(
          "relative z-[1] flex w-full flex-col bg-paper/50 shadow-[0_6px_18px_rgb(20_24_22/0.06)] backdrop-blur-[5px] supports-[backdrop-filter]:bg-paper/35",
          "max-h-[min(85dvh,36rem)]",
          !reducedMotion &&
            "motion-safe:animate-[search-header_var(--motion-enter)_var(--ease-emphasized)]",
        )}
      >
        <div className="ds-container shrink-0 pt-3 sm:pt-3.5">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="site-search-bar flex min-w-0 flex-1 items-baseline border-b border-ink/20 pb-2.5 focus-within:border-brand-green sm:pb-3">
              <p id={titleId} className="sr-only">
                Buscar
              </p>

              <form
                className="relative min-w-0 flex-1"
                onSubmit={(e: FormEvent) => e.preventDefault()}
                role="search"
              >
                <span
                  className={cn(
                    "site-search-ghost block font-normal",
                    query ? "invisible" : "text-ink/40",
                  )}
                  aria-hidden
                >
                  Buscar
                </span>
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar"
                  aria-label="Buscar"
                  className="site-search-input absolute inset-0 w-full border-0 bg-transparent font-normal text-ink/70 caret-ink placeholder:text-transparent focus:outline-none"
                  autoComplete="off"
                  enterKeyHint="search"
                  aria-controls={expanded ? statusId : undefined}
                />
              </form>
            </div>

            <button
              ref={closeRef}
              type="button"
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-ink/80 hover:bg-ink/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
              aria-label="Fechar busca"
              onClick={() => onClose("dismiss")}
            >
              <span aria-hidden className="text-xl leading-none">
                ×
              </span>
            </button>
          </div>

          <p id={statusId} className="sr-only" aria-live="polite">
            {statusText}
          </p>
        </div>

        {expanded ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-paper/45 px-4 py-4 supports-[backdrop-filter]:bg-paper/30 sm:px-6 sm:py-5">
            <div className="ds-container !px-0">
              {loading && !displayResult ? (
                <p className="text-sm text-ink/55">Buscando…</p>
              ) : null}

              {showEmpty ? (
                <p className="text-base text-ink/65">
                  Nenhum anúncio para “{debounced.trim()}”.
                </p>
              ) : null}

              {displayResult && hitCount > 0 ? (
                <div className="grid gap-8 sm:grid-cols-2 sm:gap-10">
                  {loading ? (
                    <p className="col-span-full mb-1 text-sm text-ink/55">
                      Atualizando…
                    </p>
                  ) : null}
                  <SearchGroup
                    title="Imóveis rurais"
                    items={displayResult.rural}
                    emptyHint="Nenhum imóvel nesta busca"
                    onNavigate={() => onClose("navigate")}
                  />
                  <SearchGroup
                    title="Máquinas e equipamentos"
                    items={displayResult.machines}
                    emptyHint="Nenhuma máquina nesta busca"
                    onNavigate={() => onClose("navigate")}
                  />
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function SearchGroup({
  title,
  items,
  emptyHint,
  onNavigate,
}: {
  title: string;
  items: SearchHit[];
  emptyHint: string;
  onNavigate: () => void;
}) {
  return (
    <section>
      <h3 className="font-display text-base font-semibold tracking-tight text-ink sm:text-lg">
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-ink/65">{emptyHint}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className="flex min-h-11 gap-3 rounded-md border border-ink/10 bg-paper/80 p-3 no-underline transition-[border-color,background-color] hover:border-ink/20 hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
                onClick={onNavigate}
              >
                <span
                  className={cn(
                    "relative size-14 shrink-0 overflow-hidden rounded-sm",
                    item.listingType === "machine"
                      ? "bg-machine-soft"
                      : "bg-rural-soft",
                  )}
                >
                  {item.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.coverUrl}
                      alt=""
                      className="size-full object-cover"
                    />
                  ) : (
                    <span className="flex size-full items-center justify-center text-[0.65rem] font-medium text-ink/55">
                      Sem foto
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  {item.category ? (
                    <span className="text-xs font-medium uppercase tracking-wide text-ink/55">
                      {item.category}
                    </span>
                  ) : null}
                  <span className="block truncate font-semibold text-ink">
                    {item.title}
                  </span>
                  <span className="mt-0.5 block text-sm text-ink/65">
                    {[item.location, item.brandModel]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {item.priceLabel ? (
                    <span className="mt-0.5 block text-sm font-semibold text-ink">
                      {item.priceLabel}
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}

export { SearchIcon };
