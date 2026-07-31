"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  buildCatalogGroups,
  catalogPanelCopy,
  resolveMachineCatalogLinksMobile,
  ruralCatalogLinksMobile,
  type CatalogGroup,
} from "@/data/catalog-nav";
import { primaryNav } from "@/data/navigation";
import { siteContent } from "@/data/site-content";
import { WhatsAppButton } from "@/components/ui";
import { SearchIcon, SearchOverlay } from "@/components/site/search-overlay";
import { cn } from "@/lib/cn";
import { isNavActive } from "@/lib/nav/is-nav-active";
import {
  restoreFocusToOpener,
  shouldRestoreFocusOnClose,
  type MenuCloseReason,
} from "@/lib/a11y/menu-focus";
import { setSearchOpenStore } from "@/lib/ui/search-open-store";

/** ~3 lines of text — solidifies topbar early without waiting for hero exit. */
const SCROLL_SOLID_SENTINEL_CLASS = "h-14"; /* 56px within 48–72px */

const CATALOG_OPEN_DELAY_MS = 150;
const CATALOG_CLOSE_DELAY_MS = 200;

/** Shared topbar text control: 44px min, color-only hover (no sweep). */
const topbarLinkBase =
  "site-topbar-link relative inline-flex min-h-11 items-center px-3.5 text-sm no-underline transition-[color,opacity] duration-[var(--motion-base)] ease-[var(--ease-standard)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green motion-reduce:transition-none";

export function SiteHeader({
  machineCategories = [],
  whatsappDigits = null,
}: {
  machineCategories?: { slug: string; name: string }[];
  whatsappDigits?: string | null;
}) {
  const pathname = usePathname();
  return (
    <SiteHeaderChrome
      key={pathname}
      pathname={pathname}
      machineCategories={machineCategories}
      whatsappDigits={whatsappDigits}
    />
  );
}

function SiteHeaderChrome({
  pathname,
  machineCategories,
  whatsappDigits,
}: {
  pathname: string;
  machineCategories: { slug: string; name: string }[];
  whatsappDigits: string | null;
}) {
  const isHome = pathname === "/";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [mobileCatalogOpen, setMobileCatalogOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [pastScrollThreshold, setPastScrollThreshold] = useState(
    () => pathname !== "/",
  );

  const menuId = useId();
  const catalogId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const catalogTriggerRef = useRef<HTMLButtonElement>(null);
  const catalogPanelRef = useRef<HTMLDivElement>(null);
  const headerBarRef = useRef<HTMLDivElement>(null);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef(false);
  const restoreCatalogFocusRef = useRef(false);
  const catalogOpenTimerRef = useRef<number | null>(null);
  const catalogCloseTimerRef = useRef<number | null>(null);
  const catalogFocusOnOpenRef = useRef(false);

  const groups = buildCatalogGroups(machineCategories);

  const pastHero = !isHome || pastScrollThreshold;
  const compact = pastHero;
  /** Transparent only on home while near the top of the hero. */
  const transparent = isHome && !pastHero && !catalogOpen && !mobileOpen;
  const solid = !transparent;

  const clearCatalogTimers = useCallback(() => {
    if (catalogOpenTimerRef.current != null) {
      window.clearTimeout(catalogOpenTimerRef.current);
      catalogOpenTimerRef.current = null;
    }
    if (catalogCloseTimerRef.current != null) {
      window.clearTimeout(catalogCloseTimerRef.current);
      catalogCloseTimerRef.current = null;
    }
  }, []);

  const closeMobile = useCallback((reason: MenuCloseReason) => {
    restoreFocusRef.current = shouldRestoreFocusOnClose(reason);
    setMobileOpen(false);
  }, []);

  const closeCatalog = useCallback(
    (reason: MenuCloseReason) => {
      clearCatalogTimers();
      restoreCatalogFocusRef.current = shouldRestoreFocusOnClose(reason);
      catalogFocusOnOpenRef.current = false;
      setCatalogOpen(false);
    },
    [clearCatalogTimers],
  );

  const openCatalog = useCallback(
    (opts?: { focusPanel?: boolean }) => {
      clearCatalogTimers();
      closeMobile("navigate");
      catalogFocusOnOpenRef.current = Boolean(opts?.focusPanel);
      restoreCatalogFocusRef.current = false;
      setCatalogOpen(true);
    },
    [clearCatalogTimers, closeMobile],
  );

  const scheduleCatalogOpen = useCallback(() => {
    if (catalogCloseTimerRef.current != null) {
      window.clearTimeout(catalogCloseTimerRef.current);
      catalogCloseTimerRef.current = null;
    }
    if (catalogOpen) return;
    if (catalogOpenTimerRef.current != null) return;
    catalogOpenTimerRef.current = window.setTimeout(() => {
      catalogOpenTimerRef.current = null;
      openCatalog({ focusPanel: false });
    }, CATALOG_OPEN_DELAY_MS);
  }, [catalogOpen, openCatalog]);

  const scheduleCatalogClose = useCallback(() => {
    if (catalogOpenTimerRef.current != null) {
      window.clearTimeout(catalogOpenTimerRef.current);
      catalogOpenTimerRef.current = null;
    }
    if (!catalogOpen) return;
    if (catalogCloseTimerRef.current != null) return;
    catalogCloseTimerRef.current = window.setTimeout(() => {
      catalogCloseTimerRef.current = null;
      closeCatalog("dismiss");
    }, CATALOG_CLOSE_DELAY_MS);
  }, [catalogOpen, closeCatalog]);

  const closeSearch = useCallback(
    (reason: "escape" | "dismiss" | "navigate") => {
      setSearchOpen(false);
      setSearchOpenStore(false);
      if (reason === "escape" || reason === "dismiss") {
        window.setTimeout(() => searchTriggerRef.current?.focus(), 0);
      }
    },
    [],
  );

  const openSearch = useCallback(() => {
    closeCatalog("navigate");
    closeMobile("navigate");
    setSearchOpen(true);
    setSearchOpenStore(true);
  }, [closeCatalog, closeMobile]);

  useEffect(() => {
    setSearchOpenStore(searchOpen);
    return () => {
      if (searchOpen) setSearchOpenStore(false);
    };
  }, [searchOpen]);

  useLayoutEffect(() => {
    if (mobileOpen) return;
    if (!restoreFocusRef.current) return;
    restoreFocusRef.current = false;
    restoreFocusToOpener(toggleRef.current, true);
  }, [mobileOpen]);

  useLayoutEffect(() => {
    if (catalogOpen) return;
    if (!restoreCatalogFocusRef.current) return;
    restoreCatalogFocusRef.current = false;
    restoreFocusToOpener(catalogTriggerRef.current, true);
  }, [catalogOpen]);

  /** Early solid threshold via short top sentinel (~56px), not full hero height. */
  useEffect(() => {
    if (!isHome) return;
    const target = sentinelRef.current;
    if (!target) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        setPastScrollThreshold(!(entry?.isIntersecting ?? true));
      },
      { threshold: 0, rootMargin: "0px" },
    );
    io.observe(target);
    return () => io.disconnect();
  }, [isHome]);

  useLayoutEffect(() => {
    const bar = headerBarRef.current;
    if (!bar) return;

    const apply = () => {
      const h = Math.ceil(bar.getBoundingClientRect().height);
      if (!Number.isFinite(h) || h <= 0) return;
      const root = document.documentElement;
      root.style.setProperty("--header-height", `${h}px`);
      root.style.setProperty("--header-offset", `${h}px`);
      const prevRaw = root.style.getPropertyValue("--header-height-max").trim();
      const prevMax = Number.parseFloat(prevRaw) || 0;
      const nextMax = Math.max(h, prevMax);
      root.style.setProperty("--header-height-max", `${nextMax}px`);
    };

    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(bar);
    window.addEventListener("resize", apply);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", apply);
    };
  }, [compact, solid, catalogOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMobile("escape");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen, closeMobile]);

  useEffect(() => {
    if (!catalogOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeCatalog("escape");
      }
    };
    const onPointer = (e: MouseEvent) => {
      const t = e.target as Node;
      if (catalogPanelRef.current?.contains(t)) return;
      if (catalogTriggerRef.current?.contains(t)) return;
      closeCatalog("dismiss");
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [catalogOpen, closeCatalog]);

  useEffect(() => {
    if (!catalogOpen) return;
    if (!catalogFocusOnOpenRef.current) return;
    catalogFocusOnOpenRef.current = false;
    const first = catalogPanelRef.current?.querySelector<HTMLElement>(
      "a[href], button:not([disabled])",
    );
    first?.focus();
  }, [catalogOpen]);

  useEffect(() => () => clearCatalogTimers(), [clearCatalogTimers]);

  const isActive = (href: string) => isNavActive(pathname, href);
  const catalogActive =
    pathname.startsWith("/fazendas-sitios") || pathname.startsWith("/maquinas");

  const inkOnDark = transparent;
  const secondaryLinkTone = inkOnDark
    ? "font-normal text-white/95 hover:text-brand-orange"
    : "font-normal text-ink hover:text-brand-green";
  const secondaryLinkActive = inkOnDark
    ? "text-brand-orange"
    : "text-brand-green";
  const catalogTone = inkOnDark
    ? "font-medium uppercase tracking-[0.08em] text-white hover:text-brand-orange"
    : "font-medium uppercase tracking-[0.06em] text-ink hover:text-brand-green";
  const catalogActiveTone = inkOnDark
    ? "text-brand-orange"
    : "text-brand-green";
  const utilityTone = inkOnDark
    ? "font-normal text-white/95 hover:text-brand-orange"
    : "font-normal text-ink hover:text-brand-green";

  return (
    <>
      {/* Short sentinel: leaving viewport (~56px scroll) → solid topbar */}
      <div
        ref={sentinelRef}
        aria-hidden
        data-header-scroll-sentinel
        className={cn(
          "pointer-events-none absolute top-0 w-full",
          SCROLL_SOLID_SENTINEL_CLASS,
        )}
      />

      <header
        data-site-header
        data-header-solid={solid ? "true" : "false"}
        data-header-transparent={transparent ? "true" : "false"}
        data-search-open={searchOpen ? "true" : "false"}
        className={cn(
          "sticky top-0 z-40 transition-[padding,background-color,color,opacity] duration-[var(--motion-base)] ease-[var(--ease-standard)] motion-reduce:transition-none",
          transparent
            ? "bg-transparent text-white [text-shadow:0_1px_2px_rgb(20_24_22/0.35)]"
            : "bg-paper/95 text-ink backdrop-blur-[8px] supports-[backdrop-filter]:bg-paper/90",
          searchOpen && "pointer-events-none opacity-0",
        )}
      >
        <div
          ref={headerBarRef}
          className={cn(
            "site-header-bar relative grid grid-cols-[1fr_auto_1fr] items-center gap-3 transition-[padding] duration-[var(--motion-base)] ease-[var(--ease-standard)] motion-reduce:transition-none",
            compact ? "py-2.5 sm:py-3" : "py-4 sm:py-5",
          )}
        >
          {/* Left — flush start of wide bar */}
          <div className="flex min-w-0 items-center justify-self-start justify-start gap-1.5 sm:gap-2">
            <button
              ref={toggleRef}
              type="button"
              className={cn(
                "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md lg:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
                inkOnDark
                  ? "border border-white/30 text-white"
                  : "border border-line bg-paper-elevated text-ink",
              )}
              aria-expanded={mobileOpen}
              aria-controls={menuId}
              aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
              onClick={() => {
                if (mobileOpen) closeMobile("toggle");
                else {
                  restoreFocusRef.current = false;
                  setMobileOpen(true);
                }
              }}
            >
              <span aria-hidden className="text-lg leading-none">
                {mobileOpen ? "×" : "☰"}
              </span>
            </button>

            <button
              type="button"
              className={cn(
                "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md lg:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
                inkOnDark ? "text-white" : "text-ink",
              )}
              aria-label="Buscar"
              aria-expanded={searchOpen}
              aria-controls="site-search-dialog"
              onClick={openSearch}
            >
              <SearchIcon className="size-5" />
            </button>

            <nav
              className="hidden items-center gap-0.5 lg:flex"
              aria-label="Principal"
              data-nav-left
            >
              <button
                ref={catalogTriggerRef}
                type="button"
                className={cn(
                  topbarLinkBase,
                  "site-topbar-catalog gap-1.5",
                  catalogTone,
                  (catalogOpen || catalogActive) && catalogActiveTone,
                  (catalogOpen || catalogActive) && "site-topbar-catalog--active",
                )}
                aria-expanded={catalogOpen}
                aria-controls={catalogId}
                aria-haspopup="true"
                onClick={() => {
                  if (catalogOpen) closeCatalog("toggle");
                  else openCatalog({ focusPanel: false });
                }}
                onMouseEnter={() => {
                  if (window.matchMedia("(hover: hover)").matches) {
                    scheduleCatalogOpen();
                  }
                }}
                onMouseLeave={(e) => {
                  if (!window.matchMedia("(hover: hover)").matches) return;
                  const related = e.relatedTarget as Node | null;
                  if (catalogPanelRef.current?.contains(related)) return;
                  scheduleCatalogClose();
                }}
                onFocus={(e) => {
                  /* Keyboard focus-visible only — avoid click+focus toggle race */
                  if (e.currentTarget.matches(":focus-visible")) {
                    openCatalog({ focusPanel: false });
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (catalogOpen) closeCatalog("toggle");
                    else openCatalog({ focusPanel: true });
                  }
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    openCatalog({ focusPanel: true });
                  }
                }}
              >
                Catálogo
                <span aria-hidden className="text-xs opacity-70">
                  {catalogOpen ? "▴" : "▾"}
                </span>
              </button>
              {primaryNav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    topbarLinkBase,
                    secondaryLinkTone,
                    isActive(item.href) && secondaryLinkActive,
                  )}
                  aria-current={isActive(item.href) ? "page" : undefined}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Center logo — geometric center of 3-col grid */}
          <Link
            href="/"
            data-header-logo
            className={cn(
              "justify-self-center self-center font-display text-sm font-bold tracking-tight no-underline [text-shadow:none] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green sm:text-base",
              inkOnDark ? "text-white" : "text-ink",
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo-mark-tight.png"
              alt={siteContent.brandPublicName}
              className={cn(
                "mx-auto block w-auto max-w-[10rem] object-contain transition-[height,filter] duration-[var(--motion-base)] ease-[var(--ease-standard)] sm:max-w-[12rem]",
                compact ? "h-9 sm:h-10" : "h-11 sm:h-12",
                inkOnDark && "brightness-0 invert",
              )}
              width={860}
              height={452}
              decoding="async"
            />
          </Link>

          {/* Right — flush end */}
          <div className="flex items-center justify-self-end justify-end gap-2 sm:gap-3">
            <button
              ref={searchTriggerRef}
              type="button"
              data-search-trigger
              className={cn(
                topbarLinkBase,
                "hidden gap-2 lg:inline-flex",
                utilityTone,
              )}
              aria-label="Buscar"
              aria-expanded={searchOpen}
              aria-controls="site-search-dialog"
              onClick={openSearch}
            >
              <SearchIcon className="size-4" />
              Buscar
            </button>

            <WhatsAppButton
              size="sm"
              source="header"
              sweep={!inkOnDark}
              whatsappDigits={whatsappDigits}
              genericMessage={siteContent.whatsapp.home}
              variant={inkOnDark ? "outline" : "orange"}
              className={cn(
                "hidden sm:inline-flex [text-shadow:none]",
                inkOnDark &&
                  "border-white/55 bg-transparent text-white hover:border-white hover:bg-white/15 hover:text-white",
              )}
            >
              {siteContent.cta.whatsappShort}
            </WhatsAppButton>

            <WhatsAppButton
              size="sm"
              hideIcon
              source="header-mobile"
              sweep={!inkOnDark}
              whatsappDigits={whatsappDigits}
              genericMessage={siteContent.whatsapp.home}
              variant={inkOnDark ? "outline" : "orange"}
              className={cn(
                "px-3 sm:hidden [text-shadow:none]",
                inkOnDark &&
                  "border-white/55 bg-transparent text-white hover:border-white hover:bg-white/15 hover:text-white",
              )}
            >
              {siteContent.cta.whatsappShort}
            </WhatsAppButton>
          </div>
        </div>

        {catalogOpen ? (
          <div
            ref={catalogPanelRef}
            id={catalogId}
            data-catalog-mega
            className="catalog-mega hidden border-t border-line bg-paper text-ink [text-shadow:none] lg:block"
            onMouseEnter={() => {
              if (catalogCloseTimerRef.current != null) {
                window.clearTimeout(catalogCloseTimerRef.current);
                catalogCloseTimerRef.current = null;
              }
            }}
            onMouseLeave={(e) => {
              if (!window.matchMedia("(hover: hover)").matches) return;
              const related = e.relatedTarget as Node | null;
              if (catalogTriggerRef.current?.contains(related)) return;
              scheduleCatalogClose();
            }}
          >
            <div className="site-header-bar py-8 lg:py-10">
              <div className="mb-6 flex flex-col gap-2 lg:mb-8 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-xl">
                  <p className="font-display text-xl font-semibold tracking-tight text-ink">
                    {catalogPanelCopy.title}
                  </p>
                  <p className="mt-1 text-sm text-ink-muted">
                    {catalogPanelCopy.support}
                  </p>
                </div>
                {/* Reserved editorial slots — no empty dashed boxes until assets exist */}
                <div
                  className="sr-only"
                  aria-hidden
                  data-mega-editorial-slots
                />
              </div>
              <div className="grid gap-8 lg:grid-cols-2 lg:gap-16">
                {groups.map((group) => (
                  <CatalogGroupColumn
                    key={group.id}
                    group={group}
                    onNavigate={() => closeCatalog("navigate")}
                  />
                ))}
              </div>
              <div className="mt-8 flex flex-wrap gap-4 border-t border-line pt-6">
                {groups.map((group) => (
                  <Link
                    key={`cta-${group.id}`}
                    href={group.footerCta.href}
                    className={cn(
                      "inline-flex min-h-11 items-center gap-2 text-sm font-semibold no-underline underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
                      group.accent === "rural" ? "text-rural" : "text-machine",
                    )}
                    onClick={() => closeCatalog("navigate")}
                  >
                    {group.footerCta.label}
                    <span aria-hidden>→</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {mobileOpen ? (
          <div
            id={menuId}
            className="border-t border-line bg-paper text-ink [text-shadow:none] lg:hidden"
          >
            <div
              className="fixed inset-0 top-[var(--header-offset,4rem)] z-[-1] bg-ink/30"
              aria-hidden
              onClick={() => closeMobile("toggle")}
            />
            <nav
              className="site-header-bar relative flex max-h-[min(80dvh,36rem)] flex-col gap-1 overflow-y-auto py-3"
              aria-label="Menu mobile"
            >
              <button
                type="button"
                className="inline-flex min-h-11 items-center justify-between rounded-md px-3 text-base font-medium uppercase tracking-[0.06em] text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
                aria-expanded={mobileCatalogOpen}
                onClick={() => setMobileCatalogOpen((v) => !v)}
              >
                Catálogo
                <span aria-hidden className="text-sm opacity-60">
                  {mobileCatalogOpen ? "▴" : "▾"}
                </span>
              </button>
              {mobileCatalogOpen ? (
                <div className="mb-2 space-y-4 px-3 pb-2">
                  <MobileCatalogGroup
                    title="Imóveis rurais"
                    accent="rural"
                    links={ruralCatalogLinksMobile}
                    onNavigate={() => closeMobile("navigate")}
                  />
                  <MobileCatalogGroup
                    title="Máquinas e equipamentos"
                    accent="machine"
                    links={resolveMachineCatalogLinksMobile(machineCategories)}
                    onNavigate={() => closeMobile("navigate")}
                  />
                </div>
              ) : null}
              {primaryNav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex min-h-11 items-center rounded-md px-3 text-base font-normal text-ink no-underline transition-colors duration-[280ms] hover:text-brand-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
                    isActive(item.href) && "font-medium text-brand-green",
                  )}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  onClick={() => closeMobile("navigate")}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        ) : null}
      </header>

      {searchOpen ? <SearchOverlay onClose={closeSearch} /> : null}
    </>
  );
}

function CatalogGroupColumn({
  group,
  onNavigate,
}: {
  group: CatalogGroup;
  onNavigate: () => void;
}) {
  return (
    <div>
      <p
        className={cn(
          "ds-label",
          group.accent === "rural" ? "text-rural" : "text-machine",
        )}
      >
        {group.accent === "rural" ? "Patrimônio" : "Campo"}
      </p>
      <h3 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">
        {group.title}
      </h3>
      <p className="mt-2 max-w-md text-sm text-ink-muted">{group.description}</p>
      <ul className="mt-5 space-y-1">
        {group.links.map((link) => (
          <li key={link.href + link.label}>
            <Link
              href={link.href}
              className="inline-flex min-h-11 w-full items-center rounded-md px-2 text-base font-medium text-ink no-underline hover:bg-brand-green-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
              onClick={onNavigate}
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MobileCatalogGroup({
  title,
  accent,
  links,
  onNavigate,
}: {
  title: string;
  accent: "rural" | "machine";
  links: { label: string; href: string }[];
  onNavigate: () => void;
}) {
  return (
    <div>
      <p
        className={cn(
          "mb-1 text-sm font-semibold",
          accent === "rural" ? "text-rural" : "text-machine",
        )}
      >
        {title}
      </p>
      <ul className="space-y-0.5">
        {links.map((link) => (
          <li key={link.href + link.label}>
            <Link
              href={link.href}
              className="inline-flex min-h-11 w-full items-center rounded-md px-2 text-base text-ink no-underline hover:bg-brand-green-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
              onClick={onNavigate}
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
