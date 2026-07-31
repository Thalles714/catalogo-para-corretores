/**
 * Primary header links — Part 4 catalog chrome.
 * “Catálogo” remains a disclosure (mega menu), not a plain link.
 * Home is reachable via the centered logo.
 */
export type NavItem = {
  href: string;
  label: string;
};

/** Desktop left cluster (after Catálogo trigger). */
export const primaryNav: NavItem[] = [
  { href: "/fazendas-sitios", label: "Imóveis rurais" },
  { href: "/maquinas", label: "Máquinas" },
  { href: "/#sobre", label: "Sobre" },
  { href: "/#contato", label: "Contato" },
];

/** Mobile drawer extras beyond primary + catalog accordion. */
export const mobileNavExtras: NavItem[] = [];

export const footerCatalogLinks: NavItem[] = [
  { href: "/fazendas-sitios", label: "Fazendas e sítios" },
  { href: "/maquinas", label: "Máquinas agrícolas" },
];

export const footerPageLinks: NavItem[] = [
  { href: "/#sobre", label: "Sobre" },
  { href: "/#contato", label: "Contato" },
];
