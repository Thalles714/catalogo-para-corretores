/**
 * Seed 5 example machine listings from docs/modelos a venda (exemplos).
 * Local Supabase only. Idempotent on slug.
 *
 * Run:
 *   node --experimental-strip-types --import ./scripts/listing-photo-upload-test-register.mjs \
 *     scripts/seed-example-tractors.mjs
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
  psqlExec,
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

const CATEGORY_TRATORES = "11111111-1111-1111-1111-111111111101";

const BRANDS = {
  johnDeere: {
    id: "22222222-2222-2222-2222-222222222201",
    slug: "demo-john-deere",
    name: "John Deere (demo)",
  },
  massey: {
    id: "22222222-2222-2222-2222-222222222202",
    slug: "demo-massey-ferguson",
    name: "Massey Ferguson (demo)",
  },
  newHolland: {
    id: "22222222-2222-2222-2222-222222222203",
    slug: "demo-new-holland",
    name: "New Holland (demo)",
  },
  valtra: {
    id: "22222222-2222-2222-2222-222222222204",
    slug: "demo-valtra",
    name: "Valtra (demo)",
  },
  caseIh: {
    id: "22222222-2222-2222-2222-222222222205",
    slug: "demo-case-ih",
    name: "Case IH (demo)",
  },
};

/**
 * Indisponível → reserved (único status comercial próximo no enum).
 * Seminovo → like_new.
 */
const EXAMPLES = [
  {
    slug: "exemplo-john-deere-5075e",
    title: "John Deere 5075E",
    image: "John Deere 5075E trator.jpg",
    brand: BRANDS.johnDeere,
    model: "5075E",
    powerHp: 75,
    year: 2021,
    usageHours: 2150,
    traction: "4x4",
    condition: "used",
    city: "Bom Jesus",
    state: "PI",
    priceCents: 23500000,
    publication: "published",
    commercial: "available",
    description:
      "John Deere 5075E 4x4, equipado com motor diesel de 75 cv. Trator versátil para preparo do solo, transporte, pulverização e trabalhos gerais da propriedade. Máquina em bom estado de conservação, com manutenção em dia e pronta para trabalhar.",
    extraSpecs: {
      tipo: "Trator agrícola",
      motor: "John Deere PowerTech, diesel, 3 cilindros",
      cilindrada: "2,9 litros",
      transmissao: "9x3 ou 12x12 PowrReverser, conforme a configuração",
      exemplo: true,
    },
  },
  {
    slug: "exemplo-massey-ferguson-mf-4707",
    title: "Massey Ferguson MF 4707",
    image: "Massey Ferguson MF 4707.jpg",
    brand: BRANDS.massey,
    model: "MF 4707",
    powerHp: 76,
    year: 2020,
    usageHours: 2900,
    traction: "4x4",
    condition: "used",
    city: "Uruçuí",
    state: "PI",
    priceCents: 21000000,
    publication: "published",
    commercial: "available",
    description:
      "Massey Ferguson MF 4707 4x4, com motor AGCO Power de 76 cv. Modelo robusto e econômico, indicado para serviços de preparo, plantio, transporte e manejo de implementos. Equipamento revisado, pneus em bom estado e pronto para uso.",
    extraSpecs: {
      tipo: "Trator agrícola",
      motor: "AGCO Power",
      cilindros: 3,
      cilindrada: "3,3 litros",
      aspiracao: "Turbo",
      exemplo: true,
    },
  },
  {
    slug: "exemplo-new-holland-tl5-80",
    title: "New Holland TL5.80",
    image: "New Holland TL5.80.jpg",
    brand: BRANDS.newHolland,
    model: "TL5.80",
    powerHp: 80,
    year: 2022,
    usageHours: 1480,
    traction: "4x4",
    condition: "like_new",
    city: "Floriano",
    state: "PI",
    priceCents: 24500000,
    publication: "published",
    commercial: "available",
    description:
      "New Holland TL5.80 4x4, motor turbo intercooler de quatro cilindros e 80 cv. Trator confortável e resistente, adequado para serviços gerais, pecuária, preparo de solo e operação com diversos implementos. Baixa quantidade de horas e excelente conservação.",
    extraSpecs: {
      tipo: "Trator agrícola",
      motor: "Turbo intercooler",
      cilindros: 4,
      transmissao: "12x4",
      versao: "Plataformado",
      exemplo: true,
    },
  },
  {
    slug: "exemplo-valtra-a94",
    title: "Valtra A94",
    image: "Valtra A94.jpg",
    brand: BRANDS.valtra,
    model: "A94",
    powerHp: 99,
    year: 2021,
    usageHours: 2300,
    traction: "4x4",
    condition: "used",
    city: "Corrente",
    state: "PI",
    priceCents: 29500000,
    publication: "published",
    commercial: "available",
    description:
      "Valtra A94 4x4, com motor AGCO Power de 99 cv e transmissão sincronizada 12x12. Máquina forte e versátil para plantio, preparo do solo, transporte e trabalhos com implementos hidráulicos. Cabine confortável e conjunto mecânico em ótimo estado.",
    extraSpecs: {
      tipo: "Trator agrícola",
      motor: "AGCO Power",
      cilindros: 3,
      transmissao: "12x12 sincronizada",
      reversor: "Power Shuttle",
      exemplo: true,
    },
  },
  {
    slug: "exemplo-case-ih-farmall-90",
    title: "Case IH Farmall 90",
    image: "Case IH Farmall 90.jpg",
    brand: BRANDS.caseIh,
    model: "Farmall 90",
    powerHp: 90,
    year: 2023,
    usageHours: 980,
    traction: "4x4",
    condition: "like_new",
    city: "Picos",
    state: "PI",
    priceCents: 33500000,
    publication: "published",
    commercial: "available",
    description:
      "Case IH Farmall 90 cabinado e com tração 4x4. Trator de 90 cv, indicado para propriedades que precisam de desempenho, conforto e versatilidade. Ideal para preparo do solo, plantio, transporte e operação com implementos agrícolas.",
    extraSpecs: {
      tipo: "Trator agrícola",
      transmissao: "12x12 ou 20x12, conforme a versão",
      versao: "Cabinado",
      tanque_litros: 170,
      nota_status:
        "Indisponível mapeado para commercial_status=reserved (enum do sistema)",
      exemplo: true,
    },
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
    name: path.basename(filePath).replace(/\.jpg$/i, "-upscaled.jpg"),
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

function ensureBrandsSql() {
  psqlExec(`
    INSERT INTO public.brands (id, slug, name, is_active)
    VALUES
      ('${BRANDS.valtra.id}', '${BRANDS.valtra.slug}', '${BRANDS.valtra.name}', true),
      ('${BRANDS.caseIh.id}', '${BRANDS.caseIh.slug}', '${BRANDS.caseIh.name}', true)
    ON CONFLICT (slug) DO NOTHING;
  `);
}

async function upsertListing(admin, ex) {
  const { data: existing } = await admin
    .from("listings")
    .select("id, version, publication_status")
    .eq("slug", ex.slug)
    .maybeSingle();

  let listingId;
  let version;

  if (existing) {
    listingId = existing.id;
    // Reset to draft so photo upload works even if previously archived.
    const { data: reset, error: resetErr } = await admin
      .from("listings")
      .update({
        publication_status: "draft",
        commercial_status: "available",
        title: ex.title,
        description: ex.description,
        city: ex.city,
        state: ex.state,
        price_cents: ex.priceCents,
        is_price_on_request: false,
        category_id: CATEGORY_TRATORES,
        listing_type: "machine",
      })
      .eq("id", listingId)
      .select("id, version")
      .single();
    if (resetErr || !reset) throw new Error(resetErr?.message ?? "reset failed");
    version = reset.version;

    const { error: detErr } = await admin.from("machine_details").upsert({
      listing_id: listingId,
      brand_id: ex.brand.id,
      model: ex.model,
      year: ex.year,
      usage_hours: ex.usageHours,
      power_hp: ex.powerHp,
      traction: ex.traction,
      condition: ex.condition,
      extra_specs: ex.extraSpecs,
    });
    if (detErr) throw new Error(detErr.message);

    // Replace photos: delete existing rows (storage orphans ok for local seed).
    await admin.from("listing_photos").delete().eq("listing_id", listingId);
  } else {
    const { data: created, error: createErr } = await admin
      .from("listings")
      .insert({
        listing_type: "machine",
        title: ex.title,
        slug: ex.slug,
        description: ex.description,
        city: ex.city,
        state: ex.state,
        price_cents: ex.priceCents,
        is_price_on_request: false,
        publication_status: "draft",
        commercial_status: "available",
        category_id: CATEGORY_TRATORES,
      })
      .select("id, version")
      .single();
    if (createErr || !created) {
      throw new Error(createErr?.message ?? "listing insert failed");
    }
    listingId = created.id;
    version = created.version;

    const { error: detErr } = await admin.from("machine_details").insert({
      listing_id: listingId,
      brand_id: ex.brand.id,
      model: ex.model,
      year: ex.year,
      usage_hours: ex.usageHours,
      power_hp: ex.powerHp,
      traction: ex.traction,
      condition: ex.condition,
      extra_specs: ex.extraSpecs,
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

  // Refresh version after photo append (may bump version depending on RPC).
  const { data: live } = await admin
    .from("listings")
    .select("id, version")
    .eq("id", listingId)
    .single();
  version = live?.version ?? version;

  if (ex.publication === "published") {
    const published = await publishListingWithMediaGate(listingId, version, {
      supabase: admin,
    });
    if (!published.ok) {
      throw new Error(`${ex.slug} publish: ${published.error.message}`);
    }
    version = published.version;
  }

  const finalPatch = {
    commercial_status: ex.commercial,
  };
  if (ex.publication === "archived") {
    finalPatch.publication_status = "archived";
  } else if (ex.publication === "draft") {
    finalPatch.publication_status = "draft";
  }

  const { error: patchErr } = await admin
    .from("listings")
    .update(finalPatch)
    .eq("id", listingId);
  if (patchErr) throw new Error(patchErr.message);

  const { data: finalRow } = await admin
    .from("listings")
    .select(
      "id, slug, title, publication_status, commercial_status, city, state, price_cents",
    )
    .eq("id", listingId)
    .single();

  return { ...finalRow, photoId: upload.photo.id };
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

  ensureBrandsSql();
  const admin = await signIn(url, anonKey, email, password);

  const results = [];
  for (const ex of EXAMPLES) {
    const row = await upsertListing(admin, ex);
    results.push(row);
    console.log(
      `OK ${row.slug} | ${row.publication_status}/${row.commercial_status} | ${row.city}-${row.state} | R$ ${(row.price_cents / 100).toLocaleString("pt-BR")}`,
    );
  }

  console.log("\nResumo:");
  console.table(
    results.map((r) => ({
      slug: r.slug,
      title: r.title,
      pub: r.publication_status,
      status: r.commercial_status,
      city: r.city,
    })),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
