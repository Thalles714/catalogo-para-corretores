/**
 * Part 2 catalog helpers — search params, pagination, status, WhatsApp, price.
 * Mirrors src/lib/listings/search-params.ts, public-filters, mappers, whatsapp.
 * Run: npm run test:filters
 */
import assert from "node:assert/strict";

// --- visibility (public-filters) ---
function isVisibleInPublicCatalog(row) {
  return (
    row.publication_status === "published" &&
    ["available", "reserved"].includes(row.commercial_status)
  );
}

assert.equal(
  isVisibleInPublicCatalog({
    publication_status: "published",
    commercial_status: "available",
  }),
  true,
);
assert.equal(
  isVisibleInPublicCatalog({
    publication_status: "published",
    commercial_status: "reserved",
  }),
  true,
);
assert.equal(
  isVisibleInPublicCatalog({
    publication_status: "published",
    commercial_status: "sold",
  }),
  false,
  "sold excluded from catalog",
);
assert.equal(
  isVisibleInPublicCatalog({
    publication_status: "draft",
    commercial_status: "available",
  }),
  false,
  "draft excluded",
);
assert.equal(
  isVisibleInPublicCatalog({
    publication_status: "archived",
    commercial_status: "available",
  }),
  false,
  "archived excluded",
);
console.log("PASS visibility sold/draft/archived");

// --- price label ---
function formatPriceLabel(priceCents) {
  if (priceCents === null || priceCents === undefined) {
    return "Consulte o valor";
  }
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(priceCents / 100);
}

assert.equal(formatPriceLabel(null), "Consulte o valor");
assert.equal(formatPriceLabel(undefined), "Consulte o valor");
assert.match(formatPriceLabel(15000000), /150\.000/);
console.log("PASS price fallback / format");

// --- cover fallback ---
function pickCoverPhoto(photos) {
  if (!photos || photos.length === 0) return null;
  const cover = photos.find((p) => p.is_cover);
  if (cover) return cover;
  return [...photos].sort((a, b) => a.position - b.position)[0] ?? null;
}

assert.equal(pickCoverPhoto(null), null);
assert.equal(pickCoverPhoto([]), null);
assert.equal(
  pickCoverPhoto([
    { storage_path: "a", is_cover: false, position: 2 },
    { storage_path: "b", is_cover: true, position: 9 },
  ]).storage_path,
  "b",
);
console.log("PASS cover pick / empty fallback");

// --- search params (machine) ---
const MACHINE_SORTS = [
  "recent",
  "year_desc",
  "year_asc",
  "price_asc",
  "price_desc",
];

function firstString(value) {
  if (Array.isArray(value)) return value[0];
  return value;
}

function parsePositiveInt(raw) {
  if (!raw) return undefined;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return n;
}

function parsePage(raw) {
  const n = parsePositiveInt(raw);
  if (!n || n < 1) return 1;
  return n;
}

function slugifyParam(raw) {
  if (!raw) return undefined;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || undefined;
}

function parseStatus(raw) {
  if (raw === "available" || raw === "reserved") return raw;
  return undefined;
}

function parseMachineSearchParams(input) {
  const ano_min = parsePositiveInt(firstString(input.ano_min));
  const ano_max = parsePositiveInt(firstString(input.ano_max));
  let min = ano_min;
  let max = ano_max;
  if (min !== undefined && max !== undefined && min > max) {
    const swap = min;
    min = max;
    max = swap;
  }
  const sortRaw = firstString(input.sort);
  const sort = MACHINE_SORTS.includes(sortRaw) ? sortRaw : "recent";
  return {
    categoria: slugifyParam(firstString(input.categoria)),
    marca: slugifyParam(firstString(input.marca)),
    status: parseStatus(firstString(input.status)),
    ano_min: min,
    ano_max: max,
    cidade: firstString(input.cidade)?.trim() || undefined,
    sort,
    page: parsePage(firstString(input.page)),
  };
}

const RURAL_TYPES = ["farm", "homestead", "smallholding", "other"];
const RURAL_SORTS = [
  "recent",
  "price_asc",
  "price_desc",
  "area_desc",
  "area_asc",
];

function parseRuralSearchParams(input) {
  const area_min = parsePositiveInt(firstString(input.area_min));
  const area_max = parsePositiveInt(firstString(input.area_max));
  let amin = area_min;
  let amax = area_max;
  if (amin !== undefined && amax !== undefined && amin > amax) {
    const swap = amin;
    amin = amax;
    amax = swap;
  }
  const preco_min = parsePositiveInt(firstString(input.preco_min));
  const preco_max = parsePositiveInt(firstString(input.preco_max));
  let pmin = preco_min;
  let pmax = preco_max;
  if (pmin !== undefined && pmax !== undefined && pmin > pmax) {
    const swap = pmin;
    pmin = pmax;
    pmax = swap;
  }
  const tipoRaw = firstString(input.tipo);
  const tipo = RURAL_TYPES.includes(tipoRaw) ? tipoRaw : undefined;
  const sortRaw = firstString(input.sort);
  const sort = RURAL_SORTS.includes(sortRaw) ? sortRaw : "recent";
  return {
    tipo,
    area_min: amin,
    area_max: amax,
    cidade: firstString(input.cidade)?.trim() || undefined,
    status: parseStatus(firstString(input.status)),
    preco_min: pmin,
    preco_max: pmax,
    sort,
    page: parsePage(firstString(input.page)),
  };
}

{
  const f = parseMachineSearchParams({
    categoria: "Tratores!",
    marca: "john-deere",
    status: "sold",
    ano_min: "2018",
    ano_max: "2015",
    page: "0",
    sort: "hack",
    cidade: " Teresina ",
  });
  assert.equal(f.categoria, "tratores");
  assert.equal(f.marca, "john-deere");
  assert.equal(f.status, undefined, "sold status dropped from public filter");
  assert.equal(f.ano_min, 2015);
  assert.equal(f.ano_max, 2018);
  assert.equal(f.page, 1);
  assert.equal(f.sort, "recent");
  assert.equal(f.cidade, "Teresina");
  console.log("PASS machine search params normalize / invalid");
}

{
  const f = parseRuralSearchParams({
    tipo: "farm",
    area_min: "200",
    area_max: "50",
    status: "available",
    preco_min: "abc",
    page: "3",
    sort: "area_desc",
  });
  assert.equal(f.tipo, "farm");
  assert.equal(f.area_min, 50);
  assert.equal(f.area_max, 200);
  assert.equal(f.preco_min, undefined);
  assert.equal(f.page, 3);
  assert.equal(f.sort, "area_desc");
  assert.equal(parseRuralSearchParams({ tipo: "marca" }).tipo, undefined);
  console.log("PASS rural search params");
}

// --- pagination ---
function clampPage(page, pageCount) {
  if (pageCount < 1) return 1;
  return Math.min(Math.max(1, page), pageCount);
}

function pageCountFromTotal(total, pageSize = 12) {
  if (total <= 0) return 0;
  return Math.ceil(total / pageSize);
}

assert.equal(pageCountFromTotal(0), 0);
assert.equal(pageCountFromTotal(12), 1);
assert.equal(pageCountFromTotal(13), 2);
assert.equal(clampPage(99, 3), 3);
assert.equal(clampPage(0, 5), 1);
console.log("PASS pagination math");

// --- preserve params ---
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

{
  const base = {
    categoria: "tratores",
    marca: "john-deere",
    sort: "price_asc",
    page: 1,
  };
  const p1 = toSearchParams(base);
  assert.equal(p1.get("categoria"), "tratores");
  assert.equal(p1.get("marca"), "john-deere");
  assert.equal(p1.get("sort"), "price_asc");
  assert.equal(p1.get("page"), null);
  const p2 = toSearchParams({ ...base, page: 2 });
  assert.equal(p2.get("page"), "2");
  assert.equal(p2.get("categoria"), "tratores");
  console.log("PASS pagination preserves filters");
}

// --- multi-page navigation simulation (page size 12, 25 items = 3 pages) ---
{
  const PAGE_SIZE = 12;
  const total = 25;
  const pageCount = pageCountFromTotal(total, PAGE_SIZE);
  assert.equal(pageCount, 3);

  const filters = {
    categoria: "tratores",
    marca: "john-deere",
    status: "available",
    sort: "year_desc",
    page: 1,
  };

  function hrefForPage(page) {
    return `/maquinas?${toSearchParams({ ...filters, page }).toString()}`;
  }

  const page2Href = hrefForPage(2);
  assert.match(page2Href, /page=2/);
  assert.match(page2Href, /categoria=tratores/);
  assert.match(page2Href, /marca=john-deere/);
  assert.match(page2Href, /status=available/);
  assert.match(page2Href, /sort=year_desc/);

  const page3Href = hrefForPage(3);
  assert.match(page3Href, /page=3/);
  assert.match(page3Href, /categoria=tratores/);

  const backTo1 = hrefForPage(1);
  assert.equal(backTo1.includes("page="), false, "page=1 omitted from URL");
  assert.match(backTo1, /categoria=tratores/);
  assert.match(backTo1, /sort=year_desc/);

  // Invalid page clamps into valid range
  assert.equal(clampPage(0, pageCount), 1);
  assert.equal(clampPage(99, pageCount), 3);
  assert.equal(clampPage(2, pageCount), 2);

  // Range math for page 2
  const from = (2 - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  assert.equal(from, 12);
  assert.equal(to, 23);
  console.log("PASS multi-page navigation + clamp + range");
}

// --- WhatsApp ---
function buildWhatsAppUrl({ listing, genericMessage }) {
  const number = "5500000000000";
  let message =
    genericMessage ??
    "Olá! Encontrei o catálogo e gostaria de receber mais informações.";
  if (listing?.title) {
    message =
      listing.listingType === "rural_property"
        ? `Olá! Tenho interesse no imóvel "${listing.title}" anunciado no site. Pode me enviar mais informações?`
        : `Olá! Tenho interesse na máquina "${listing.title}" anunciada no site. Pode me enviar mais informações?`;
  }
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

{
  const home = buildWhatsAppUrl({});
  assert.match(home, /^https:\/\/wa\.me\/5500000000000\?text=/);
  assert.ok(
    decodeURIComponent(home.split("text=")[1]).includes(
      "Encontrei o catálogo e gostaria de receber mais informações",
    ),
  );
  const machine = buildWhatsAppUrl({
    listing: { title: "Trator X", listingType: "machine" },
  });
  assert.equal(
    decodeURIComponent(machine.split("text=")[1]),
    'Olá! Tenho interesse na máquina "Trator X" anunciada no site. Pode me enviar mais informações?',
  );
  const rural = buildWhatsAppUrl({
    listing: { title: "Fazenda Y", listingType: "rural_property" },
  });
  assert.equal(
    decodeURIComponent(rural.split("text=")[1]),
    'Olá! Tenho interesse no imóvel "Fazenda Y" anunciado no site. Pode me enviar mais informações?',
  );
  console.log("PASS WhatsApp messages");
}

console.log("assert-catalog-search-params: OK");
