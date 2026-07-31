/**
 * Catalog Grade/Lista view mode contracts.
 * Run: npm run test:catalog-view
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");

function read(...parts) {
  return fs.readFileSync(path.join(src, ...parts), "utf8");
}

const modeLib = read("lib/listings/catalog-view-mode.ts");
const toggle = read("components/listings/catalog-view-toggle.tsx");
const results = read("components/listings/catalog-results.tsx");
const listRow = read("components/listings/listing-list-row.tsx");
const machineFilters = read("components/listings/machine-filters.tsx");
const ruralFilters = read("components/listings/rural-filters.tsx");
const machinePage = read("app/maquinas/(list)/page.tsx");
const ruralPage = read("app/fazendas-sitios/(list)/page.tsx");
const related = read("components/listings/listing-related.tsx");
const relatedLinks = read("lib/listings/related-links.ts");
const gallery = read("components/listings/listing-gallery.tsx");
const detailView = read("components/listings/listing-detail-view.tsx");

assert.ok(modeLib.includes('CATALOG_VIEW_STORAGE_KEY = "piaui.catalogView"'));
assert.ok(modeLib.includes('"grid"'));
assert.ok(modeLib.includes('"list"'));
assert.ok(toggle.includes('role="radiogroup"'));
assert.ok(toggle.includes("aria-checked"));
assert.ok(toggle.includes("min-h-11"));
assert.ok(toggle.includes("useSyncExternalStore"));
assert.ok(modeLib.includes("localStorage"));
console.log("PASS view toggle a11y + localStorage key");

assert.ok(results.includes('mode === "list"'));
assert.ok(results.includes("ListingListRow"));
assert.ok(results.includes("ListingCard"));
assert.ok(results.includes("lg:grid-cols-3"));
assert.ok(listRow.includes("listing.detailHref"));
assert.ok(listRow.includes("aspect-[4/3]"));
assert.ok(!listRow.includes("Ver detalhes"));
assert.ok(!listRow.includes("WhatsAppButton"));
assert.ok(!listRow.includes("ListingCardBadges"));
console.log("PASS Grade/Lista result switching (frame + info, no inline CTAs)");

assert.ok(machineFilters.includes("CatalogViewToggle"));
assert.ok(ruralFilters.includes("CatalogViewToggle"));
assert.ok(machinePage.includes("CatalogResults"));
assert.ok(ruralPage.includes("CatalogResults"));
assert.ok(!machinePage.includes("Carregar mais"));
assert.ok(!ruralPage.includes("infinite"));
console.log("PASS catalogs wire CatalogResults; no infinite scroll");

assert.ok(related.includes("moreHref"));
assert.ok(related.includes("moreLabel"));
assert.ok(related.includes("Outras oportunidades") || related.includes("Você também pode gostar"));
assert.ok(related.includes("RelatedScrollRail") || related.includes("snap-x"));
assert.ok(relatedLinks.includes("Ver mais máquinas"));
assert.ok(relatedLinks.includes("Ver mais imóveis"));
assert.ok(detailView.includes("relatedCatalogMoreHref"));
console.log("PASS related more links + mobile rail");

assert.ok(
  detailView.includes("1.7fr") ||
    detailView.includes("1.75fr") ||
    detailView.includes("minmax(0,1.7fr)") ||
    detailView.includes("minmax(0,1.75fr)"),
);
assert.ok(gallery.includes("aspect-[") && gallery.includes("w-full"));
assert.ok(!gallery.includes("min-h-[18rem]"));
assert.ok(!/autoplay\s*:/i.test(gallery));
console.log("PASS gallery prominence without min-h/aspect width clash");

assert.ok(listRow.includes("CardPrice") || listRow.includes("priceLabel"));
assert.ok(listRow.includes("underline-offset-4"));
console.log("PASS list row hierarchy + hover underline (no chrome CTAs)");

console.log("assert-catalog-view: all passed");
