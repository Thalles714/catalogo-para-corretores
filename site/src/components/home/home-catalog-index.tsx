import Link from "next/link";
import { Reveal } from "@/components/motion/reveal";
import { buildCatalogGroups } from "@/data/catalog-nav";
import { siteContent } from "@/data/site-content";
import { cn } from "@/lib/cn";

/**
 * Home catalog index — Part 2.4 funnel entry (“O que você procura?”).
 */
export function HomeCatalogIndex({
  machineCategories = [],
}: {
  machineCategories?: { slug: string; name: string }[];
}) {
  const c = siteContent.home.catalogIndex;
  const groups = buildCatalogGroups(machineCategories);

  return (
    <Reveal
      as="section"
      id="catalogo"
      className="border-y border-line bg-paper section-editorial"
      aria-labelledby="catalog-index-title"
    >
      <div className="ds-container">
        <div className="mb-10 max-w-2xl">
          <p className="ds-label text-brand-orange">{c.eyebrow}</p>
          <h2
            id="catalog-index-title"
            className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl"
          >
            {c.title}
          </h2>
          <p className="mt-3 text-base text-ink-muted sm:text-lg">
            {c.description}
          </p>
        </div>

        <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
          {groups.map((group) => {
            const picks = group.links.filter((l) => l.href.includes("?"));
            const allLabel =
              group.id === "rural"
                ? "Ver todos os imóveis"
                : "Ver todas as máquinas";

            return (
              <div
                key={group.id}
                className={cn(
                  "flex flex-col border-t-4 pt-6",
                  group.accent === "rural" ? "border-rural" : "border-machine",
                )}
              >
                <h3 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                  {group.title}
                </h3>
                <p className="mt-2 max-w-md text-ink-muted">
                  {group.description}
                </p>
                <ul className="mt-6 space-y-1">
                  {picks.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="inline-flex min-h-11 items-center text-base font-medium text-ink no-underline underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link
                      href={group.footerCta.href}
                      className={cn(
                        "inline-flex min-h-11 items-center gap-2 text-base font-semibold no-underline underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
                        group.accent === "rural" ? "text-rural" : "text-machine",
                      )}
                    >
                      {allLabel}
                      <span aria-hidden>→</span>
                    </Link>
                  </li>
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </Reveal>
  );
}
