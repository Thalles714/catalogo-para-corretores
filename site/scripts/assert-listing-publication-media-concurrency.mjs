/**
 * Phase 4.6 — concurrency: publish vs delete last photo.
 * Allowed outcomes: publish wins (delete fails) OR delete wins (publish PHOTO_REQUIRED).
 * Forbidden: published with zero photos.
 *
 * Run: npm run test:listing-publication-media-concurrency
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  LOCAL_API,
  GATE_TITLE,
  GATE_SLUG_PREFIX,
  loadDotEnvLocal,
  readStatusValue,
  assertLocalOnly,
  assertExpectedDbContainer,
  preCleanSuiteLeftovers,
  privilegedTeardownTracked,
  assertSuiteFullyClean,
} from "./local-supabase-privileged.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const uploadMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-photo-upload.ts")).href
);
const deleteMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-photo-delete.ts")).href
);
const publishMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-publication.ts")).href
);
const { uploadListingPhoto } = uploadMod;
const { deleteListingPhoto } = deleteMod;
const { publishListingWithMediaGate } = publishMod;

const CONC_TITLE = `${GATE_TITLE} concurrency`;
const CONC_PREFIX = `${GATE_SLUG_PREFIX}conc-`;

function u16be(n) {
  return [(n >> 8) & 0xff, n & 0xff];
}

function makeJpeg(width = 400, height = 300) {
  return Uint8Array.from([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, ...u16be(height), ...u16be(width),
    0x01, 0x01, 0x11, 0x00, 0xff, 0xd9,
  ]);
}

async function signIn(url, anonKey, email, password) {
  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error("sign-in failed");
  return client;
}

loadDotEnvLocal();
const url = assertLocalOnly(
  (process.env.PIAUI_LOCAL_SUPABASE_URL || LOCAL_API).replace(/\/$/, ""),
);
assertExpectedDbContainer();
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || readStatusValue("ANON_KEY");
const adminEmail = process.env.TEST_ADMIN_EMAIL || "demo@exemplo.local";
const adminPassword = process.env.TEST_ADMIN_PASSWORD;
const editorEmail = process.env.TEST_EDITOR_EMAIL || "editor@piaui.local";
const editorPassword =
  process.env.TEST_EDITOR_PASSWORD || process.env.TEST_ADMIN_PASSWORD;
if (!adminPassword) {
  console.error("Missing TEST_ADMIN_PASSWORD");
  process.exit(1);
}

await preCleanSuiteLeftovers({
  url,
  title: CONC_TITLE,
  slugPrefix: CONC_PREFIX,
});

const sessionA = await signIn(url, anonKey, adminEmail, adminPassword);
const sessionB = await signIn(url, anonKey, editorEmail, editorPassword);

/** @type {{ listingIds: string[], photoIds: string[], storagePaths: string[] }} */
const tracked = { listingIds: [], photoIds: [], storagePaths: [] };
let runError = null;
let passed = 0;

try {
  // --- Publish vs delete last photo ---
  {
    const slug = `${CONC_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
    const { data: listing, error } = await sessionA
      .from("listings")
      .insert({
        listing_type: "machine",
        title: CONC_TITLE,
        slug,
        description: "concurrency",
        city: "Teresina",
        state: "PI",
        publication_status: "draft",
        is_price_on_request: true,
        category_id: "11111111-1111-1111-1111-111111111101",
      })
      .select("id, version")
      .single();
    if (error || !listing) throw new Error("create listing failed");
    tracked.listingIds.push(listing.id);
    await sessionA.from("machine_details").insert({
      listing_id: listing.id,
      brand_id: "22222222-2222-2222-2222-222222222201",
      model: "CONC",
      year: 2020,
      traction: "4x4",
      condition: "used",
    });

    const uploaded = await uploadListingPhoto({ listingId: listing.id, file: new File([makeJpeg()], "c.jpg", { type: "image/jpeg" }) }, { supabase: sessionA });
    assert.equal(uploaded.ok, true);
    tracked.photoIds.push(uploaded.photo.id);
    const { data: photoRow } = await sessionA
      .from("listing_photos")
      .select("id, storage_path")
      .eq("listing_id", listing.id)
      .single();
    tracked.storagePaths.push(photoRow.storage_path);

    const { data: fresh } = await sessionA
      .from("listings")
      .select("version")
      .eq("id", listing.id)
      .single();

    const [pubSettled, delSettled] = await Promise.allSettled([
      publishListingWithMediaGate(listing.id, fresh.version, {
        supabase: sessionA,
      }),
      deleteListingPhoto(listing.id, photoRow.id, { supabase: sessionB }),
    ]);

    const pub =
      pubSettled.status === "fulfilled" ? pubSettled.value : { ok: false };
    const del =
      delSettled.status === "fulfilled" ? delSettled.value : { ok: false };

    const { data: finalListing } = await sessionA
      .from("listings")
      .select("publication_status")
      .eq("id", listing.id)
      .single();
    const { count } = await sessionA
      .from("listing_photos")
      .select("id", { count: "exact", head: true })
      .eq("listing_id", listing.id);

    const photoCount = count ?? 0;
    const forbidden =
      finalListing.publication_status === "published" && photoCount === 0;
    assert.equal(forbidden, false, "must never be published with zero photos");

    if (pub.ok) {
      assert.equal(finalListing.publication_status, "published");
      assert.equal(photoCount, 1);
      assert.equal(del.ok, false);
    } else {
      assert.equal(finalListing.publication_status, "draft");
      assert.ok(
        pub.error?.code === "PHOTO_REQUIRED" ||
          pub.error?.code === "VERSION_CONFLICT" ||
          pub.error?.code === "MEDIA_INCONSISTENT" ||
          pub.error?.code === "STORAGE_OBJECT_MISSING" ||
          del.ok === true,
      );
      if (del.ok) assert.equal(photoCount, 0);
    }
    passed += 1;
    console.log("PASS publish vs delete never published-with-zero-photos");
  }

  // --- Publish vs upload (empty draft): first publish may fail; after upload retry works ---
  {
    const slug = `${CONC_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
    const { data: listing } = await sessionA
      .from("listings")
      .insert({
        listing_type: "machine",
        title: CONC_TITLE,
        slug,
        description: "concurrency upload",
        city: "Teresina",
        state: "PI",
        publication_status: "draft",
        is_price_on_request: true,
        category_id: "11111111-1111-1111-1111-111111111101",
      })
      .select("id, version")
      .single();
    tracked.listingIds.push(listing.id);
    await sessionA.from("machine_details").insert({
      listing_id: listing.id,
      brand_id: "22222222-2222-2222-2222-222222222201",
      model: "CONC2",
      year: 2021,
      traction: "4x4",
      condition: "used",
    });

    const [pubSettled, upSettled] = await Promise.allSettled([
      publishListingWithMediaGate(listing.id, listing.version, {
        supabase: sessionA,
        confirmStorageCover: false,
      }),
      uploadListingPhoto({ listingId: listing.id, file: new File([makeJpeg()], "u.jpg", { type: "image/jpeg" }) }, { supabase: sessionB }),
    ]);

    const pub = pubSettled.status === "fulfilled" ? pubSettled.value : null;
    const up = upSettled.status === "fulfilled" ? upSettled.value : null;
    if (up?.ok) {
      tracked.photoIds.push(up.photo.id);
      const { data: photoRow } = await sessionA
        .from("listing_photos")
        .select("storage_path")
        .eq("listing_id", listing.id)
        .maybeSingle();
      if (photoRow?.storage_path) tracked.storagePaths.push(photoRow.storage_path);
    }

    // First publish may fail if it raced before upload finalize — that is OK.
    if (!pub?.ok) {
      assert.equal(pub?.error?.code, "PHOTO_REQUIRED");
    }

    const { data: fresh } = await sessionA
      .from("listings")
      .select("version, publication_status")
      .eq("id", listing.id)
      .single();

    if (fresh.publication_status !== "published") {
      assert.equal(up?.ok, true);
      const retry = await publishListingWithMediaGate(listing.id, fresh.version, {
        supabase: sessionA,
      });
      assert.equal(retry.ok, true);
    }
    passed += 1;
    console.log("PASS publish vs upload: retry succeeds after upload");
  }
} catch (error) {
  runError = error;
} finally {
  try {
    await privilegedTeardownTracked({ url, ...tracked });
    await assertSuiteFullyClean({
      url,
      title: CONC_TITLE,
      slugPrefix: CONC_PREFIX,
    });
  } catch (cleanupError) {
    runError = runError ?? cleanupError;
  }
}

if (runError) {
  console.error(runError);
  process.exit(1);
}

console.log(`listing-publication-media-concurrency: ${passed} passed`);
