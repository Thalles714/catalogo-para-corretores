/**
 * Part 2.4 + Part 4 — catalog funnel / mega menu / home merchandising.
 * Run: npm run test:catalog-nav
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");

function read(...parts) {
  return fs.readFileSync(path.join(...parts), "utf8");
}

const {
  buildCatalogGroups,
  ruralCatalogLinks,
  resolveMachineCatalogLinks,
  catalogPanelCopy,
} = await import(pathToFileURL(path.join(src, "data/catalog-nav.ts")).href);

const { primaryNav } = await import(
  pathToFileURL(path.join(src, "data/navigation.ts")).href,
);

assert.equal(catalogPanelCopy.title, "Catálogo");
assert.ok(primaryNav.every((i) => i.label !== "Início"));
assert.ok(primaryNav.some((i) => i.href === "/fazendas-sitios"));
assert.ok(primaryNav.some((i) => i.href === "/maquinas"));
assert.ok(primaryNav.some((i) => i.href === "/#sobre"));
assert.ok(primaryNav.some((i) => i.href === "/#contato"));
console.log("PASS primaryNav Part 4 catalog chrome");

const groups = buildCatalogGroups([
  { slug: "demo-tratores", name: "Tratores (demo)" },
  { slug: "demo-implementos", name: "Implementos (demo)" },
]);
assert.equal(groups.length, 2);
assert.equal(groups[0].id, "rural");
assert.equal(groups[1].id, "machines");
assert.ok(groups[0].links.some((l) => l.href.includes("tipo=farm")));
assert.ok(
  groups[1].links.some((l) => l.href.includes("categoria=demo-tratores")),
);
console.log("PASS catalog groups + real filter hrefs");

assert.ok(ruralCatalogLinks.every((l) => l.href.startsWith("/fazendas-sitios")));
assert.ok(
  resolveMachineCatalogLinks([]).every((l) => l.href.startsWith("/maquinas")),
);
console.log("PASS catalog links are real routes");

const header = read(src, "components/site/site-header.tsx");
assert.ok(header.includes("Catálogo"));
assert.ok(header.includes("aria-expanded"));
assert.ok(header.includes("data-header-logo") || header.includes("justify-self-center"));
assert.ok(header.includes("SearchOverlay"));
assert.ok(header.includes("Escape") || header.includes("escape"));
assert.ok(header.includes("catalog-mega") || header.includes("catalogId"));
assert.ok(header.includes("data-mega-editorial-slots"));
assert.ok(header.includes("mousedown") || header.includes("dismiss"));
console.log("PASS header Catálogo + search + centered logo");

const page = read(src, "app/page.tsx");
assert.ok(page.includes("HeroListingCarousel"));
assert.ok(page.includes("HomeCategoryRails"));
assert.ok(page.includes("HomeInstitutionalLite"));
assert.ok(page.includes("HomeRecentListings"));
assert.ok(!page.includes("HomeCatalogIndex"));
assert.ok(!page.includes("FeaturedOpportunities"));
assert.ok(!page.includes("HomeFeaturedSegment"));
assert.ok(!page.includes("fetchFeaturedListings"));
console.log("PASS Home Part 4 merchandising wiring (no dedicated featured sections)");

const categories = read(src, "components/home/home-category-rails.tsx");
assert.ok(categories.includes('id="catalogo"'));
const lite = read(src, "components/home/home-institutional-lite.tsx");
assert.ok(lite.includes('id="sobre"'));
assert.ok(!lite.includes('id="como-funciona"'));
assert.ok(!lite.includes("howItWorks"));
const footer = read(src, "components/site/site-footer.tsx");
assert.ok(footer.includes('id="contato"'));
console.log("PASS stable section ids (sobre + contato; como-funciona removed)");

const globals = read(src, "app/globals.css");
assert.ok(globals.includes("--header-scroll-margin"));
assert.ok(globals.includes("#catalogo"));
assert.ok(globals.includes("#sobre"));
assert.ok(!globals.includes("#como-funciona"));
assert.ok(globals.includes("#contato"));
assert.ok(header.includes("--header-height"));
assert.ok(header.includes("ResizeObserver"));
console.log("PASS hash sections use shared --header-scroll-margin");

// Next.js 16: opt into disabling CSS smooth scroll during SPA route transitions.
// RouteScrollToTop covers sticky-header soft-nav cases where App Router skips scroll.
const layout = read(src, "app/layout.tsx");
assert.ok(layout.includes('data-scroll-behavior="smooth"'));
assert.ok(layout.includes("RouteScrollToTop"));
assert.ok(globals.includes("scroll-behavior: smooth"));
const routeScroll = read(src, "components/site/route-scroll-to-top.tsx");
assert.ok(routeScroll.includes("popstate"));
assert.ok(routeScroll.includes('behavior: "instant"'));
assert.ok(routeScroll.includes("hash"));
assert.ok(routeScroll.includes("scrollIntoView"));
console.log("PASS route scroll-to-top (data-scroll-behavior + RouteScrollToTop)");

console.log("assert-catalog-nav: all passed");
