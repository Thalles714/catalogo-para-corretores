import Link from "next/link";
import {
  ruralCatalogLinks,
  resolveMachineCatalogLinks,
} from "@/data/catalog-nav";
import { cn } from "@/lib/cn";

export function HomeCategoryRails({
  machineCategories = [],
}: {
  machineCategories?: { slug: string; name: string }[];
}) {
  const rural = ruralCatalogLinks.filter((l) => l.href !== "/fazendas-sitios");
  const machines = resolveMachineCatalogLinks(machineCategories).filter(
    (l) => l.href !== "/maquinas",
  );

  return (
    <div id="catalogo" className="border-b border-line/70">
      <CategoryRail
        id="home-cat-rural"
        title="Categorias de imóveis"
        description="Escolha o tipo de propriedade."
        accent="rural"
        links={rural}
        allHref="/fazendas-sitios"
        allLabel="Todos os imóveis"
      />
      <CategoryRail
        id="home-cat-machines"
        title="Categorias de máquinas"
        description="Tratores, implementos e equipamentos."
        accent="machine"
        links={machines}
        allHref="/maquinas"
        allLabel="Todas as máquinas"
        className="border-t border-line/70"
      />
    </div>
  );
}

function CategoryRail({
  id,
  title,
  description,
  accent,
  links,
  allHref,
  allLabel,
  className,
}: {
  id: string;
  title: string;
  description: string;
  accent: "rural" | "machine";
  links: { label: string; href: string }[];
  allHref: string;
  allLabel: string;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn("section-editorial", className)}
    >
      <div className="ds-container">
        <div className="mb-8 flex flex-col gap-3 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <h2
              id={id}
              className="text-3xl font-bold tracking-tight text-ink sm:text-4xl"
            >
              {title}
            </h2>
            <p className="mt-2 text-lg text-ink-muted">{description}</p>
          </div>
          <Link
            href={allHref}
            className={cn(
              "inline-flex min-h-12 items-center text-lg font-semibold underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
              accent === "rural" ? "text-rural" : "text-machine",
            )}
          >
            {allLabel}
          </Link>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className={cn(
                  "group category-card no-underline transition-[transform,box-shadow] duration-[var(--motion-fast)] ease-[var(--ease-standard)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green motion-safe:hover:-translate-y-0.5 motion-reduce:hover:translate-y-0",
                )}
              >
                <span className="text-base font-semibold leading-snug text-ink sm:text-lg">
                  {link.label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
