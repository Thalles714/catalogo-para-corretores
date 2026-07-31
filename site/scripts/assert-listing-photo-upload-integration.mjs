/**
 * Phase 4.3 — local Supabase Storage integration for listing photo upload.
 * Requires: `npx supabase start`, migrations applied, `npm run auth:setup-local`.
 * Never prints secrets / service role / passwords / cookies.
 * Run: npm run test:listing-photo-upload-integration
 *
 * Teardown: privileged local path (docker psql + Storage API service role).
 * Always runs in try/finally; pre-cleans proven suite leftovers; post-asserts
 * zero residue. Does not rely on authenticated RLS DELETE for listing_photos.
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  LOCAL_API,
  INTEGRATION_TITLE,
  INTEGRATION_SLUG_PREFIX,
  LISTING_IMAGES_BUCKET,
  loadDotEnvLocal,
  readStatusValue,
  assertLocalOnly,
  assertExpectedDbContainer,
  preCleanSuiteLeftovers,
  privilegedTeardownTracked,
  assertSuiteFullyClean,
  countSuiteListings,
} from "./local-supabase-privileged.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const uploadMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-photo-upload.ts")).href
);
const {
  uploadListingPhoto,
  buildListingPhotoStoragePath,
  LISTING_IMAGES_BUCKET: APP_BUCKET,
} = uploadMod;

assert.equal(APP_BUCKET, LISTING_IMAGES_BUCKET);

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
      title: INTEGRATION_TITLE,
      slug,
      description: "integration",
      city: "Teresina",
      state: "PI",
      publication_status: "draft",
    })
    .select("id")
    .single();
  if (error || !data) throw new Error("failed to create draft listing");
  return data.id;
}

async function createArchivedListing(client, slug) {
  const id = await createDraftListing(client, slug);
  const { error } = await client
    .from("listings")
    .update({ publication_status: "archived" })
    .eq("id", id);
  if (error) throw new Error("failed to archive listing");
  return id;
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

function trackPhotoMeta(photoId, storagePath) {
  if (photoId) tracked.photoIds.push(photoId);
  if (storagePath) tracked.storagePaths.push(storagePath);
}

const listingsBefore = countSuiteListings({
  title: INTEGRATION_TITLE,
  slugPrefix: INTEGRATION_SLUG_PREFIX,
});

await preCleanSuiteLeftovers({
  url,
  title: INTEGRATION_TITLE,
  slugPrefix: INTEGRATION_SLUG_PREFIX,
});
if (listingsBefore > 0) {
  console.log(`pre-clean removed ${listingsBefore} leftover suite listing(s)`);
}

const admin = await signIn(url, anonKey, adminEmail, adminPassword);
const editor = await signIn(url, anonKey, editorEmail, editorPassword);
const user =
  userEmail && userPassword
    ? await signIn(url, anonKey, userEmail, userPassword)
    : null;
const anon = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let runError = null;
try {
  // --- Admin upload OK ---
  {
    const listingId = trackListing(
      await createDraftListing(
        admin,
        `${INTEGRATION_SLUG_PREFIX}admin-${crypto.randomUUID().slice(0, 8)}`,
      ),
    );
    const result = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(result.ok, true, "admin upload should succeed");
    assert.equal(result.photo.position, 0);
    assert.equal(result.photo.isCover, true);
    assert.equal("storagePath" in result.photo, false);

    const { data: meta } = await admin
      .from("listing_photos")
      .select("id, storage_path, position, is_cover")
      .eq("id", result.photo.id)
      .single();
    assert.ok(meta);
    assert.equal(meta.position, 0);
    assert.equal(meta.is_cover, true);
    assert.match(
      meta.storage_path,
      new RegExp(`^${listingId}/[0-9a-f-]{36}\\.jpg$`, "i"),
    );
    trackPhotoMeta(meta.id, meta.storage_path);

    const { data: listed, error: listErr } = await admin.storage
      .from(LISTING_IMAGES_BUCKET)
      .list(listingId);
    assert.equal(listErr, null);
    assert.ok((listed ?? []).length >= 1);

    const { data: pub } = admin.storage
      .from(LISTING_IMAGES_BUCKET)
      .getPublicUrl(meta.storage_path);
    assert.ok(pub.publicUrl);
    const pubRes = await fetch(pub.publicUrl);
    assert.ok(pubRes.status === 400 || pubRes.status === 403 || pubRes.status === 404);

    const { data: signed, error: signErr } = await admin.storage
      .from(LISTING_IMAGES_BUCKET)
      .createSignedUrl(meta.storage_path, 60);
    assert.equal(signErr, null);
    assert.ok(signed?.signedUrl);
    const signedRes = await fetch(signed.signedUrl);
    assert.equal(signedRes.status, 200);

    const { error: upsertErr } = await admin.storage
      .from(LISTING_IMAGES_BUCKET)
      .upload(meta.storage_path, makeJpeg(), {
        contentType: "image/jpeg",
        upsert: false,
      });
    assert.ok(upsertErr, "upsert:false must not overwrite");

    pass("admin upload + metadata + private object + signed read + no overwrite");
  }

  // --- Editor upload OK + second position ---
  {
    const listingId = trackListing(
      await createDraftListing(
        editor,
        `${INTEGRATION_SLUG_PREFIX}editor-${crypto.randomUUID().slice(0, 8)}`,
      ),
    );
    const first = await uploadListingPhoto(
      { listingId, file: jpegFile("a.jpg") },
      { supabase: editor },
    );
    assert.equal(first.ok, true);
    assert.equal(first.photo.isCover, true);
    const second = await uploadListingPhoto(
      { listingId, file: jpegFile("b.jpg") },
      { supabase: editor },
    );
    assert.equal(second.ok, true);
    assert.equal(second.photo.position, 1);
    assert.equal(second.photo.isCover, false);

    const { data: metas } = await editor
      .from("listing_photos")
      .select("id, storage_path")
      .eq("listing_id", listingId);
    for (const row of metas ?? []) {
      trackPhotoMeta(row.id, row.storage_path);
    }
    pass("editor upload OK; second photo position 1");
  }

  // --- User denied ---
  if (user) {
    const listingId = trackListing(
      await createDraftListing(
        admin,
        `${INTEGRATION_SLUG_PREFIX}userdeny-${crypto.randomUUID().slice(0, 8)}`,
      ),
    );
    const result = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: user },
    );
    assert.equal(result.ok, false);
    assert.ok(
      ["FORBIDDEN", "UPLOAD_FAILED", "NOT_FOUND"].includes(result.error.code),
    );
    const { data: photos } = await admin
      .from("listing_photos")
      .select("id")
      .eq("listing_id", listingId);
    assert.equal((photos ?? []).length, 0);
    pass("user role cannot upload");
  } else {
    console.log("SKIP user role (TEST_USER_* not set)");
  }

  // --- Anon denied ---
  {
    const listingId = trackListing(
      await createDraftListing(
        admin,
        `${INTEGRATION_SLUG_PREFIX}anondeny-${crypto.randomUUID().slice(0, 8)}`,
      ),
    );
    const result = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: anon },
    );
    assert.equal(result.ok, false);
    const { data: photos } = await admin
      .from("listing_photos")
      .select("id")
      .eq("listing_id", listingId);
    assert.equal((photos ?? []).length, 0);
    pass("anon cannot upload");
  }

  // --- Nonexistent listing ---
  {
    const result = await uploadListingPhoto(
      {
        listingId: "ffffffff-ffff-4000-8000-ffffffffffff",
        file: jpegFile(),
      },
      { supabase: admin },
    );
    assert.equal(result.ok, false);
    assert.equal(result.error.code, "NOT_FOUND");
    pass("nonexistent listing denied");
  }

  // --- Archived allowed ---
  {
    const listingId = trackListing(
      await createArchivedListing(
        admin,
        `${INTEGRATION_SLUG_PREFIX}archived-${crypto.randomUUID().slice(0, 8)}`,
      ),
    );
    const result = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: admin },
    );
    assert.equal(result.ok, true, result.ok ? "" : result.error.message);
    if (result.ok) {
      trackPhotoMeta(
        result.photo.id,
        buildListingPhotoStoragePath(listingId, result.photo.id, "jpg"),
      );
    }
    pass("archived listing allows upload");
  }

  // --- Compensation deletes object after metadata failure ---
  {
    const listingId = trackListing(
      await createDraftListing(
        admin,
        `${INTEGRATION_SLUG_PREFIX}comp-${crypto.randomUUID().slice(0, 8)}`,
      ),
    );
    const photoId = crypto.randomUUID();
    const badPath = buildListingPhotoStoragePath(
      listingId,
      crypto.randomUUID(),
      "jpg",
    );
    tracked.storagePaths.push(badPath);
    const { error: upErr } = await admin.storage
      .from(LISTING_IMAGES_BUCKET)
      .upload(badPath, makeJpeg(), { contentType: "image/jpeg", upsert: false });
    assert.equal(upErr, null);

    const wrapped = {
      from: admin.from.bind(admin),
      rpc: async (name, args) => {
        if (name === "append_listing_photo") {
          return {
            data: [{
              ok: false,
              reason: "conflict",
              photo_id: null,
              photo_position: null,
              is_cover: null,
              alt_text: null,
            }],
            error: null,
          };
        }
        return admin.rpc(name, args);
      },
      storage: admin.storage,
    };
    const result = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      { supabase: wrapped, randomUUID: () => photoId },
    );
    assert.equal(result.ok, false);
    assert.equal(result.error.code, "CONFLICT");
    const { data: listed } = await admin.storage
      .from(LISTING_IMAGES_BUCKET)
      .list(listingId);
    const names = (listed ?? []).map((o) => o.name);
    assert.ok(!names.includes(`${photoId}.jpg`), "compensated object removed");

    await admin.storage.from(LISTING_IMAGES_BUCKET).remove([badPath]);
    pass("metadata fail compensates by deleting Storage object");
  }

  // --- Compensation failure reported ---
  {
    const listingId = trackListing(
      await createDraftListing(
        admin,
        `${INTEGRATION_SLUG_PREFIX}compfail-${crypto.randomUUID().slice(0, 8)}`,
      ),
    );
    const photoId = crypto.randomUUID();
    const orphanPath = buildListingPhotoStoragePath(listingId, photoId, "jpg");
    tracked.storagePaths.push(orphanPath);
    const logs = [];
    const wrapped = {
      from: admin.from.bind(admin),
      rpc: async () => ({ data: null, error: { message: "forced" } }),
      storage: {
        from(bucket) {
          const real = admin.storage.from(bucket);
          return {
            upload: real.upload.bind(real),
            async remove() {
              return { data: null, error: { message: "forced remove fail" } };
            },
          };
        },
      },
    };
    const result = await uploadListingPhoto(
      { listingId, file: jpegFile() },
      {
        supabase: wrapped,
        randomUUID: () => photoId,
        logCompensationFailure: (info) => logs.push(info),
      },
    );
    assert.equal(result.ok, false);
    assert.equal(result.error.code, "COMPENSATION_FAILED");
    assert.equal(logs.length, 1);
    const { error: delErr } = await admin.storage
      .from(LISTING_IMAGES_BUCKET)
      .remove([orphanPath]);
    assert.equal(delErr, null, "DELETE policy must allow catalog manager remove");
    pass("COMPENSATION_FAILED reported; Storage DELETE policy exercised");
  }
} catch (err) {
  runError = err;
} finally {
  try {
    await privilegedTeardownTracked({
      url,
      listingIds: tracked.listingIds,
      photoIds: tracked.photoIds,
      storagePaths: tracked.storagePaths,
    });
    // Sweep any suite leftovers missed by tracking (title/slug proven markers).
    await preCleanSuiteLeftovers({
      url,
      title: INTEGRATION_TITLE,
      slugPrefix: INTEGRATION_SLUG_PREFIX,
    });
    assertSuiteFullyClean({
      title: INTEGRATION_TITLE,
      slugPrefix: INTEGRATION_SLUG_PREFIX,
      listingIds: tracked.listingIds,
    });
  } catch (cleanupErr) {
    console.error("FAIL privileged cleanup / post-assert:", cleanupErr.message);
    if (!runError) runError = cleanupErr;
  }

  try {
    await admin.auth.signOut();
    await editor.auth.signOut();
    if (user) await user.auth.signOut();
  } catch {
    /* ignore */
  }
}

if (runError) {
  console.error(runError);
  process.exit(1);
}

console.log(`\nlisting-photo-upload integration: ${passed} passed`);
