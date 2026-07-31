/**
 * Catalog navigation — Part 2.4 commercial funnel.
 * Rural uses `tipo` (supported enum). Machines use `categoria` (DB slugs).
 * Prefer resolving machine links from live categories when available.
 */

export type CatalogLink = {
  label: string;
  href: string;
};

export type CatalogGroup = {
  id: "rural" | "machines";
  title: string;
  description: string;
  accent: "rural" | "machine";
  links: CatalogLink[];
  /** Footer action in mega menu */
  footerCta: CatalogLink;
};

/** Rural property types — mirrors parseRuralSearchParams / TYPE_TABS. */
export const ruralCatalogLinks: CatalogLink[] = [
  { label: "Todos os imóveis rurais", href: "/fazendas-sitios" },
  { label: "Fazendas", href: "/fazendas-sitios?tipo=farm" },
  { label: "Sítios", href: "/fazendas-sitios?tipo=homestead" },
  { label: "Chácaras", href: "/fazendas-sitios?tipo=smallholding" },
  { label: "Áreas rurais", href: "/fazendas-sitios?tipo=other" },
];

/** Mobile-oriented rural list (no “Todos” duplicate of Ver todos). */
export const ruralCatalogLinksMobile: CatalogLink[] = [
  { label: "Fazendas", href: "/fazendas-sitios?tipo=farm" },
  { label: "Sítios", href: "/fazendas-sitios?tipo=homestead" },
  { label: "Chácaras", href: "/fazendas-sitios?tipo=smallholding" },
  { label: "Áreas rurais", href: "/fazendas-sitios?tipo=other" },
  { label: "Ver todos", href: "/fazendas-sitios" },
];

const MACHINE_PREFERRED: { label: string; match: RegExp; fallbackSlug: string }[] =
  [
    { label: "Tratores", match: /trator/i, fallbackSlug: "tratores" },
    { label: "Implementos", match: /implemento/i, fallbackSlug: "implementos" },
    {
      label: "Equipamentos agrícolas",
      match: /equipamento/i,
      fallbackSlug: "equipamentos-agricolas",
    },
  ];

export function resolveMachineCatalogLinks(
  categories: { slug: string; name: string }[] = [],
): CatalogLink[] {
  const categoryLinks = MACHINE_PREFERRED.map((pref) => {
    const found = categories.find(
      (c) => pref.match.test(c.slug) || pref.match.test(c.name),
    );
    const slug = found?.slug ?? pref.fallbackSlug;
    return {
      label: pref.label,
      href: `/maquinas?categoria=${encodeURIComponent(slug)}`,
    };
  });

  return [
    { label: "Todas as máquinas", href: "/maquinas" },
    ...categoryLinks,
  ];
}

export function resolveMachineCatalogLinksMobile(
  categories: { slug: string; name: string }[] = [],
): CatalogLink[] {
  const all = resolveMachineCatalogLinks(categories);
  const categoriesOnly = all.filter((l) => l.href !== "/maquinas");
  return [...categoriesOnly, { label: "Ver todos", href: "/maquinas" }];
}

export function buildCatalogGroups(
  machineCategories: { slug: string; name: string }[] = [],
): CatalogGroup[] {
  return [
    {
      id: "rural",
      title: "Imóveis rurais",
      description:
        "Fazendas, sítios, chácaras e áreas rurais anunciadas no Piauí.",
      accent: "rural",
      links: ruralCatalogLinks,
      footerCta: {
        label: "Ver catálogo de imóveis",
        href: "/fazendas-sitios",
      },
    },
    {
      id: "machines",
      title: "Máquinas e equipamentos",
      description:
        "Tratores, implementos e equipamentos para atividades no campo.",
      accent: "machine",
      links: resolveMachineCatalogLinks(machineCategories),
      footerCta: {
        label: "Ver catálogo de máquinas",
        href: "/maquinas",
      },
    },
  ];
}

export const catalogPanelCopy = {
  title: "Catálogo",
  support: "Escolha o tipo de oportunidade que você procura.",
} as const;
