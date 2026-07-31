/**
 * Phase 4.3 — official concurrency test for append_listing_photo.
 * Two independent authenticated sessions race the RPC via Promise.allSettled.
 * Expects positions exactly {0,1}, one cover, distinct ids/paths, no unique
 * violation, no partial metadata. Privileged local teardown in finally.
 *
 * Requires: local Supabase, migrations, npm run auth:setup-local.
 * Run: npm run test:db-append-listing-photo-concurrency
 * Never prints secrets. Never hits remote/production.
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import {
  LOCAL_API,
  CONCURRENCY_TITLE,
  CONCURRENCY_SLUG_PREFIX,
  LISTING_IMAGES_BUCKET,
  loadDotEnvLocal,
  readStatusValue,
  assertLocalOnly,
  assertExpectedDbContainer,
  preCleanSuiteLeftovers,
  privilegedTeardownTracked,
  assertSuiteFullyClean,
  psqlExec,
} from "./local-supabase-privileged.mjs";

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
  if (error || !data.session) {
    throw new Error(`sign-in failed for (${email.split("@")[0]})`);
  }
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

if (!adminPassword || adminPassword.length < 8 || !editorPassword) {
  console.error(
    "Missing TEST_ADMIN_PASSWORD (and optional TEST_EDITOR_*). Run npm run auth:setup-local first.",
  );
  process.exit(1);
}

await preCleanSuiteLeftovers({
  url,
  title: CONCURRENCY_TITLE,
  slugPrefix: CONCURRENCY_SLUG_PREFIX,
});

const sessionA = await signIn(url, anonKey, adminEmail, adminPassword);
const sessionB = await signIn(url, anonKey, editorEmail, editorPassword);

const listingSlug = `${CONCURRENCY_SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
const photoIdA = crypto.randomUUID();
const photoIdB = crypto.randomUUID();

/** @type {{ listingIds: string[], photoIds: string[], storagePaths: string[] }} */
const tracked = {
  listingIds: [],
  photoIds: [photoIdA, photoIdB],
  storagePaths: [],
};

let runError = null;
let passed = 0;

try {
  const { data: listing, error: listErr } = await sessionA
    .from("listings")
    .insert({
      listing_type: "machine",
      title: CONCURRENCY_TITLE,
      slug: listingSlug,
      description: "concurrency",
      city: "Teresina",
      state: "PI",
      publication_status: "draft",
    })
    .select("id")
    .single();
  if (listErr || !listing) throw new Error("failed to create concurrency listing");
  const listingId = listing.id;
  tracked.listingIds.push(listingId);

  const pathA = `${listingId}/${photoIdA}.jpg`;
  const pathB = `${listingId}/${photoIdB}.jpg`;
  tracked.storagePaths.push(pathA, pathB);

  const upA = await sessionA.storage
    .from(LISTING_IMAGES_BUCKET)
    .upload(pathA, makeJpeg(), { contentType: "image/jpeg", upsert: false });
  const upB = await sessionB.storage
    .from(LISTING_IMAGES_BUCKET)
    .upload(pathB, makeJpeg(401, 301), {
      contentType: "image/jpeg",
      upsert: false,
    });
  assert.equal(upA.error, null, "storage upload A must succeed");
  assert.equal(upB.error, null, "storage upload B must succeed");

  // Simultaneous RPC on two independent sessions (not sequential).
  const [settledA, settledB] = await Promise.allSettled([
    sessionA.rpc("append_listing_photo", {
      p_listing_id: listingId,
      p_photo_id: photoIdA,
      p_storage_path: pathA,
      p_alt_text: "conc-a",
    }),
    sessionB.rpc("append_listing_photo", {
      p_listing_id: listingId,
      p_photo_id: photoIdB,
      p_storage_path: pathB,
      p_alt_text: "conc-b",
    }),
  ]);

  assert.equal(settledA.status, "fulfilled", "session A must not throw");
  assert.equal(settledB.status, "fulfilled", "session B must not throw");

  const resA = settledA.value;
  const resB = settledB.value;
  assert.equal(resA.error, null, `RPC A transport error: ${resA.error?.message}`);
  assert.equal(resB.error, null, `RPC B transport error: ${resB.error?.message}`);

  const rowA = Array.isArray(resA.data) ? resA.data[0] : resA.data;
  const rowB = Array.isArray(resB.data) ? resB.data[0] : resB.data;
  assert.ok(rowA && rowB, "both RPC responses must return a row");
  assert.equal(rowA.ok, true, `RPC A reason=${rowA.reason}`);
  assert.equal(rowB.ok, true, `RPC B reason=${rowB.reason}`);

  // No unique_violation surfaced as conflict when both succeed.
  assert.notEqual(rowA.reason, "conflict");
  assert.notEqual(rowB.reason, "conflict");

  const positions = [rowA.photo_position, rowB.photo_position].sort((a, b) => a - b);
  assert.deepEqual(positions, [0, 1], "positions must be exactly 0 and 1");

  const covers = [rowA.is_cover, rowB.is_cover].filter(Boolean);
  assert.equal(covers.length, 1, "exactly one cover");

  assert.notEqual(rowA.photo_id, rowB.photo_id);
  assert.ok(
    new Set([rowA.photo_id, rowB.photo_id, photoIdA, photoIdB]).size === 2,
    "photo ids must match the two distinct inputs",
  );

  // Metadata complete — no partial rows.
  const { data: metas, error: metaErr } = await sessionA
    .from("listing_photos")
    .select("id, storage_path, position, is_cover")
    .eq("listing_id", listingId)
    .order("position", { ascending: true });
  assert.equal(metaErr, null);
  assert.equal((metas ?? []).length, 2, "exactly two metadata rows");
  assert.deepEqual(
    metas.map((m) => m.position),
    [0, 1],
  );
  assert.equal(metas.filter((m) => m.is_cover).length, 1);
  assert.equal(new Set(metas.map((m) => m.storage_path)).size, 2);
  assert.equal(new Set(metas.map((m) => m.id)).size, 2);
  for (const m of metas) {
    assert.match(
      m.storage_path,
      new RegExp(`^${listingId}/[0-9a-f-]{36}\\.jpg$`, "i"),
    );
  }

  // Privileged count confirms no extras.
  const { stdout: photoCount } = psqlExec(
    `SELECT count(*)::text FROM public.listing_photos WHERE listing_id = '${listingId}'::uuid;`,
    { tuplesOnly: true },
  );
  assert.equal(Number(photoCount.trim()), 2);

  passed = 1;
  console.log("PASS concurrent append_listing_photo → positions 0+1, one cover, distinct paths");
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
    await preCleanSuiteLeftovers({
      url,
      title: CONCURRENCY_TITLE,
      slugPrefix: CONCURRENCY_SLUG_PREFIX,
    });
    assertSuiteFullyClean({
      title: CONCURRENCY_TITLE,
      slugPrefix: CONCURRENCY_SLUG_PREFIX,
      listingIds: tracked.listingIds,
    });
  } catch (cleanupErr) {
    console.error("FAIL privileged cleanup / post-assert:", cleanupErr.message);
    if (!runError) runError = cleanupErr;
  }

  try {
    await sessionA.auth.signOut();
    await sessionB.auth.signOut();
  } catch {
    /* ignore */
  }
}

if (runError) {
  console.error(runError);
  process.exit(1);
}

console.log(`\nappend-listing-photo concurrency: ${passed} passed`);
