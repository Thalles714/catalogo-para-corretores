/**
 * Seed 4 example rural property listings from docs/modelos a venda (exemplos).
 * Local Supabase only. Idempotent on slug. All published; at least one discounted.
 *
 * Run:
 *   node --experimental-strip-types --import ./scripts/listing-photo-upload-test-register.mjs \
 *     scripts/seed-example-rural-properties.mjs
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";
import {
  LOCAL_API,
  loadDotEnvLocal,
  readStatusValue,
  assertLocalOnly,
  assertExpectedDbContainer,
} from "./local-supabase-privileged.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const imagesDir = path.join(
  root,
  "..",
  "docs",
  "modelos a venda (exemplos)",
);

const uploadMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-photo-upload.ts")).href
);
const { uploadListingPhoto } = uploadMod;

const publishMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-publication.ts")).href
);
const { publishListingWithMediaGate } = publishMod;

const CATEGORY_FAZENDAS = "11111111-1111-1111-1111-111111111103";
const CATEGORY_SITIOS = "11111111-1111-1111-1111-111111111104";

const EXAMPLES = [
  {
    slug: "exemplo-sitio-vale-verde",
    title: "Sítio Vale Verde",
    image: "sitio.jpg",
    propertyType: "smallholding",
    categoryId: CATEGORY_SITIOS,
    areaHectares: 5,
    hasWater: true,
    hasEnergy: true,
    improvements: "Casa sede, curral, pomar e cerca perimetral.",
    distanceToCityKm: 12,
    regionLabel: "Região de Altos",
    city: "Altos",
    state: "PI",
    priceCents: 25000000,
    discountCents: 0,
    description:
      "Sítio Vale Verde com 5 hectares em Altos (PI). Terreno plano, com água e energia, casa sede e área de pomar. Ideal para moradia rural, pequena criação ou lazer em família. Acesso por estrada vicinal em bom estado.",
    extraFeatures: { exemplo: true, tipo_visual: "sitio" },
  },
  {
    slug: "exemplo-rancho-das-aguas",
    title: "Rancho das Águas",
    image: "Rancho.jpeg",
    propertyType: "homestead",
    categoryId: CATEGORY_SITIOS,
    areaHectares: 12,
    hasWater: true,
    hasEnergy: true,
    improvements: "Casa ampla, galpão, poço e área de pastagem.",
    distanceToCityKm: 18,
    regionLabel: "Entorno de Teresina",
    city: "Teresina",
    state: "PI",
    priceCents: 50000000,
    discountCents: 7500000,
    description:
      "Rancho das Águas com 12 hectares próximo a Teresina (PI). Propriedade com casa ampla, galpão, poço e pastagem. Boa opção para quem busca espaço rural com estrutura pronta e proximidade da capital. Promoção por tempo limitado.",
    extraFeatures: { exemplo: true, tipo_visual: "rancho", promocao: true },
  },
  {
    slug: "exemplo-sitio-lago-azul",
    title: "Sítio Lago Azul",
    image: "Sitio com Lago.jpg",
    propertyType: "smallholding",
    categoryId: CATEGORY_SITIOS,
    areaHectares: 3,
    hasWater: true,
    hasEnergy: true,
    improvements: "Casa, lago ornamental e área de lazer.",
    distanceToCityKm: 8,
    regionLabel: "José de Freitas",
    city: "José de Freitas",
    state: "PI",
    priceCents: 18000000,
    discountCents: 0,
    description:
      "Sítio Lago Azul com 3 hectares em José de Freitas (PI). Destaque para o lago, casa confortável e área de lazer. Excelente para finais de semana, pesca recreativa e convivência em família. Energia e água disponíveis.",
    extraFeatures: { exemplo: true, tipo_visual: "sitio_com_lago" },
  },
  {
    slug: "exemplo-fazenda-bela-vista",
    title: "Fazenda Bela Vista",
    image: "Casa de Fazenda com Varanda.jpg",
    propertyType: "farm",
    categoryId: CATEGORY_FAZENDAS,
    areaHectares: 50,
    hasWater: true,
    hasEnergy: true,
    improvements: "Sede com varanda, curral, cercas e área de pastagem.",
    distanceToCityKm: 22,
    regionLabel: "Norte do Piauí",
    city: "Piripiri",
    state: "PI",
    priceCents: 95000000,
    discountCents: 0,
    description:
      "Fazenda Bela Vista com 50 hectares em Piripiri (PI). Sede com ampla varanda, curral, cercas e pastagens. Indicada para pecuária, agricultura ou investimento rural. Água e energia na propriedade, com boa localização regional.",
    extraFeatures: { exemplo: true, tipo_visual: "fazenda" },
  },
];

async function ensureImageMeetsMin(filePath) {
  const input = await readFile(filePath);
  const meta = await sharp(input).metadata();
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  if (w >= 200 && h >= 200) {
    return { bytes: input, mime: "image/jpeg", name: path.basename(filePath) };
  }
  const scale = Math.max(200 / Math.max(w, 1), 200 / Math.max(h, 1));
  const out = await sharp(input)
    .resize({
      width: Math.ceil(w * scale),
      height: Math.ceil(h * scale),
      fit: "fill",
    })
    .jpeg({ quality: 90 })
    .toBuffer();
  return {
    bytes: out,
    mime: "image/jpeg",
    name: path.basename(filePath).replace(/\.(jpe?g)$/i, "-upscaled.jpg"),
  };
}

async function signIn(url, anonKey, email, password) {
  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error || !data.session) {
    throw new Error(`sign-in failed: ${error?.message ?? "no session"}`);
  }
  return client;
}

async function upsertListing(admin, ex) {
  const { data: existing } = await admin
    .from("listings")
    .select("id, version, publication_status")
    .eq("slug", ex.slug)
    .maybeSingle();

  let listingId;
  let version;

  const listingFields = {
    title: ex.title,
    description: ex.description,
    city: ex.city,
    state: ex.state,
    price_cents: ex.priceCents,
    discount_cents: ex.discountCents,
    is_price_on_request: false,
    category_id: ex.categoryId,
    listing_type: "rural_property",
  };

  const detailFields = {
    property_type: ex.propertyType,
    area_hectares: ex.areaHectares,
    has_water: ex.hasWater,
    has_energy: ex.hasEnergy,
    improvements: ex.improvements,
    distance_to_city_km: ex.distanceToCityKm,
    region_label: ex.regionLabel,
    extra_features: ex.extraFeatures,
  };

  if (existing) {
    listingId = existing.id;
    const { data: reset, error: resetErr } = await admin
      .from("listings")
      .update({
        ...listingFields,
        publication_status: "draft",
        commercial_status: "available",
      })
      .eq("id", listingId)
      .select("id, version")
      .single();
    if (resetErr || !reset) throw new Error(resetErr?.message ?? "reset failed");
    version = reset.version;

    const { error: detErr } = await admin
      .from("rural_property_details")
      .upsert({ listing_id: listingId, ...detailFields });
    if (detErr) throw new Error(detErr.message);

    await admin.from("listing_photos").delete().eq("listing_id", listingId);
  } else {
    const { data: created, error: createErr } = await admin
      .from("listings")
      .insert({
        ...listingFields,
        slug: ex.slug,
        publication_status: "draft",
        commercial_status: "available",
      })
      .select("id, version")
      .single();
    if (createErr || !created) {
      throw new Error(createErr?.message ?? "listing insert failed");
    }
    listingId = created.id;
    version = created.version;

    const { error: detErr } = await admin.from("rural_property_details").insert({
      listing_id: listingId,
      ...detailFields,
    });
    if (detErr) throw new Error(detErr.message);
  }

  const imagePath = path.join(imagesDir, ex.image);
  const prepared = await ensureImageMeetsMin(imagePath);
  const upload = await uploadListingPhoto(
    {
      listingId,
      file: new Blob([prepared.bytes], { type: prepared.mime }),
      declaredMimeType: prepared.mime,
      originalFileName: prepared.name,
      altText: ex.title,
    },
    { supabase: admin },
  );
  if (!upload.ok) {
    throw new Error(`${ex.slug} photo: ${upload.error.message}`);
  }

  const { data: live } = await admin
    .from("listings")
    .select("id, version")
    .eq("id", listingId)
    .single();
  version = live?.version ?? version;

  const published = await publishListingWithMediaGate(listingId, version, {
    supabase: admin,
  });
  if (!published.ok) {
    throw new Error(`${ex.slug} publish: ${published.error.message}`);
  }
  version = published.version;

  // Re-apply discount after publish (publish RPC does not touch discount_cents).
  const { error: patchErr } = await admin
    .from("listings")
    .update({
      commercial_status: "available",
      discount_cents: ex.discountCents,
      price_cents: ex.priceCents,
    })
    .eq("id", listingId);
  if (patchErr) throw new Error(patchErr.message);

  const { data: finalRow } = await admin
    .from("listings")
    .select(
      "id, slug, title, publication_status, commercial_status, city, state, price_cents, discount_cents",
    )
    .eq("id", listingId)
    .single();

  return { ...finalRow, photoId: upload.photo.id, areaHectares: ex.areaHectares };
}

async function main() {
  loadDotEnvLocal();
  assertExpectedDbContainer();
  const url = assertLocalOnly(
    (process.env.NEXT_PUBLIC_SUPABASE_URL || LOCAL_API).replace(/\/$/, ""),
  );
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || readStatusValue("ANON_KEY");
  const email = process.env.TEST_ADMIN_EMAIL;
  const password = process.env.TEST_ADMIN_PASSWORD;
  assert.ok(email && password, "missing TEST_ADMIN credentials");

  const admin = await signIn(url, anonKey, email, password);

  const results = [];
  for (const ex of EXAMPLES) {
    const row = await upsertListing(admin, ex);
    results.push(row);
    const current =
      row.discount_cents > 0
        ? row.price_cents - row.discount_cents
        : row.price_cents;
    console.log(
      `OK ${row.slug} | ${row.publication_status} | ${row.city}-${row.state} | ${row.areaHectares} ha | R$ ${(current / 100).toLocaleString("pt-BR")}${row.discount_cents > 0 ? ` (−R$ ${(row.discount_cents / 100).toLocaleString("pt-BR")})` : ""}`,
    );
  }

  console.log("\nResumo:");
  console.table(
    results.map((r) => ({
      slug: r.slug,
      title: r.title,
      pub: r.publication_status,
      city: r.city,
      ha: r.areaHectares,
      price: (r.price_cents / 100).toLocaleString("pt-BR"),
      discount: r.discount_cents
        ? (r.discount_cents / 100).toLocaleString("pt-BR")
        : "—",
    })),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
