/**
 * Part 2.3D ButtonSweep + Part 4 hero carousel contracts.
 * Run: npm run test:hero
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");

function read(...parts) {
  return fs.readFileSync(path.join(...parts), "utf8");
}

const sweep = read(src, "components/ui/button-sweep.tsx");
assert.ok(sweep.includes("btn-sweep__fill"));
assert.ok(sweep.includes("orange") && sweep.includes("outline"));
assert.ok(sweep.includes("ink") && sweep.includes("whatsapp"));
const globalsCss = read(src, "app/globals.css");
assert.ok(globalsCss.includes("640ms"));
assert.ok(globalsCss.includes("500ms"));
assert.ok(globalsCss.includes("btn-sweep--ink") && globalsCss.includes("btn-sweep--whatsapp"));
console.log("PASS ButtonSweep structure + timing");

const hero = read(src, "components/home/hero-listing-carousel.tsx");
assert.ok(hero.includes('id="home-hero"'));
assert.ok(
  hero.includes("ctaLabel") ||
    hero.includes("Saiba mais") ||
    hero.includes("Ver anúncio"),
);
assert.ok(hero.includes("HomeHeroSlide"));
assert.ok(hero.includes("cube-faces") || hero.includes("flipFace"));
assert.ok(hero.includes("HERO_AUTOPLAY_MS") || hero.includes("6000"));
assert.ok(hero.includes("reducedMotion") || hero.includes("prefers-reduced-motion"));
assert.ok(
  hero.includes("ArrowRight") ||
    hero.includes("flipFace") ||
    hero.includes("goNext"),
);
console.log("PASS Part 4 listing hero carousel + autoplay (continues on hover)");

const header = read(src, "components/site/site-header.tsx");
assert.ok(header.includes("SearchOverlay") || header.includes("Buscar"));
assert.ok(header.includes("WhatsAppButton"));
assert.ok(header.includes("data-header-transparent") || header.includes("transparent"));
assert.ok(header.includes("Escape") || header.includes("escape"));
assert.ok(header.includes("data-header-logo") || header.includes("justify-self-center"));
console.log("PASS topbar search + transparent/solid hooks");

const nav = read(src, "data/navigation.ts");
assert.ok(nav.includes('href: "/#sobre"'));
assert.ok(nav.includes('href: "/fazendas-sitios"'));
assert.ok(nav.includes('href: "/maquinas"'));
assert.ok(!nav.includes('label: "Início"'));
console.log("PASS primaryNav Part 4");

const layout = read(src, "app/layout.tsx");
assert.ok(layout.includes("Inter"));
assert.ok(!layout.includes("Manrope"));
assert.ok(!layout.includes("Syne"));
assert.ok(!layout.includes("Figtree"));
console.log("PASS Inter single family");

const page = read(src, "app/page.tsx");
assert.ok(page.includes("HeroListingCarousel"));
assert.ok(page.includes("getHomeHeroSlides"));
console.log("PASS Home wires hero slides");

console.log("assert-hero: all passed");
