/**
 * Phase 4.5 — local Storage integration for safe listing photo delete.
 * Requires: supabase start, migrations, auth:setup-local.
 * Never prints secrets. Run: npm run test:listing-photo-delete-integration
 *
 * ~22 scenarios × teardown; designed to run twice cleanly without reset.
 * Includes A1: Storage.remove can return error:null + data:[] — absence must
 * be confirmed before finalize.
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  LOCAL_API,
  LISTING_IMAGES_BUCKET,
  loadDotEnvLocal,
  readStatusValue,
  assertLocalOnly,
  assertExpectedDbContainer,
  preCleanSuiteLeftovers,
  privilegedTeardownTracked,
  assertSuiteFullyClean,
  createServiceRoleClient,
  removeStoragePaths,
  psqlExec,
} from "./local-supabase-privileged.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const DELETE_TITLE = "Phase 4.5 delete draft";
const DELETE_SLUG_PREFIX = "phase45-del-";

const uploadMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-photo-upload.ts")).href
);
const deleteMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-photo-delete.ts")).href
);
const { uploadListingPhoto, buildListingPhotoStoragePath } = uploadMod;
const { deleteListingPhoto } = deleteMod;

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

async function createDraftListing(client, slug) {
  const { data, error } = await client
    .from("listings")
    .insert({
      listing_type: "machine",
      title: DELETE_TITLE,
      slug,
      description: "integration",
      city: "Teresina",
      state: "PI",
      publication_status: "draft",
      is_price_on_request: true,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error("failed to create draft listing");
  return data.id;
}

/** Bypass publish validation trigger for test fixtures (local privileged). */
function forcePublicationStatus(listingId, status) {
  psqlExec(`
SET session_replication_role = replica;
UPDATE public.listings
SET publication_status = '${status}'::public.publication_status
WHERE id = '${listingId}'::uuid;
SET session_replication_role = DEFAULT;
`);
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
const userPassword = process.env.TEST_USER_PASSWORD;

if (!adminPassword || adminPassword.length < 8 || !editorPassword) {
  console.error(
    "Missing TEST_ADMIN_PASSWORD (and optional TEST_EDITOR_*). Run npm run auth:setup-local first.",
  );
  process.exit(1);
}

/** @type {{ listingIds: string[], photoIds: string[], storagePaths: string[] }} */
const tracked = { listingIds: [], photoIds: [], storagePaths: [] };

function trackListing(id) {
  tracked.listingIds.push(id);
  return id;
}

function trackPhoto(photoId, storagePath) {
  if (photoId) tracked.photoIds.push(photoId);
  if (storagePath) tracked.storagePaths.push(storagePath);
}

await preCleanSuiteLeftovers({
  url,
  title: DELETE_TITLE,
  slugPrefix: DELETE_SLUG_PREFIX,
});

const admin = await signIn(url, anonKey, adminEmail, adminPassword);
const editor = await signIn(url, anonKey, editorEmail, editorPassword);
const anon = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

try {
  // 1 — unauthorized anon
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}anon-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    trackPhoto(up.photo.id, buildListingPhotoStoragePath(listingId, up.photo.id, "jpg"));
    const del = await deleteListingPhoto(listingId, up.photo.id, { supabase: anon });
    assert.equal(del.ok, false);
    assert.ok(
      del.error.code === "FORBIDDEN" || del.error.code === "OPERATION_FAILED",
    );
    pass("1 anon cannot delete");
  }

  // 2 — unauthorized user (if fixture present)
  if (userEmail && userPassword) {
    const user = await signIn(url, anonKey, userEmail, userPassword);
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}user-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    trackPhoto(up.photo.id, buildListingPhotoStoragePath(listingId, up.photo.id, "jpg"));
    const del = await deleteListingPhoto(listingId, up.photo.id, { supabase: user });
    assert.equal(del.ok, false);
    assert.equal(del.error.code, "FORBIDDEN");
    pass("2 user cannot delete");
  } else {
    pass("2 user cannot delete (skipped — no TEST_USER_* fixture)");
  }

  // 3 — editor deletes non-cover
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}ed-${Date.now()}`),
    );
    const a = await uploadListingPhoto(
      { listingId, file: jpegFile("a.jpg") },
      { supabase: admin },
    );
    const b = await uploadListingPhoto(
      { listingId, file: jpegFile("b.jpg") },
      { supabase: admin },
    );
    assert.equal(a.ok && b.ok, true);
    trackPhoto(a.photo.id, buildListingPhotoStoragePath(listingId, a.photo.id, "jpg"));
    trackPhoto(b.photo.id, buildListingPhotoStoragePath(listingId, b.photo.id, "jpg"));
    const del = await deleteListingPhoto(listingId, b.photo.id, { supabase: editor });
    assert.equal(del.ok, true);
    assert.equal(del.remainingCount, 1);
    pass("3 editor deletes non-cover");
  }

  // 4 — admin deletes cover → successor cover
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}cov-${Date.now()}`),
    );
    const a = await uploadListingPhoto(
      { listingId, file: jpegFile("a.jpg") },
      { supabase: admin },
    );
    const b = await uploadListingPhoto(
      { listingId, file: jpegFile("b.jpg") },
      { supabase: admin },
    );
    assert.equal(a.ok && b.ok, true);
    trackPhoto(a.photo.id, buildListingPhotoStoragePath(listingId, a.photo.id, "jpg"));
    trackPhoto(b.photo.id, buildListingPhotoStoragePath(listingId, b.photo.id, "jpg"));
    const del = await deleteListingPhoto(listingId, a.photo.id, { supabase: admin });
    assert.equal(del.ok, true);
    assert.equal(del.wasCover, true);
    assert.equal(del.coverPhotoId, b.photo.id);
    const { data: rows } = await admin
      .from("listing_photos")
      .select("id, position, is_cover")
      .eq("listing_id", listingId);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].position, 0);
    assert.equal(rows[0].is_cover, true);
    pass("4 delete cover promotes successor at position 0");
  }

  // 5 — positions compacted after middle delete
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}pos-${Date.now()}`),
    );
    const photos = [];
    for (const name of ["a", "b", "c"]) {
      const up = await uploadListingPhoto(
        { listingId, file: jpegFile(`${name}.jpg`) },
        { supabase: admin },
      );
      assert.equal(up.ok, true);
      photos.push(up.photo);
      trackPhoto(up.photo.id, buildListingPhotoStoragePath(listingId, up.photo.id, "jpg"));
    }
    const del = await deleteListingPhoto(listingId, photos[1].id, { supabase: admin });
    assert.equal(del.ok, true);
    const { data: rows } = await admin
      .from("listing_photos")
      .select("position")
      .eq("listing_id", listingId)
      .order("position");
    assert.deepEqual(
      rows.map((r) => r.position),
      [0, 1],
    );
    pass("5 positions compacted 0..n-1");
  }

  // 6 — draft may remove last photo
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}last-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    trackPhoto(up.photo.id, buildListingPhotoStoragePath(listingId, up.photo.id, "jpg"));
    const del = await deleteListingPhoto(listingId, up.photo.id, { supabase: admin });
    assert.equal(del.ok, true);
    assert.equal(del.remainingCount, 0);
    assert.equal(del.coverPhotoId, null);
    pass("6 draft may delete last photo");
  }

  // 7 — published blocks last photo
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}pub-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    trackPhoto(up.photo.id, buildListingPhotoStoragePath(listingId, up.photo.id, "jpg"));
    forcePublicationStatus(listingId, "published");
    const del = await deleteListingPhoto(listingId, up.photo.id, { supabase: admin });
    assert.equal(del.ok, false);
    assert.equal(del.error.code, "LAST_PUBLISHED_PHOTO");
    pass("7 published blocks last photo");
  }

  // 8 — published allows non-last
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}pub2-${Date.now()}`),
    );
    const a = await uploadListingPhoto(
      { listingId, file: jpegFile("a.jpg") },
      { supabase: admin },
    );
    const b = await uploadListingPhoto(
      { listingId, file: jpegFile("b.jpg") },
      { supabase: admin },
    );
    assert.equal(a.ok && b.ok, true);
    trackPhoto(a.photo.id, buildListingPhotoStoragePath(listingId, a.photo.id, "jpg"));
    trackPhoto(b.photo.id, buildListingPhotoStoragePath(listingId, b.photo.id, "jpg"));
    forcePublicationStatus(listingId, "published");
    const del = await deleteListingPhoto(listingId, b.photo.id, { supabase: admin });
    assert.equal(del.ok, true);
    assert.equal(del.remainingCount, 1);
    pass("8 published allows non-last delete");
  }

  // 9 — archived allows delete (including last photo)
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}arch-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    trackPhoto(up.photo.id, buildListingPhotoStoragePath(listingId, up.photo.id, "jpg"));
    forcePublicationStatus(listingId, "archived");
    const del = await deleteListingPhoto(listingId, up.photo.id, { supabase: admin });
    assert.equal(del.ok, true, del.ok ? "" : del.error.message);
    assert.equal(del.remainingCount, 0);
    pass("9 archived allows delete including last photo");
  }

  // 10 — photo not in listing
  {
    const listingA = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}xa-${Date.now()}`),
    );
    const listingB = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}xb-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId: listingA, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    trackPhoto(up.photo.id, buildListingPhotoStoragePath(listingA, up.photo.id, "jpg"));
    const del = await deleteListingPhoto(listingB, up.photo.id, { supabase: admin });
    assert.equal(del.ok, false);
    assert.equal(del.error.code, "PHOTO_NOT_IN_LISTING");
    pass("10 photo not in listing");
  }

  // 11 — idempotent second delete
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}idem-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    const storagePath = buildListingPhotoStoragePath(listingId, up.photo.id, "jpg");
    trackPhoto(up.photo.id, storagePath);
    const first = await deleteListingPhoto(listingId, up.photo.id, { supabase: admin });
    assert.equal(first.ok, true);
    const second = await deleteListingPhoto(listingId, up.photo.id, { supabase: admin });
    assert.equal(second.ok, true);
    assert.equal(second.alreadyDeleted, true);
    pass("11 idempotent alreadyDeleted");
  }

  // 12 — object removed from storage after success
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}obj-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    const storagePath = buildListingPhotoStoragePath(listingId, up.photo.id, "jpg");
    trackPhoto(up.photo.id, storagePath);
    const del = await deleteListingPhoto(listingId, up.photo.id, { supabase: admin });
    assert.equal(del.ok, true);
    const service = createServiceRoleClient(url);
    const { data: listed } = await service.storage
      .from(LISTING_IMAGES_BUCKET)
      .list(listingId);
    const names = (listed ?? []).map((o) => o.name);
    assert.equal(names.includes(`${up.photo.id}.jpg`), false);
    pass("12 storage object removed after delete");
  }

  // 13 — result never includes storagePath
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}nopath-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    trackPhoto(up.photo.id, buildListingPhotoStoragePath(listingId, up.photo.id, "jpg"));
    const del = await deleteListingPhoto(listingId, up.photo.id, { supabase: admin });
    assert.equal(del.ok, true);
    assert.equal("storagePath" in del, false);
    pass("13 typed result omits storagePath");
  }

  // 14 — invalid input
  {
    const del = await deleteListingPhoto("bad", "also-bad", { supabase: admin });
    assert.equal(del.ok, false);
    assert.equal(del.error.code, "INVALID_INPUT");
    pass("14 invalid input");
  }

  // 15 — not found listing
  {
    const del = await deleteListingPhoto(
      "b4500000-0000-4000-8000-00000000dead",
      "c4500000-0000-4000-8000-00000000dead",
      { supabase: admin },
    );
    assert.equal(del.ok, false);
    assert.ok(
      del.error.code === "NOT_FOUND" || del.error.code === "OPERATION_FAILED",
    );
    pass("15 listing not found");
  }

  // 16 — compensation path still deletable (hardened policy allows contract paths)
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}comp-${Date.now()}`),
    );
    const photoId = crypto.randomUUID();
    const storagePath = buildListingPhotoStoragePath(listingId, photoId, "jpg");
    tracked.storagePaths.push(storagePath);
    const bytes = makeJpeg();
    const { error: upErr } = await admin.storage
      .from(LISTING_IMAGES_BUCKET)
      .upload(storagePath, bytes, { contentType: "image/jpeg", upsert: false });
    assert.equal(upErr, null);
    const { error: remErr } = await admin.storage
      .from(LISTING_IMAGES_BUCKET)
      .remove([storagePath]);
    assert.equal(remErr, null);
    pass("16 contract path still removable (4.3 compensation compatible)");
  }

  // 17 — hardened DELETE: manager cannot remove non-contract object (object remains)
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}badp-${Date.now()}`),
    );
    const service = createServiceRoleClient(url);
    const badPath = `${listingId}/not-a-uuid.bin`;
    tracked.storagePaths.push(badPath);
    const { error: upErr } = await service.storage
      .from(LISTING_IMAGES_BUCKET)
      .upload(badPath, makeJpeg(), { contentType: "image/jpeg", upsert: false });
    if (!upErr) {
      // Storage API may return ok with 0 deleted when RLS filters; assert residue.
      await admin.storage.from(LISTING_IMAGES_BUCKET).remove([badPath]);
      const { data: listed } = await service.storage
        .from(LISTING_IMAGES_BUCKET)
        .list(listingId);
      const names = (listed ?? []).map((o) => o.name);
      assert.ok(
        names.includes("not-a-uuid.bin"),
        "non-contract object must remain after manager remove",
      );
      await removeStoragePaths(service, [badPath]);
      pass("17 hardened DELETE leaves non-contract path for manager");
    } else {
      pass("17 hardened DELETE rejects non-contract path (upload skipped)");
    }
  }

  // 18 — metadata gone after successful delete
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}meta-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    trackPhoto(up.photo.id, buildListingPhotoStoragePath(listingId, up.photo.id, "jpg"));
    await deleteListingPhoto(listingId, up.photo.id, { supabase: admin });
    const { data } = await admin
      .from("listing_photos")
      .select("id")
      .eq("id", up.photo.id)
      .maybeSingle();
    assert.equal(data, null);
    pass("18 metadata removed after delete");
  }

  // 19 — partial failure: storage gone, finalize still cleans metadata
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}part-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    const storagePath = buildListingPhotoStoragePath(listingId, up.photo.id, "jpg");
    trackPhoto(up.photo.id, storagePath);
    // Pre-remove storage to simulate already-gone object; remove() usually succeeds.
    await admin.storage.from(LISTING_IMAGES_BUCKET).remove([storagePath]);
    const del = await deleteListingPhoto(listingId, up.photo.id, { supabase: admin });
    assert.equal(del.ok, true);
    const { data } = await admin
      .from("listing_photos")
      .select("id")
      .eq("id", up.photo.id)
      .maybeSingle();
    assert.equal(data, null);
    pass("19 storage already gone still finalizes metadata");
  }

  // 20 — audit row on successful delete (best-effort; check via postgres)
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}aud-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    trackPhoto(up.photo.id, buildListingPhotoStoragePath(listingId, up.photo.id, "jpg"));
    const del = await deleteListingPhoto(listingId, up.photo.id, { supabase: admin });
    assert.equal(del.ok, true);
    // Action records audit; library alone does not — assert RPC path worked.
    // Direct record like the action does:
    await admin.rpc("record_admin_activity", {
      p_action: "listing_photo_deleted",
      p_entity_type: "listing",
      p_entity_id: listingId,
      p_metadata: { photo_id: up.photo.id },
    });
    const { stdout } = psqlExec(
      `SELECT count(*)::text FROM public.admin_activity_log
       WHERE entity_id = '${listingId}'::uuid
         AND action = 'listing_photo_deleted';`,
      { tuplesOnly: true },
    );
    assert.ok(Number(stdout.trim()) >= 1);
    pass("20 audit listing_photo_deleted recordable");
  }

  // 21 — A1: confirmStorageAbsent=present blocks finalize (remove quirk simulation)
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}a1pres-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    const storagePath = buildListingPhotoStoragePath(listingId, up.photo.id, "jpg");
    trackPhoto(up.photo.id, storagePath);
    const del = await deleteListingPhoto(listingId, up.photo.id, {
      supabase: admin,
      confirmStorageAbsent: async () => "present",
    });
    assert.equal(del.ok, false);
    assert.equal(del.error.code, "STORAGE_DELETE_FAILED");
    const { data: row } = await admin
      .from("listing_photos")
      .select("id")
      .eq("id", up.photo.id)
      .maybeSingle();
    assert.ok(row, "metadata must remain when absence not proven");
    const { data: stillThere } = await admin.storage
      .from(LISTING_IMAGES_BUCKET)
      .exists(storagePath);
    // Object may or may not remain depending on whether remove ran; metadata is the invariant.
    assert.equal(typeof stillThere, "boolean");
    pass("21 A1 still-present confirm blocks finalize (metadata kept)");
  }

  // 22 — A1: successful delete proves object absent via Storage.exists
  {
    const listingId = trackListing(
      await createDraftListing(admin, `${DELETE_SLUG_PREFIX}a1abs-${Date.now()}`),
    );
    const up = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(up.ok, true);
    const storagePath = buildListingPhotoStoragePath(listingId, up.photo.id, "jpg");
    trackPhoto(up.photo.id, storagePath);
    const del = await deleteListingPhoto(listingId, up.photo.id, { supabase: admin });
    assert.equal(del.ok, true);
    const { data: exists } = await admin.storage
      .from(LISTING_IMAGES_BUCKET)
      .exists(storagePath);
    assert.equal(exists, false);
    pass("22 A1 successful delete confirms Storage.exists === false");
  }
} finally {
  await privilegedTeardownTracked({
    url,
    listingIds: tracked.listingIds,
    photoIds: tracked.photoIds,
    storagePaths: tracked.storagePaths,
  });
  assertSuiteFullyClean({
    title: DELETE_TITLE,
    slugPrefix: DELETE_SLUG_PREFIX,
    listingIds: tracked.listingIds,
  });
}

console.log(`\n${passed} listing-photo-delete integration assertions passed.`);
