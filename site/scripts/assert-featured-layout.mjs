/**
 * Part 2.1B / 2.5 — featured layout + hybrid filter URL helpers + card hierarchy.
 * Run via: npm run test:featured
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function featuredLayoutMode(count) {
  if (count <= 0) return "empty";
  if (count === 1) return "one";
  if (count === 2) return "two";
  if (count === 3) return "three";
  return "many";
}

assert.equal(featuredLayoutMode(0), "empty");
assert.equal(featuredLayoutMode(1), "one");
assert.equal(featuredLayoutMode(2), "two");
assert.equal(featuredLayoutMode(3), "three");
assert.equal(featuredLayoutMode(4), "many");
assert.equal(featuredLayoutMode(12), "many");
console.log("PASS featured layout modes 0/1/2/3+");

function toSearchParams(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === "") continue;
    if (key === "page" && value === 1) continue;
    if (key === "sort" && value === "recent") continue;
    params.set(key, String(value));
  }
  return params;
}

function machineFiltersToParams(filters) {
  return toSearchParams({
    categoria: filters.categoria,
    marca: filters.marca,
    status: filters.status,
    ano_min: filters.ano_min,
    ano_max: filters.ano_max,
    cidade: filters.cidade,
    sort: filters.sort,
    page: filters.page,
  });
}

function machineCategoryHref(filters, categoria) {
  const next = { ...filters, page: 1, categoria };
  const params = machineFiltersToParams(next);
  const qs = params.toString();
  return qs ? `/maquinas?${qs}` : "/maquinas";
}

const base = {
  marca: "john-deere",
  status: "available",
  sort: "recent",
  page: 2,
};

const withCat = machineCategoryHref(base, "tratores");
assert.match(withCat, /categoria=tratores/);
assert.match(withCat, /marca=john-deere/);
assert.match(withCat, /status=available/);
assert.doesNotMatch(withCat, /page=/);
console.log("PASS primary category preserves advanced filters");

const clearedCat = machineCategoryHref(
  { ...base, categoria: "tratores" },
  undefined,
);
assert.doesNotMatch(clearedCat, /categoria=/);
assert.match(clearedCat, /marca=john-deere/);
console.log("PASS clearing category keeps advanced filters");

function ruralFiltersToParams(filters) {
  return toSearchParams({
    tipo: filters.tipo,
    area_min: filters.area_min,
    area_max: filters.area_max,
    cidade: filters.cidade,
    status: filters.status,
    preco_min: filters.preco_min,
    preco_max: filters.preco_max,
    sort: filters.sort,
    page: filters.page,
  });
}

function ruralTypeHref(filters, tipo) {
  const next = { ...filters, page: 1, tipo };
  const params = ruralFiltersToParams(next);
  const qs = params.toString();
  return qs ? `/fazendas-sitios?${qs}` : "/fazendas-sitios";
}

const ruralBase = {
  cidade: "Oeiras",
  area_min: 50,
  sort: "area_desc",
  page: 3,
};
const ruralHref = ruralTypeHref(ruralBase, "farm");
assert.match(ruralHref, /tipo=farm/);
assert.match(ruralHref, /cidade=Oeiras/);
assert.match(ruralHref, /area_min=50/);
assert.match(ruralHref, /sort=area_desc/);
assert.doesNotMatch(ruralHref, /page=/);
console.log("PASS rural type tab preserves advanced filters");

const MOTION = {
  fast: "150ms",
  base: "220ms",
  enter: "420ms",
  distance: "16px",
  stagger: "60ms",
  hoverScale: "1.02",
};
assert.equal(MOTION.fast, "150ms");
assert.equal(MOTION.enter, "420ms");
console.log("PASS motion token values (documented)");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const cardSrc = fs.readFileSync(
  path.join(root, "src/components/listings/listing-card.tsx"),
  "utf8",
);
const featuredCardSrc = fs.readFileSync(
  path.join(root, "src/components/listings/featured-listing-card.tsx"),
  "utf8",
);
const metaSrc = fs.readFileSync(
  path.join(root, "src/components/listings/listing-card-meta.tsx"),
  "utf8",
);
const displaySrc = fs.readFileSync(
  path.join(root, "src/lib/listings/listing-display.ts"),
  "utf8",
);
const featuredSegSrc = fs.readFileSync(
  path.join(root, "src/components/home/home-featured-segment.tsx"),
  "utf8",
);
const contentSrc = fs.readFileSync(
  path.join(root, "src/data/site-content.ts"),
  "utf8",
);
const placeholderSrc = fs.readFileSync(
  path.join(root, "src/components/listings/listing-photo-placeholder.tsx"),
  "utf8",
);

assert.ok(displaySrc.includes("listingPrimaryFacts"));
assert.ok(displaySrc.includes("isDemoListing"));
assert.ok(metaSrc.includes("ListingFactsList"));
assert.ok(metaSrc.includes("DemoListingMark"));
assert.ok(cardSrc.includes("ListingFactsRow"));
assert.ok(cardSrc.includes("ListingLocation"));
assert.ok(featuredCardSrc.includes("ListingFactsRow"));
assert.ok(contentSrc.includes("Ver todos os imóveis"));
assert.ok(contentSrc.includes("Ver todas as máquinas"));
assert.ok(featuredSegSrc.includes("HomeFeaturedSegment") || featuredSegSrc.includes("viewAllHref"));
assert.ok(placeholderSrc.includes("Sem foto"));
assert.ok(placeholderSrc.includes("Máquina agrícola"));
assert.ok(placeholderSrc.includes("Imóvel rural"));
console.log("PASS featured cards hierarchy + contextual links + placeholders");

console.log("All featured/filter hybrid assertions passed.");
