"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { FeaturedListingsBlock } from "@/components/home/featured-listings-block";
import { siteContent } from "@/data/site-content";
import { cn } from "@/lib/cn";
import type { CatalogListing } from "@/lib/listings/types";

type TabId = "rural" | "machines";

/**
 * Unified featured opportunities — data from Server Component; client only toggles.
 */
export function FeaturedOpportunities({
  rural,
  machines,
}: {
  rural: CatalogListing[];
  machines: CatalogListing[];
}) {
  const [tab, setTab] = useState<TabId>("rural");
  const baseId = useId();
  const c = siteContent.home.featuredUnified;
  const panelId = `${baseId}-panel`;
  const catalogHref = tab === "rural" ? "/fazendas-sitios" : "/maquinas";
  const viewAllLabel =
    tab === "rural" ? c.viewAllRural : c.viewAllMachines;
  const showViewAll =
    (tab === "rural" ? rural.length : machines.length) > 0;

  return (
    <div>
      <div className="mb-8 max-w-2xl">
        <h2
          id="feat-opportunities"
          className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
        >
          {c.title}
        </h2>
        <p className="mt-3 text-base text-ink-muted sm:text-lg">{c.description}</p>
      </div>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div
          role="tablist"
          aria-label="Tipo de oportunidade em destaque"
          className="flex gap-0 border-b border-line"
        >
          <TabButton
            id={`${baseId}-rural`}
            controls={panelId}
            selected={tab === "rural"}
            onSelect={() => setTab("rural")}
          >
            Imóveis rurais
          </TabButton>
          <TabButton
            id={`${baseId}-machines`}
            controls={panelId}
            selected={tab === "machines"}
            onSelect={() => setTab("machines")}
          >
            Máquinas agrícolas
          </TabButton>
        </div>
        {showViewAll ? (
          <Link
            href={catalogHref}
            className="min-h-11 inline-flex items-center text-base font-semibold text-brand-green underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
          >
            {viewAllLabel}
          </Link>
        ) : null}
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={
          tab === "rural" ? `${baseId}-rural` : `${baseId}-machines`
        }
      >
        {tab === "rural" ? (
          <FeaturedListingsBlock
            listings={rural}
            catalogHref="/fazendas-sitios"
            titleId="feat-rural-panel"
            title={c.ruralTitle}
            description={c.ruralDescription}
            emptyTitle={siteContent.home.featuredRural.emptyTitle}
            emptyDescription={siteContent.home.featuredRural.emptyDescription}
            emptyCta={siteContent.home.featuredRural.emptyCta}
            viewAllLabel={c.viewAllRural}
            showCreci
            hideHeader
          />
        ) : (
          <FeaturedListingsBlock
            listings={machines}
            catalogHref="/maquinas"
            titleId="feat-machines-panel"
            title={c.machinesTitle}
            description={c.machinesDescription}
            emptyTitle={siteContent.home.featuredMachines.emptyTitle}
            emptyDescription={siteContent.home.featuredMachines.emptyDescription}
            emptyCta={siteContent.home.featuredMachines.emptyCta}
            viewAllLabel={c.viewAllMachines}
            hideHeader
          />
        )}
      </div>
    </div>
  );
}

function TabButton({
  id,
  controls,
  selected,
  onSelect,
  children,
}: {
  id: string;
  controls: string;
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <button
      id={id}
      type="button"
      role="tab"
      aria-selected={selected}
      aria-controls={controls}
      tabIndex={selected ? 0 : -1}
      className={cn(
        "relative inline-flex min-h-12 items-center px-4 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
        selected
          ? "font-semibold text-ink"
          : "font-medium text-ink-muted hover:text-ink",
      )}
      onClick={onSelect}
    >
      {children}
      <span
        aria-hidden
        className={cn(
          "absolute inset-x-0 bottom-0 h-0.5 transition-none",
          selected ? "bg-brand-green" : "bg-transparent",
        )}
      />
    </button>
  );
}
