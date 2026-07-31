/**
 * Real-flow media regression guard:
 * admin create draft → upload photo → persist listing_photos + Storage →
 * publish → public anon query → signed URL → next/image remotePatterns match.
 *
 * Optional: when APP_URL / BASE_URL points at a running Next server, probe
 * `/_next/image` and expect HTTP 200 (catches https-only remotePatterns).
 *
 * Requires: local Supabase + auth fixtures (same as other Block 4 integrations).
 * Run: npm run test:listing-public-media-flow
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  LOCAL_API,
  PUBLIC_MEDIA_TITLE,
  PUBLIC_MEDIA_SLUG_PREFIX,
  LISTING_IMAGES_BUCKET,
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
const { uploadListingPhoto } = uploadMod;

const publishMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-publication.ts")).href
);
const { publishListingWithMediaGate } = publishMod;

const patternMod = await import(
  pathToFileURL(
    path.join(root, "src/lib/storage/supabase-image-remote-pattern.ts"),
  ).href
);
const {
  supabaseImageRemotePatternFromUrl,
  signedListingImageUrlMatchesRemotePattern,
} = patternMod;

const deleteMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-photo-delete.ts")).href
);
const { deleteListingPhoto } = deleteMod;

const galleryMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-photo-gallery.ts")).href
);
const { setListingPhotoCover, reorderListingPhotos } = galleryMod;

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
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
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
      title: PUBLIC_MEDIA_TITLE,
      slug,
      description: "Public media flow regression draft.",
      city: "Oeiras",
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
    model: "PUBLIC-MEDIA",
    year: 2021,
    traction: "4x4",
    condition: "used",
  });
  if (detailError) throw new Error("failed to create machine details");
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
if (!adminPassword || adminPassword.length < 8) {
  console.error("Missing TEST_ADMIN_PASSWORD. Run npm run auth:setup-local first.");
  process.exit(1);
}

const appBase = (process.env.APP_URL || process.env.BASE_URL || "")
  .trim()
  .replace(/\/$/, "");

await preCleanSuiteLeftovers({
  url,
  title: PUBLIC_MEDIA_TITLE,
  slugPrefix: PUBLIC_MEDIA_SLUG_PREFIX,
});

/** @type {{ listingIds: string[], photoIds: string[], storagePaths: string[] }} */
const tracked = { listingIds: [], photoIds: [], storagePaths: [] };
let runError = null;

try {
  // Structural: next.config must derive protocol/port (not hard-code https-only).
  {
    const configSrc = await readFile(path.join(root, "next.config.ts"), "utf8");
    assert.match(
      configSrc,
      /dangerouslyAllowLocalIP/,
      "next.config must opt into local IP images when using local Supabase",
    );
    assert.match(
      configSrc,
      /supabaseImageRequiresLocalIpAllowance/,
      "next.config must gate local-IP allowance on Supabase host",
    );
    assert.match(
      configSrc,
      /supabaseImageRemotePatternFromUrl/,
      "next.config must use shared remote pattern helper",
    );
    assert.doesNotMatch(
      configSrc,
      /protocol:\s*["']https["']/,
      "next.config must not hard-code https-only remotePatterns",
    );
    const gallerySrc = await readFile(
      path.join(root, "src/components/listings/listing-gallery.tsx"),
      "utf8",
    );
    assert.match(
      gallerySrc,
      /onError=\{\(\) => markFailed/,
      "detail gallery must fall back when image load fails",
    );
    pass("structural next.config + gallery onError");
  }

  const pattern = supabaseImageRemotePatternFromUrl(
    process.env.NEXT_PUBLIC_SUPABASE_URL || url,
  );
  assert.ok(pattern, "remote pattern must resolve from Supabase URL");
  assert.equal(pattern.protocol, "http");
  assert.equal(pattern.hostname, "127.0.0.1");
  assert.equal(pattern.port, "54321");
  pass("remote pattern matches local Supabase URL");

  const admin = await signIn(url, anonKey, adminEmail, adminPassword);
  const anon = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const slug = `${PUBLIC_MEDIA_SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
  const listing = await createCompleteDraft(admin, slug);
  tracked.listingIds.push(listing.id);

  // Create → upload → persist → associate
  const uploaded = await uploadListingPhoto(
    { listingId: listing.id, file: jpegFile("cover.jpg") },
    { supabase: admin },
  );
  assert.equal(uploaded.ok, true);
  tracked.photoIds.push(uploaded.photo.id);
  assert.equal(uploaded.photo.isCover, true);
  assert.equal(uploaded.photo.position, 0);

  const { data: photoRow, error: photoErr } = await admin
    .from("listing_photos")
    .select("id, storage_path, is_cover, position")
    .eq("listing_id", listing.id)
    .single();
  assert.equal(photoErr, null);
  assert.equal(photoRow.is_cover, true);
  assert.equal(photoRow.position, 0);
  tracked.storagePaths.push(photoRow.storage_path);

  const { data: storageListed, error: storageListErr } = await admin.storage
    .from(LISTING_IMAGES_BUCKET)
    .list(listing.id);
  assert.equal(storageListErr, null);
  assert.ok(
    (storageListed ?? []).some((obj) =>
      photoRow.storage_path.endsWith(`/${obj.name}`),
    ),
    "storage object must exist under listing folder",
  );
  pass("create draft + upload + listing_photos + storage object");

  // Second photo: cover change + reorder (edit path)
  const uploaded2 = await uploadListingPhoto(
    { listingId: listing.id, file: jpegFile("second.jpg") },
    { supabase: admin },
  );
  assert.equal(uploaded2.ok, true);
  tracked.photoIds.push(uploaded2.photo.id);
  const { data: secondRow } = await admin
    .from("listing_photos")
    .select("id, storage_path")
    .eq("id", uploaded2.photo.id)
    .single();
  tracked.storagePaths.push(secondRow.storage_path);

  const coverSet = await setListingPhotoCover(
    listing.id,
    uploaded2.photo.id,
    admin,
  );
  assert.equal(coverSet.ok, true);
  assert.equal(coverSet.coverPhotoId, uploaded2.photo.id);

  const reordered = await reorderListingPhotos(
    listing.id,
    [uploaded2.photo.id, uploaded.photo.id],
    admin,
  );
  assert.equal(reordered.ok, true);
  pass("edit: add second photo + set cover + reorder");

  // Publish with media gate
  const { data: beforePub } = await admin
    .from("listings")
    .select("version")
    .eq("id", listing.id)
    .single();
  const published = await publishListingWithMediaGate(
    listing.id,
    beforePub.version,
    { supabase: admin },
  );
  assert.equal(published.ok, true);
  pass("publish with media gate");

  // Public anon query: photos visible + signed URL usable
  const { data: publicListing, error: publicErr } = await anon
    .from("listings")
    .select(
      `
      id,
      slug,
      publication_status,
      listing_photos (
        storage_path,
        alt_text,
        is_cover,
        position
      )
    `,
    )
    .eq("id", listing.id)
    .eq("publication_status", "published")
    .maybeSingle();
  assert.equal(publicErr, null);
  assert.ok(publicListing);
  assert.ok(
    Array.isArray(publicListing.listing_photos) &&
      publicListing.listing_photos.length === 2,
  );
  const publicCover =
    publicListing.listing_photos.find((p) => p.is_cover) ??
    publicListing.listing_photos[0];
  assert.ok(publicCover?.storage_path);

  const { data: signed, error: signErr } = await anon.storage
    .from(LISTING_IMAGES_BUCKET)
    .createSignedUrl(publicCover.storage_path, 3600);
  assert.equal(signErr, null);
  assert.ok(signed?.signedUrl);
  assert.ok(
    signedListingImageUrlMatchesRemotePattern(signed.signedUrl, pattern),
    "signed URL must match next/image remotePatterns (protocol/host/port/path)",
  );

  const rawImage = await fetch(signed.signedUrl);
  assert.equal(rawImage.status, 200);
  assert.match(rawImage.headers.get("content-type") || "", /^image\//);
  pass("public query + signed URL + raw image 200");

  if (appBase) {
    const optimizer = new URL("/_next/image", appBase);
    optimizer.searchParams.set("url", signed.signedUrl);
    optimizer.searchParams.set("w", "640");
    optimizer.searchParams.set("q", "75");
    const optimized = await fetch(optimizer);
    assert.equal(
      optimized.status,
      200,
      `/_next/image must accept local signed URLs (got ${optimized.status})`,
    );
    assert.match(optimized.headers.get("content-type") || "", /^image\//);
    pass(`next/image optimizer 200 via ${appBase}`);
  } else {
    console.log(
      "SKIP next/image probe (set APP_URL or BASE_URL to a running Next server)",
    );
  }

  // Remove non-cover photo (edit remove) — keep one so published listing stays valid
  const { data: rowsAfter } = await admin
    .from("listing_photos")
    .select("id, is_cover")
    .eq("listing_id", listing.id)
    .order("position", { ascending: true });
  const removable = (rowsAfter ?? []).find((row) => !row.is_cover);
  assert.ok(removable);
  const deleted = await deleteListingPhoto(listing.id, removable.id, {
    supabase: admin,
  });
  assert.equal(deleted.ok, true);
  const { count: remaining } = await admin
    .from("listing_photos")
    .select("id", { count: "exact", head: true })
    .eq("listing_id", listing.id);
  assert.equal(remaining, 1);
  pass("edit: remove non-cover photo leaves published listing with one photo");
} catch (error) {
  runError = error;
} finally {
  try {
    await privilegedTeardownTracked({ url, ...tracked });
    assertSuiteFullyClean({
      title: PUBLIC_MEDIA_TITLE,
      slugPrefix: PUBLIC_MEDIA_SLUG_PREFIX,
      listingIds: tracked.listingIds,
    });
  } catch (cleanupError) {
    runError = runError ?? cleanupError;
  }
}

if (runError) {
  console.error(runError);
  process.exit(1);
}

console.log(`Public media flow assertions passed (${passed}).`);
