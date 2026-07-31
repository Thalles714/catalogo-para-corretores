/**
 * Phase 4.4 — local integration: upload → gallery → cover → reorder → signed URL.
 * Requires local Supabase + auth fixtures. Never prints secrets.
 * Run: npm run test:listing-photo-gallery-integration
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  LOCAL_API,
  GALLERY_TITLE,
  GALLERY_SLUG_PREFIX,
  LISTING_IMAGES_BUCKET,
  loadDotEnvLocal,
  readStatusValue,
  assertLocalOnly,
  assertExpectedDbContainer,
  privilegedTeardownTracked,
  countSuiteListings,
  createServiceRoleClient,
  listStorageUnderListing,
  findSuiteLeftoverListingIds,
  psqlExec,
} from "./local-supabase-privileged.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const uploadMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-photo-upload.ts")).href
);
const galleryMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-photo-gallery.ts")).href
);
const { uploadListingPhoto } = uploadMod;
const {
  loadAdminListingGallery,
  setListingPhotoCover,
  reorderListingPhotos,
  ADMIN_LISTING_PHOTO_SIGNED_TTL_SEC,
} = galleryMod;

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
      title: GALLERY_TITLE,
      slug,
      description: "gallery integration",
      city: "Teresina",
      state: "PI",
      publication_status: "draft",
    })
    .select("id")
    .single();
  if (error || !data) throw new Error("failed to create draft listing");
  return data.id;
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

function trackPhoto(photoId, listingId, extension = "jpg") {
  tracked.photoIds.push(photoId);
  tracked.storagePaths.push(`${listingId}/${photoId}.${extension}`);
}

const listingsBefore = countSuiteListings({
  title: GALLERY_TITLE,
  slugPrefix: GALLERY_SLUG_PREFIX,
});

// Pre-clean suite leftovers without requiring Block 3 "Original" fixture
// (seed demos are the preservation sentinel on a fresh reset).
{
  const leftoverIds = findSuiteLeftoverListingIds({
    title: GALLERY_TITLE,
    slugPrefix: GALLERY_SLUG_PREFIX,
  });
  if (leftoverIds.length) {
    await privilegedTeardownTracked({
      url,
      listingIds: leftoverIds,
    });
  }
  if (listingsBefore > 0) {
    console.log(`pre-cleaned ${listingsBefore} leftover gallery suite listing(s)`);
  }
}

const demoCountBefore = Number(
  psqlExec(
    `SELECT count(*)::text FROM public.listings WHERE title LIKE '[DEMO]%';`,
    { tuplesOnly: true },
  ).stdout.trim(),
);

try {
  const admin = await signIn(url, anonKey, adminEmail, adminPassword);
  const editor = await signIn(url, anonKey, editorEmail, editorPassword);
  const anon = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const listingId = trackListing(
    await createDraftListing(admin, `${GALLERY_SLUG_PREFIX}${Date.now()}-a`),
  );

  // Upload three photos
  const uploaded = [];
  for (let i = 0; i < 3; i += 1) {
    const result = await uploadListingPhoto(
      { listingId, file: jpegFile(`g${i}.jpg`) },
      { supabase: admin },
    );
    assert.equal(result.ok, true, `upload ${i} ok`);
    uploaded.push(result.photo);
    trackPhoto(result.photo.id, listingId);
  }
  assert.equal(uploaded[0].isCover, true);
  assert.equal(uploaded[0].position, 0);
  assert.equal(uploaded[1].position, 1);
  assert.equal(uploaded[2].position, 2);
  pass("upload→gallery seed: 3 photos, first is cover");

  const gallery = await loadAdminListingGallery(listingId, admin);
  assert.equal(gallery.ok, true);
  assert.equal(gallery.gallery.photos.length, 3);
  assert.equal(gallery.gallery.signedUrlTtlSec, ADMIN_LISTING_PHOTO_SIGNED_TTL_SEC);
  assert.ok(gallery.gallery.photos.every((p) => p.previewUrl));
  assert.ok(
    gallery.gallery.photos.every(
      (p) => p.previewUrl && !p.previewUrl.includes("public"),
    ),
  );
  // Private bucket: anon cannot list objects
  const { data: anonList, error: anonListErr } = await anon.storage
    .from(LISTING_IMAGES_BUCKET)
    .list(listingId);
  assert.ok(anonListErr || !(anonList && anonList.length), "anon cannot list private folder");
  pass("gallery load returns signed private previews (TTL documented)");

  // Editor sets cover to second photo
  const cover = await setListingPhotoCover(listingId, uploaded[1].id, editor);
  assert.equal(cover.ok, true);
  assert.equal(cover.coverPhotoId, uploaded[1].id);
  const afterCover = await loadAdminListingGallery(listingId, editor);
  assert.equal(afterCover.ok, true);
  const covers = afterCover.gallery.photos.filter((p) => p.isCover);
  assert.equal(covers.length, 1);
  assert.equal(covers[0].id, uploaded[1].id);
  pass("editor set cover; single cover preserved");

  // Reorder: reverse
  const reverseIds = [...uploaded].map((p) => p.id).reverse();
  const reorder = await reorderListingPhotos(listingId, reverseIds, editor);
  assert.equal(reorder.ok, true);
  const afterReorder = await loadAdminListingGallery(listingId, admin);
  assert.equal(afterReorder.ok, true);
  assert.deepEqual(
    afterReorder.gallery.photos.map((p) => p.id),
    reverseIds,
  );
  assert.deepEqual(
    afterReorder.gallery.photos.map((p) => p.position),
    [0, 1, 2],
  );
  assert.equal(
    afterReorder.gallery.photos.find((p) => p.id === uploaded[1].id)?.isCover,
    true,
  );
  pass("reorder contiguous 0..n-1; cover survives; refresh matches");

  // MEDIA_CONFLICT on stale list
  const conflict = await reorderListingPhotos(
    listingId,
    [uploaded[0].id, uploaded[1].id],
    admin,
  );
  assert.equal(conflict.ok, false);
  assert.equal(conflict.error.code, "MEDIA_CONFLICT");
  pass("stale photo set → MEDIA_CONFLICT");

  // User role denied
  if (userEmail && userPassword) {
    const user = await signIn(url, anonKey, userEmail, userPassword);
    const deniedCover = await setListingPhotoCover(
      listingId,
      uploaded[0].id,
      user,
    );
    assert.equal(deniedCover.ok, false);
    assert.ok(
      deniedCover.error.code === "FORBIDDEN" ||
        deniedCover.error.code === "OPERATION_FAILED",
    );
    pass("plain user cannot set cover");
  } else {
    pass("plain user check skipped (no TEST_USER_* fixtures)");
  }

  // Archived listing allows cover/reorder
  const archivedId = trackListing(
    await createDraftListing(admin, `${GALLERY_SLUG_PREFIX}${Date.now()}-arch`),
  );
  const archUpload = await uploadListingPhoto(
    { listingId: archivedId, file: jpegFile("arch.jpg") },
    { supabase: admin },
  );
  assert.equal(archUpload.ok, true);
  trackPhoto(archUpload.photo.id, archivedId);
  const { error: archErr } = await admin
    .from("listings")
    .update({ publication_status: "archived" })
    .eq("id", archivedId);
  assert.equal(archErr, null);
  const archCover = await setListingPhotoCover(
    archivedId,
    archUpload.photo.id,
    admin,
  );
  assert.equal(archCover.ok, true, archCover.ok ? "" : archCover.error.message);
  const archReorder = await reorderListingPhotos(
    archivedId,
    [archUpload.photo.id],
    admin,
  );
  assert.equal(archReorder.ok, true, archReorder.ok ? "" : archReorder.error.message);
  pass("archived listing allows cover/reorder");

  // Signed URL still works after refresh for draft (session client)
  const refreshed = await loadAdminListingGallery(listingId, admin);
  assert.equal(refreshed.ok, true);
  const preview = refreshed.gallery.photos[0]?.previewUrl;
  assert.ok(preview);
  const head = await fetch(preview, { method: "GET" });
  assert.ok(head.ok, "signed preview URL fetches image bytes");
  pass("post-refresh signed URL fetchable");

  // Cleanup path: objects exist under listing before teardown
  const service = createServiceRoleClient(url);
  const objects = await listStorageUnderListing(service, listingId);
  assert.ok(objects.length >= 3, "storage objects present before cleanup");
  pass("private storage objects present before privileged cleanup");
} finally {
  await privilegedTeardownTracked({
    url,
    listingIds: tracked.listingIds,
    photoIds: tracked.photoIds,
    storagePaths: tracked.storagePaths,
  });
}

assert.equal(
  countSuiteListings({ title: GALLERY_TITLE, slugPrefix: GALLERY_SLUG_PREFIX }),
  0,
  "residue: suite listings remain",
);

const demoCountAfter = Number(
  psqlExec(
    `SELECT count(*)::text FROM public.listings WHERE title LIKE '[DEMO]%';`,
    { tuplesOnly: true },
  ).stdout.trim(),
);
assert.equal(demoCountAfter, demoCountBefore, "DEMO listings preserved");
pass("cleanup complete; DEMO listings preserved; zero suite residue");

console.log(`\n${passed} listing-photo-gallery integration assertions passed.`);
