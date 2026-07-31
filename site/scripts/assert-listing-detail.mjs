/**
 * Part 3 — listing detail contracts (no network).
 * Run: npm run test:detail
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

const queries = read("lib/listings/queries.ts");
const detailMappers = read("lib/listings/detail-mappers.ts");
const covers = read("lib/listings/covers.ts");
const whatsapp = read("lib/whatsapp.ts");
const content = read("data/site-content.ts");
const gallery = read("components/listings/listing-gallery.tsx");
const detailView = read("components/listings/listing-detail-view.tsx");
const machinePage = read("app/maquinas/[slug]/page.tsx");
const ruralPage = read("app/fazendas-sitios/[slug]/page.tsx");
const jsonLd = read("components/listings/listing-json-ld.tsx");
const publicFilters = read("lib/listings/public-filters.ts");

assert.ok(queries.includes("fetchPublishedListingDetail"));
assert.ok(queries.includes("fetchRelatedListings"));
assert.ok(queries.includes("publicDetailFilters"));
assert.ok(!queries.includes("service_role"));
assert.ok(!queries.includes("SERVICE_ROLE"));
console.log("PASS detail queries published-only; no service_role");

assert.ok(machinePage.includes("fetchPublishedListingDetail"));
assert.ok(ruralPage.includes("fetchPublishedListingDetail"));
assert.ok(machinePage.includes("notFound()"));
assert.ok(ruralPage.includes("notFound()"));
assert.ok(machinePage.includes("generateMetadata"));
assert.ok(ruralPage.includes("generateMetadata"));
assert.ok(!machinePage.includes("Detalhes em breve"));
assert.ok(!ruralPage.includes("Detalhes em breve"));
console.log("PASS detail pages replace stubs; draft path uses notFound");

assert.ok(detailMappers.includes("mapDetailListing"));
assert.ok(detailMappers.includes("pushSpec"));
assert.ok(detailView.includes("listing.priceLabel"));
assert.ok(detailView.includes("StatusBadge") || detailView.includes("Situação"));
console.log("PASS title/price/status surfaced in detail view");

assert.ok(content.includes("machineDetailCta"));
assert.ok(content.includes("ruralDetailCta"));
assert.ok(content.includes("soldListing"));
assert.ok(
  content.includes(
    "Tenho interesse na máquina",
  ),
);
assert.ok(
  content.includes(
    "Tenho interesse no imóvel",
  ),
);
assert.ok(content.includes("opções semelhantes"));
assert.ok(whatsapp.includes('commercialStatus === "sold"'));
assert.ok(detailView.includes("commercialStatus: listing.commercialStatus"));
assert.ok(detailView.includes("whatsappDigits={listing.whatsappDigits}"));
assert.ok(queries.includes("contact_override_whatsapp_digits"));
assert.ok(detailMappers.includes("resolveEffectiveWhatsAppDigits"));
console.log("PASS WhatsApp CTAs + sold message wiring + Block 5 effective digits");

assert.ok(detailMappers.includes("if (!text) return"));
assert.ok(detailView.includes("ListingSpecs"));
assert.ok(detailView.includes("ListingDescription"));
console.log("PASS empty fields omitted via mapper + conditional sections");

assert.ok(gallery.includes("count > 1"));
assert.ok(gallery.includes("Anterior"));
assert.ok(gallery.includes("ListingPhotoPlaceholder"));
assert.ok(!gallery.includes("setInterval"));
assert.ok(!/autoplay\s*:/i.test(gallery));
console.log("PASS gallery: controls only when multiple; placeholder; no autoplay");

assert.ok(queries.includes(".neq(\"id\", listing.id)"));
assert.ok(queries.includes("preferredSlug"));
assert.ok(queries.includes("[...preferred, ...rest]"));
assert.ok(detailView.includes("ListingRelated"));
assert.ok(detailView.includes("relatedCatalogMoreHref"));
console.log("PASS related excludes current + fills same segment");

assert.ok(machinePage.includes("canonical"));
assert.ok(ruralPage.includes("openGraph"));
assert.ok(machinePage.includes("noindex") || machinePage.includes("index: false"));
assert.ok(jsonLd.includes("@type"));
assert.ok(jsonLd.includes("Product"));
assert.ok(!jsonLd.includes("AggregateRating"));
assert.ok(!jsonLd.includes('"review"'));
console.log("PASS metadata + JSON-LD Product without fake reviews");

assert.ok(publicFilters.includes("isVisibleOnPublicDetail"));
assert.ok(covers.includes("signListingGallery"));
assert.ok(detailView.includes("dangerouslySetInnerHTML") === false);
assert.ok(jsonLd.includes("dangerouslySetInnerHTML")); // only JSON-LD script
assert.ok(!detailView.includes("Detalhes em breve"));
console.log("PASS status helpers + gallery signing + safe description");

const descriptionComp = read("components/listings/listing-description.tsx");
assert.ok(!descriptionComp.includes("dangerouslySetInnerHTML"));
console.log("PASS description is plain text only");

console.log("assert-listing-detail: all passed");
