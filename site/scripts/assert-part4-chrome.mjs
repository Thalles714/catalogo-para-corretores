/**
 * Part 4 — catalog chrome, search, hero, typography contracts.
 * Run: npm run test:part4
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

const layout = read("app/layout.tsx");
assert.ok(layout.includes("Inter"));
assert.ok(layout.includes("--font-inter"));
assert.ok(!layout.includes("Syne"));
assert.ok(!layout.includes("--font-syne"));
assert.ok(!layout.includes("Manrope"));
assert.ok(!layout.includes("Figtree"));
console.log("PASS Inter single family");

const header = read("components/site/site-header.tsx");
assert.ok(header.includes("data-header-transparent"));
assert.ok(header.includes("data-header-solid"));
assert.ok(header.includes("data-header-logo"));
assert.ok(header.includes("justify-self-center") || header.includes("grid-cols-[1fr_auto_1fr]"));
assert.ok(header.includes("justify-self-start") || header.includes("justify-self-end"));
assert.ok(header.includes("site-header-bar") || header.includes("96vw"));
assert.ok(header.includes("data-header-scroll-sentinel") || header.includes("h-14"));
assert.ok(header.includes("CATALOG_OPEN_DELAY") || header.includes("scheduleCatalogOpen"));
assert.ok(
  header.includes("sweep={false}") || header.includes("sweep={!inkOnDark}"),
  "header WhatsApp sweep gated (solid = orange sweep; transparent = outline)",
);assert.ok(header.includes("SearchOverlay"));
assert.ok(header.includes("Buscar"));
assert.ok(header.includes('pathname === "/"') || header.includes("isHome"));
assert.ok(header.includes("data-mega-editorial-slots"));
assert.ok(header.includes("Escape") || header.includes("escape"));
console.log("PASS topbar transparent/solid + logo center + search");

const navData = read("data/navigation.ts");
assert.ok(navData.includes('/#contato'));
assert.ok(navData.includes('/#sobre'));
assert.ok(navData.includes("Imóveis rurais"));
console.log("PASS primaryNav Contato + Sobre");

const overlay = read("components/site/search-overlay.tsx");
assert.ok(overlay.includes("backdrop-blur") || overlay.includes("backdrop-filter"));
assert.ok(overlay.includes("role=\"dialog\""));
assert.ok(overlay.includes("Escape"));
assert.ok(overlay.includes("/api/search"));
assert.ok(overlay.includes("Imóveis rurais"));
assert.ok(overlay.includes("Máquinas"));
assert.ok(overlay.includes("250"));
assert.ok(overlay.includes("inputRef"));
assert.ok(overlay.includes("useDebouncedValue"));
assert.ok(overlay.includes("aria-live"));
assert.ok(overlay.includes("min-h-11") && overlay.includes("Fechar busca"));
assert.ok(overlay.includes('placeholder="Buscar"'));
assert.ok(!overlay.includes("Busque por imóvel"));
assert.ok(!overlay.includes("cidade ou modelo"));
assert.ok(!overlay.includes("Digite pelo menos"));
assert.ok(!overlay.includes("BUSCAR NO CATÁLOGO"));
assert.ok(overlay.includes("site-search-dialog"));
assert.ok(overlay.includes("backdrop-blur-[5px]") || overlay.includes("backdrop-blur-[4px]") || overlay.includes("backdrop-blur-[6px]"));
assert.ok(
  overlay.includes("fixed inset-0") &&
    (overlay.includes("w-full flex-col") || overlay.includes("flex w-full flex-col")),
);
assert.ok(overlay.includes("items-baseline") || overlay.includes("site-search-bar"));
assert.ok(overlay.includes("site-search-input"));
assert.ok(overlay.includes("site-search-ghost") || overlay.includes("site-search-label"));
assert.ok(!overlay.includes("max-w-[52rem]"));
assert.ok(!overlay.includes("items-start justify-center"));
console.log("PASS search expanded topbar + glass + debounce + Escape + groups");

const api = read("app/api/search/route.ts");
assert.ok(api.includes("searchPublicListings"));
assert.ok(!api.includes("service_role"));
assert.ok(!api.includes("SERVICE_ROLE"));
console.log("PASS search API anon only");

const queries = read("lib/listings/queries.ts");
assert.ok(queries.includes("getHomeHeroSlides"));
assert.ok(queries.includes("fetchRecentListings"));
assert.ok(queries.includes("searchPublicListings"));
// Modelo A: no catalog-era hero scoring re-export.
assert.ok(!queries.includes("scoreHeroRow"));
assert.ok(!queries.includes("service_role"));
console.log("PASS hero/recent/search queries");

const homeHero = read("lib/listings/home-hero.ts");
assert.ok(homeHero.includes("HomeHeroSlide"));
assert.ok(homeHero.includes("home_hero_slots") || homeHero.includes("highlight_storage_path"));
assert.ok(homeHero.includes("HERO_PLACEHOLDER_IMAGES") || homeHero.includes("resolveHomeHighlightImage"));
assert.ok(
  homeHero.includes("NEVER") ||
    homeHero.includes("Never fallback") ||
    homeHero.includes("highlight_storage_path"),
);
assert.ok(!homeHero.includes("listing_photos"), "home hero must not select listing_photos");
console.log("PASS home hero slide assembly + highlight independence");

const hero = read("components/home/hero-listing-carousel.tsx");
assert.ok(hero.includes('id="home-hero"'));
assert.ok(hero.includes("activeIndex + 1") || hero.includes("index + 1") || hero.includes("1 /"));
assert.ok(hero.includes("HomeHeroSlide"));
assert.ok(!hero.includes("ListingPhotoPlaceholder"));
assert.ok(hero.includes("cube-faces") || hero.includes("flipFace"));
assert.ok(!hero.includes("panels.length") || !hero.includes("[...slides, slides[0]"));
assert.ok(hero.includes("object-left") || hero.includes("object-[16%"));
assert.ok(hero.includes("object-right") || hero.includes("object-[84%"));
assert.ok(hero.includes("absolute inset-y-0 left-0") || hero.includes("inset-y-0 left-0"));
assert.ok(hero.includes("inset-y-0 right-0") || hero.includes("right-0 z-[2]"));
assert.ok(hero.includes("role=\"tablist\""));
assert.ok(hero.includes("HERO_AUTOPLAY_MS") || hero.includes("6000"));
assert.ok(hero.includes("setTimeout") || hero.includes("setInterval"));
assert.ok(hero.includes("translate3d") || hero.includes("translateX"));
assert.ok(hero.includes("hero-rail") || hero.includes("HERO_TRANSITION"));
assert.ok(hero.includes("reducedMotion") || hero.includes("prefers-reduced-motion"));
assert.ok(!hero.includes("hoverPause") && !hero.includes("onMouseEnter"));
assert.ok(hero.includes("searchOpen") || hero.includes("subscribeSearchOpen"));
assert.ok(hero.includes("bg-transparent"));
console.log("PASS hero side arrows + counter + dots + autoplay (no hover pause)");

const searchStore = read("lib/ui/search-open-store.ts");
assert.ok(searchStore.includes("setSearchOpenStore"));
assert.ok(searchStore.includes("subscribeSearchOpen"));
console.log("PASS search-open store for hero pause");

const page = read("app/page.tsx");
assert.ok(page.includes("HeroListingCarousel"));
assert.ok(page.includes("getHomeHeroSlides"));
assert.ok(page.includes("HomeRecentListings"));
assert.ok(page.includes("HomeCategoryRails"));
assert.ok(page.includes("HomeInstitutionalLite"));
assert.ok(!page.includes("HomeFeaturedSegment"));
assert.ok(!page.includes("fetchFeaturedListings"));
console.log("PASS Home section order wiring (destaques = hero banners only)");

const catalogView = read("components/listings/catalog-view-toggle.tsx");
assert.ok(catalogView.includes("Grade"));
assert.ok(catalogView.includes("Lista"));
const detail = read("components/listings/listing-detail-view.tsx");
assert.ok(detail.includes("ListingGallery"));
assert.ok(detail.includes("ListingRelated"));
console.log("PASS no regression Grade/Lista + detail structure");

const docs = fs.readFileSync(
  path.join(root, "..", "docs", "PART-4-CATALOG-REDESIGN.md"),
  "utf8",
);
assert.ok(docs.includes("Inter"));
assert.ok(docs.includes("SIL Open Font License") || docs.includes("OFL"));
console.log("PASS Part 4 docs + license note");

console.log("assert-part4-chrome: all passed");
