/**
 * Phase 4.6 — local integration for publication media gate.
 * Requires: supabase start, migrations, auth:setup-local.
 * Never prints secrets. Run: npm run test:listing-publication-media-gate-integration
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
  psqlExec,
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

let passed = 0;
function pass(name) {
  passed += 1;
  console.log(`PASS ${name}`);
}

function u16be(n) {
  return [(n >> 8) & 0xff, n & 0xff];
}

function makeJpeg(width = 400, height = 300) {
  return Uint8Array.from([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, ...u16be(height), ...u16be(width),
    0x01, 0x01, 0x11, 0x00, 0xff, 0xd9,
  ]);
}

function jpegFile(name = "photo.jpg") {
  return new File([makeJpeg()], name, { type: "image/jpeg" });
}

async function signIn(url, anonKey, email, password) {
  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    throw new Error(`sign-in failed for role fixture (${email.split("@")[0]})`);
  }
  return client;
}

async function createCompleteDraft(client, slug) {
  const { data, error } = await client
    .from("listings")
    .insert({
      listing_type: "machine",
      title: GATE_TITLE,
      slug,
      description: "integration complete draft",
      city: "Teresina",
      state: "PI",
      publication_status: "draft",
      is_price_on_request: true,
      category_id: "11111111-1111-1111-1111-111111111101",
    })
    .select("id, version")
    .single();
  if (error || !data) throw new Error("failed to create draft listing");
  const { error: detailError } = await client.from("machine_details").insert({
    listing_id: data.id,
    brand_id: "22222222-2222-2222-2222-222222222201",
    model: "GATE-46",
    year: 2020,
    traction: "4x4",
    condition: "used",
  });
  if (detailError) throw new Error("failed to create machine details");
  return data;
}

async function publicationStatus(client, listingId) {
  const { data } = await client
    .from("listings")
    .select("publication_status, version")
    .eq("id", listingId)
    .single();
  return data;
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
const userEmail = process.env.TEST_USER_EMAIL;
const userPassword = process.env.TEST_USER_PASSWORD || process.env.TEST_ADMIN_PASSWORD;
if (!userEmail) {
  console.error("Missing TEST_USER_EMAIL. Run npm run auth:setup-local first.");
  process.exit(1);
}

if (!adminPassword || adminPassword.length < 8) {
  console.error("Missing TEST_ADMIN_PASSWORD. Run npm run auth:setup-local first.");
  process.exit(1);
}

await preCleanSuiteLeftovers({
  url,
  title: GATE_TITLE,
  slugPrefix: GATE_SLUG_PREFIX,
});

/** @type {{ listingIds: string[], photoIds: string[], storagePaths: string[] }} */
const tracked = { listingIds: [], photoIds: [], storagePaths: [] };
let runError = null;

try {
  const admin = await signIn(url, anonKey, adminEmail, adminPassword);
  const editor = await signIn(url, anonKey, editorEmail, editorPassword);
  const user = await signIn(url, anonKey, userEmail, userPassword);
  const anon = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1–4: draft without photo → PHOTO_REQUIRED, stays draft
  {
    const slug = `${GATE_SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
    const listing = await createCompleteDraft(admin, slug);
    tracked.listingIds.push(listing.id);
    const result = await publishListingWithMediaGate(listing.id, listing.version, {
      supabase: admin,
      confirmStorageCover: false,
    });
    assert.equal(result.ok, false);
    assert.equal(result.error.code, "PHOTO_REQUIRED");
    const status = await publicationStatus(admin, listing.id);
    assert.equal(status.publication_status, "draft");
    pass("1-4 empty draft blocked PHOTO_REQUIRED stays draft");
  }

  // 5–11: upload → publish → last photo blocked
  {
    const slug = `${GATE_SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
    const listing = await createCompleteDraft(editor, slug);
    tracked.listingIds.push(listing.id);
    const uploaded = await uploadListingPhoto({ listingId: listing.id, file: jpegFile() }, { supabase: editor });
    assert.equal(uploaded.ok, true);
    tracked.photoIds.push(uploaded.photo.id);
    tracked.storagePaths.push(
      `${listing.id}/${uploaded.photo.id}.jpg`.replace(
        uploaded.photo.id,
        // path comes from server; track via select
        uploaded.photo.id,
      ),
    );
    const { data: photoRow } = await editor
      .from("listing_photos")
      .select("id, storage_path, is_cover")
      .eq("listing_id", listing.id)
      .single();
    assert.equal(photoRow.is_cover, true);
    tracked.storagePaths.push(photoRow.storage_path);

    const before = await publicationStatus(editor, listing.id);
    const published = await publishListingWithMediaGate(listing.id, before.version, {
      supabase: editor,
    });
    assert.equal(published.ok, true);
    const after = await publicationStatus(editor, listing.id);
    assert.equal(after.publication_status, "published");
    pass("5-8 upload + cover + publish succeeds");

    const { data: catalog } = await anon
      .from("listings")
      .select("id")
      .eq("id", listing.id)
      .eq("publication_status", "published");
    assert.equal((catalog ?? []).length, 1);
    pass("9 published visible in public catalog query");

    const del = await deleteListingPhoto(listing.id, photoRow.id, {
      supabase: editor,
    });
    assert.equal(del.ok, false);
    assert.equal(del.error.code, "LAST_PUBLISHED_PHOTO");
    pass("10-11 last published photo delete blocked");
  }

  // 12–16: unpublish → delete last → publish blocked again
  {
    const slug = `${GATE_SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
    const listing = await createCompleteDraft(admin, slug);
    tracked.listingIds.push(listing.id);
    const uploaded = await uploadListingPhoto({ listingId: listing.id, file: jpegFile("b.jpg") }, { supabase: admin });
    assert.equal(uploaded.ok, true);
    tracked.photoIds.push(uploaded.photo.id);
    const { data: photoRow } = await admin
      .from("listing_photos")
      .select("id, storage_path")
      .eq("listing_id", listing.id)
      .single();
    tracked.storagePaths.push(photoRow.storage_path);

    let st = await publicationStatus(admin, listing.id);
    const pub = await publishListingWithMediaGate(listing.id, st.version, {
      supabase: admin,
    });
    assert.equal(pub.ok, true);

    st = await publicationStatus(admin, listing.id);
    const { data: unpub, error: unpubErr } = await admin
      .from("listings")
      .update({ publication_status: "draft" })
      .eq("id", listing.id)
      .eq("version", st.version)
      .select("version")
      .single();
    assert.equal(unpubErr, null);
    assert.ok(unpub);

    const del = await deleteListingPhoto(listing.id, photoRow.id, {
      supabase: admin,
    });
    assert.equal(del.ok, true);
    st = await publicationStatus(admin, listing.id);
    const again = await publishListingWithMediaGate(listing.id, st.version, {
      supabase: admin,
      confirmStorageCover: false,
    });
    assert.equal(again.ok, false);
    assert.equal(again.error.code, "PHOTO_REQUIRED");
    pass("12-16 unpublish → delete last → PHOTO_REQUIRED again");
  }

  // 17–18: orphan metadata (row without Storage) blocked by Storage check
  {
    const slug = `${GATE_SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
    const listing = await createCompleteDraft(admin, slug);
    tracked.listingIds.push(listing.id);
    const photoId = crypto.randomUUID();
    const storagePath = `${listing.id}/${photoId}.jpg`;
    tracked.photoIds.push(photoId);
    tracked.storagePaths.push(storagePath);
    const { error: metaErr } = await admin.from("listing_photos").insert({
      id: photoId,
      listing_id: listing.id,
      storage_path: storagePath,
      position: 0,
      is_cover: true,
    });
    assert.equal(metaErr, null);
    const st = await publicationStatus(admin, listing.id);
    const result = await publishListingWithMediaGate(listing.id, st.version, {
      supabase: admin,
      confirmStorageCover: true,
    });
    assert.equal(result.ok, false);
    assert.equal(result.error.code, "STORAGE_OBJECT_MISSING");
    const after = await publicationStatus(admin, listing.id);
    assert.equal(after.publication_status, "draft");
    pass("17-18 orphan metadata blocked STORAGE_OBJECT_MISSING");
  }

  // 19: archived blocked
  {
    const slug = `${GATE_SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
    const listing = await createCompleteDraft(admin, slug);
    tracked.listingIds.push(listing.id);
    const uploaded = await uploadListingPhoto({ listingId: listing.id, file: jpegFile("arch.jpg") }, { supabase: admin });
    assert.equal(uploaded.ok, true);
    tracked.photoIds.push(uploaded.photo.id);
    const { data: photoRow } = await admin
      .from("listing_photos")
      .select("storage_path")
      .eq("listing_id", listing.id)
      .single();
    tracked.storagePaths.push(photoRow.storage_path);
    psqlExec(`
SET session_replication_role = replica;
UPDATE public.listings
SET publication_status = 'archived'::public.publication_status
WHERE id = '${listing.id}'::uuid;
SET session_replication_role = DEFAULT;
`);
    const st = await publicationStatus(admin, listing.id);
    const result = await publishListingWithMediaGate(listing.id, st.version, {
      supabase: admin,
    });
    assert.equal(result.ok, false);
    assert.equal(result.error.code, "LISTING_ARCHIVED");
    pass("19 archived blocked");
  }

  // 20–21: user + anon forbidden
  {
    const slug = `${GATE_SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
    const listing = await createCompleteDraft(admin, slug);
    tracked.listingIds.push(listing.id);
    const uploaded = await uploadListingPhoto({ listingId: listing.id, file: jpegFile("auth.jpg") }, { supabase: admin });
    assert.equal(uploaded.ok, true);
    tracked.photoIds.push(uploaded.photo.id);
    const { data: photoRow } = await admin
      .from("listing_photos")
      .select("storage_path")
      .eq("listing_id", listing.id)
      .single();
    tracked.storagePaths.push(photoRow.storage_path);
    const st = await publicationStatus(admin, listing.id);

    const userResult = await publishListingWithMediaGate(listing.id, st.version, {
      supabase: user,
      confirmStorageCover: false,
    });
    assert.equal(userResult.ok, false);
    assert.equal(userResult.error.code, "FORBIDDEN");

    const anonResult = await publishListingWithMediaGate(listing.id, st.version, {
      supabase: anon,
      confirmStorageCover: false,
    });
    assert.equal(anonResult.ok, false);
    assert.equal(anonResult.error.code, "FORBIDDEN");
    pass("20-21 common user and anon forbidden");
  }

  // 22: version conflict
  {
    const slug = `${GATE_SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
    const listing = await createCompleteDraft(admin, slug);
    tracked.listingIds.push(listing.id);
    const uploaded = await uploadListingPhoto({ listingId: listing.id, file: jpegFile("ver.jpg") }, { supabase: admin });
    assert.equal(uploaded.ok, true);
    tracked.photoIds.push(uploaded.photo.id);
    const { data: photoRow } = await admin
      .from("listing_photos")
      .select("storage_path")
      .eq("listing_id", listing.id)
      .single();
    tracked.storagePaths.push(photoRow.storage_path);
    const result = await publishListingWithMediaGate(listing.id, 999, {
      supabase: admin,
    });
    assert.equal(result.ok, false);
    assert.equal(result.error.code, "VERSION_CONFLICT");
    pass("22 version conflict");
  }

  // Soft field validation probes (A1): title / price → VALIDATION, not OPERATION_FAILED
  {
    const slug = `${GATE_SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
    const listing = await createCompleteDraft(admin, slug);
    tracked.listingIds.push(listing.id);
    const uploaded = await uploadListingPhoto(
      { listingId: listing.id, file: jpegFile("soft-title.jpg") },
      { supabase: admin },
    );
    assert.equal(uploaded.ok, true);
    tracked.photoIds.push(uploaded.photo.id);
    const { data: photoRow } = await admin
      .from("listing_photos")
      .select("storage_path")
      .eq("listing_id", listing.id)
      .single();
    tracked.storagePaths.push(photoRow.storage_path);

    const { error: titleErr } = await admin
      .from("listings")
      .update({ title: "" })
      .eq("id", listing.id);
    assert.equal(titleErr, null);
    let st = await publicationStatus(admin, listing.id);
    const titleResult = await publishListingWithMediaGate(listing.id, st.version, {
      supabase: admin,
      confirmStorageCover: false,
    });
    assert.equal(titleResult.ok, false);
    assert.equal(titleResult.error.code, "VALIDATION");
    assert.notEqual(titleResult.error.code, "OPERATION_FAILED");
    st = await publicationStatus(admin, listing.id);
    assert.equal(st.publication_status, "draft");
    pass("soft validation empty title → VALIDATION stays draft");

    const { error: restoreTitleErr } = await admin
      .from("listings")
      .update({
        title: GATE_TITLE,
        is_price_on_request: false,
        price_cents: null,
      })
      .eq("id", listing.id);
    assert.equal(restoreTitleErr, null);
    st = await publicationStatus(admin, listing.id);
    const priceResult = await publishListingWithMediaGate(listing.id, st.version, {
      supabase: admin,
      confirmStorageCover: false,
    });
    assert.equal(priceResult.ok, false);
    assert.equal(priceResult.error.code, "VALIDATION");
    assert.notEqual(priceResult.error.code, "OPERATION_FAILED");
    st = await publicationStatus(admin, listing.id);
    assert.equal(st.publication_status, "draft");
    pass("soft validation missing price → VALIDATION stays draft");
  }

  // Bypass probe: editor direct update without photo
  {
    const slug = `${GATE_SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
    const listing = await createCompleteDraft(editor, slug);
    tracked.listingIds.push(listing.id);
    const { error } = await editor
      .from("listings")
      .update({ publication_status: "published" })
      .eq("id", listing.id);
    assert.ok(error, "direct update must fail");
    const st = await publicationStatus(editor, listing.id);
    assert.equal(st.publication_status, "draft");
    pass("bypass direct UPDATE without photo denied");
  }

  // Preserve DEMO seed inventory (report)
  {
    const notice = psqlExec(
      `SELECT count(*)::text FROM public.listings l
       WHERE l.publication_status = 'published'
         AND NOT public.listing_has_valid_photo(l.id);`,
      { tuplesOnly: true },
    );
    const count = Number((notice.stdout || "").trim());
    assert.ok(Number.isFinite(count));
    // Seed DEMO implemento may remain; must not be auto-unpublished.
    pass(`legacy inventory reported (${count} published without valid photo)`);
  }
} catch (error) {
  runError = error;
} finally {
  try {
    await privilegedTeardownTracked({ url, ...tracked });
    await assertSuiteFullyClean({
      url,
      title: GATE_TITLE,
      slugPrefix: GATE_SLUG_PREFIX,
    });
  } catch (cleanupError) {
    runError = runError ?? cleanupError;
  }
}

if (runError) {
  console.error(runError);
  process.exit(1);
}

console.log(`listing-publication-media-gate integration: ${passed} passed`);
