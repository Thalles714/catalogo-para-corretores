/**
 * Privileged local-only helpers for Phase 4.3 test teardown.
 * Uses docker exec → psql (postgres) for DB rows and Storage API (service role)
 * for objects. Never for production. Never prints secrets.
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const LOCAL_API = "http://127.0.0.1:54321";
export const EXPECTED_DB_CONTAINER = "supabase_db_site";
export const LISTING_IMAGES_BUCKET = "listing-images";

/** Proven suite leftovers from the integration runner (title + slug prefix). */
export const INTEGRATION_TITLE = "Phase 4.3 integration draft";
export const INTEGRATION_SLUG_PREFIX = "phase43-";

/** Concurrency suite markers. */
export const CONCURRENCY_TITLE = "Phase 4.3 concurrency draft";
export const CONCURRENCY_SLUG_PREFIX = "phase43-conc-";

/** Phase 4.4 gallery integration markers. */
export const GALLERY_TITLE = "Phase 4.4 gallery draft";
export const GALLERY_SLUG_PREFIX = "phase44-gal-";

/** Phase 4.5 delete integration markers. */
export const DELETE_TITLE = "Phase 4.5 delete draft";
export const DELETE_SLUG_PREFIX = "phase45-del-";

/** Phase 4.6 publication media gate markers. */
export const GATE_TITLE = "Phase 4.6 publication gate draft";
export const GATE_SLUG_PREFIX = "phase46-gate-";

/** Public media flow (create → upload → associate → public sign / next/image). */
export const PUBLIC_MEDIA_TITLE = "Public media flow draft";
export const PUBLIC_MEDIA_SLUG_PREFIX = "public-media-";

/** Home Destaques media independence regression. */
export const HOME_HIGHLIGHTS_TITLE = "Home highlights independence draft";
export const HOME_HIGHLIGHTS_SLUG_PREFIX = "home-high-";
export const HOME_HIGHLIGHTS_BUCKET = "home-highlights";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function loadDotEnvLocal() {
  const envPath = path.join(root, ".env.local");
  if (!existsSync(envPath)) return;
  for (const raw of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export function readStatusValue(name) {
  const result = spawnSync("npx", ["supabase", "status", "-o", "env"], {
    cwd: root,
    encoding: "utf8",
    shell: true,
  });
  if (result.status !== 0) {
    throw new Error("Could not read local supabase status.");
  }
  const match = result.stdout.match(new RegExp(`^${name}=(.+)$`, "m"));
  if (!match) throw new Error(`${name} missing from supabase status.`);
  return match[1].trim().replace(/^"|"$/g, "");
}

export function assertLocalOnly(url) {
  const normalized = (url || "").replace(/\/$/, "");
  if (
    !normalized.includes("127.0.0.1") &&
    !normalized.includes("localhost")
  ) {
    throw new Error("Refusing non-local Supabase URL.");
  }
  if (/supabase\.co|supabase\.in|prod|production/i.test(normalized)) {
    throw new Error("Refusing non-local / production-looking Supabase URL.");
  }
  return normalized;
}

export function assertExpectedDbContainer(name = EXPECTED_DB_CONTAINER) {
  const result = spawnSync(
    "docker",
    ["inspect", "-f", "{{.State.Running}}", name],
    { encoding: "utf8" },
  );
  if (result.status !== 0 || result.stdout.trim() !== "true") {
    throw new Error(
      `Expected local DB container '${name}' to be running (got status=${result.status}).`,
    );
  }
}

function escapeLiteral(value) {
  return String(value).replace(/'/g, "''");
}

function assertUuidList(ids, label) {
  const list = [...new Set((ids ?? []).filter(Boolean))];
  for (const id of list) {
    if (!UUID_RE.test(id)) {
      throw new Error(`Invalid UUID in ${label}: ${id}`);
    }
  }
  return list;
}

/**
 * Run SQL as postgres inside the local Supabase DB container.
 * @returns {{ stdout: string, status: number }}
 */
export function psqlExec(sql, { tuplesOnly = false } = {}) {
  assertExpectedDbContainer();
  const args = [
    "exec",
    "-i",
    EXPECTED_DB_CONTAINER,
    "psql",
    "-U",
    "postgres",
    "-d",
    "postgres",
    "-v",
    "ON_ERROR_STOP=1",
  ];
  if (tuplesOnly) args.push("-t", "-A");
  const result = spawnSync("docker", args, {
    input: sql,
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(
      `psql failed (status=${result.status}): ${(result.stderr || result.stdout || "").slice(0, 400)}`,
    );
  }
  return { stdout: result.stdout ?? "", status: result.status ?? 0 };
}

export function createServiceRoleClient(url) {
  assertLocalOnly(url);
  assertExpectedDbContainer();
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || readStatusValue("SERVICE_ROLE_KEY");
  if (!serviceKey || serviceKey.length < 20) {
    throw new Error("Missing local SERVICE_ROLE_KEY for privileged Storage teardown.");
  }
  // Never log the key.
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Remove Storage objects by exact paths via Storage API (service role).
 * Direct DELETE on storage.objects is blocked by storage.protect_delete.
 */
export async function removeStoragePaths(
  serviceClient,
  paths,
  bucket = LISTING_IMAGES_BUCKET,
) {
  const unique = [...new Set((paths ?? []).filter(Boolean))];
  if (!unique.length) return;
  const { error } = await serviceClient.storage.from(bucket).remove(unique);
  if (error) {
    throw new Error(`Storage remove failed (${bucket}): ${error.message}`);
  }
}

/**
 * List storage object names under a listing folder (service role).
 */
export async function listStorageUnderListing(serviceClient, listingId) {
  if (!UUID_RE.test(listingId)) throw new Error("Invalid listingId for storage list.");
  const { data, error } = await serviceClient.storage
    .from(LISTING_IMAGES_BUCKET)
    .list(listingId);
  if (error) throw new Error(`Storage list failed: ${error.message}`);
  return (data ?? [])
    .map((o) => o.name)
    .filter(Boolean)
    .map((name) => `${listingId}/${name}`);
}

/**
 * Privileged DB cleanup by exact listing IDs (FK-safe order).
 * Does not touch Original / DEMO / unmarked rows.
 */
export function privilegedDeleteListingsByIds(listingIds) {
  const ids = assertUuidList(listingIds, "listingIds");
  if (!ids.length) return;
  const inList = ids.map((id) => `'${id}'::uuid`).join(", ");
  psqlExec(`
BEGIN;
-- Modelo A: home_hero_slots has no listing_id — do not delete/mutate banners here.
DELETE FROM public.admin_activity_log WHERE entity_id IN (${inList});
DELETE FROM public.listing_photos WHERE listing_id IN (${inList});
DELETE FROM public.machine_details WHERE listing_id IN (${inList});
DELETE FROM public.rural_property_details WHERE listing_id IN (${inList});
DELETE FROM public.listings WHERE id IN (${inList});
COMMIT;
`);
}

/**
 * Privileged delete of listing_photos by exact photo IDs.
 */
export function privilegedDeletePhotosByIds(photoIds) {
  const ids = assertUuidList(photoIds, "photoIds");
  if (!ids.length) return;
  const inList = ids.map((id) => `'${id}'::uuid`).join(", ");
  psqlExec(`DELETE FROM public.listing_photos WHERE id IN (${inList});`);
}

/**
 * Pre-clean proven suite leftovers by exact title + slug prefix (integration only).
 * Returns listing IDs that matched (for storage cleanup callers).
 */
export function findSuiteLeftoverListingIds({ title, slugPrefix }) {
  const safeTitle = escapeLiteral(title);
  const safePrefix = escapeLiteral(slugPrefix);
  const { stdout } = psqlExec(
    `SELECT id::text FROM public.listings
     WHERE title = '${safeTitle}'
        OR slug LIKE '${safePrefix}%'
     ORDER BY created_at;`,
    { tuplesOnly: true },
  );
  return stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => UUID_RE.test(l));
}

/**
 * Count suite leftover listings (title or slug prefix).
 */
export function countSuiteListings({ title, slugPrefix }) {
  const safeTitle = escapeLiteral(title);
  const safePrefix = escapeLiteral(slugPrefix);
  const { stdout } = psqlExec(
    `SELECT count(*)::text FROM public.listings
     WHERE title = '${safeTitle}' OR slug LIKE '${safePrefix}%';`,
    { tuplesOnly: true },
  );
  return Number(stdout.trim() || "0");
}

export function countSuitePhotos({ title, slugPrefix }) {
  const safeTitle = escapeLiteral(title);
  const safePrefix = escapeLiteral(slugPrefix);
  const { stdout } = psqlExec(
    `SELECT count(*)::text FROM public.listing_photos p
     JOIN public.listings l ON l.id = p.listing_id
     WHERE l.title = '${safeTitle}' OR l.slug LIKE '${safePrefix}%';`,
    { tuplesOnly: true },
  );
  return Number(stdout.trim() || "0");
}

export function countStorageUnderListingIds(listingIds) {
  const ids = assertUuidList(listingIds, "listingIds");
  if (!ids.length) return 0;
  const likes = ids
    .map((id) => `name LIKE '${escapeLiteral(id)}/%'`)
    .join(" OR ");
  const { stdout } = psqlExec(
    `SELECT count(*)::text FROM storage.objects
     WHERE bucket_id = '${LISTING_IMAGES_BUCKET}' AND (${likes});`,
    { tuplesOnly: true },
  );
  return Number(stdout.trim() || "0");
}

export function assertOriginalPreserved() {
  const { stdout } = psqlExec(
    `SELECT count(*)::text FROM public.listings
     WHERE title = 'Original' OR slug = 'db-test-machine-original';`,
    { tuplesOnly: true },
  );
  const count = Number(stdout.trim() || "0");
  // Block 3 SQL suites create Original; seed demos alone do not.
  // When absent (fresh reset before db-crud), require DEMO fixtures instead.
  if (count === 0) {
    const demos = psqlExec(
      `SELECT count(*)::text FROM public.listings WHERE title LIKE '[DEMO]%';`,
      { tuplesOnly: true },
    );
    assert.ok(
      Number(demos.stdout.trim() || "0") >= 1,
      "Catalog seed demos must remain when Original fixture is absent",
    );
    return;
  }
  assert.equal(
    count,
    1,
    "Original listing must remain after suite cleanup",
  );
}

/**
 * Full privileged teardown for tracked suite IDs + Storage paths.
 * Order: Storage API → audit → photos → details → listings.
 */
export async function privilegedTeardownTracked({
  url,
  listingIds = [],
  photoIds = [],
  storagePaths = [],
  highlightStoragePaths = [],
  profileIds = [],
  authUserIds = [],
}) {
  assertLocalOnly(url);
  assertExpectedDbContainer();

  const listings = assertUuidList(listingIds, "listingIds");
  const photos = assertUuidList(photoIds, "photoIds");
  const profiles = assertUuidList(profileIds, "profileIds");
  const authUsers = assertUuidList(authUserIds, "authUserIds");
  const paths = [...new Set((storagePaths ?? []).filter(Boolean))];
  const highlightPaths = [
    ...new Set((highlightStoragePaths ?? []).filter(Boolean)),
  ];

  // Gather any storage under tracked listings if paths incomplete.
  const service = createServiceRoleClient(url);
  const discovered = [];
  for (const listingId of listings) {
    try {
      discovered.push(...(await listStorageUnderListing(service, listingId)));
    } catch {
      /* list may fail if folder empty */
    }
  }
  const allPaths = [...new Set([...paths, ...discovered])];
  if (allPaths.length) {
    await removeStoragePaths(service, allPaths);
  }
  if (highlightPaths.length) {
    await removeStoragePaths(service, highlightPaths, HOME_HIGHLIGHTS_BUCKET);
  }

  if (photos.length) privilegedDeletePhotosByIds(photos);
  if (listings.length) privilegedDeleteListingsByIds(listings);

  // Suite-only profiles / auth users (exact IDs). Integration runner does not
  // create these today; concurrency may leave none. Safe no-op when empty.
  if (profiles.length) {
    const inList = profiles.map((id) => `'${id}'::uuid`).join(", ");
    psqlExec(`DELETE FROM public.profiles WHERE id IN (${inList});`);
  }
  if (authUsers.length) {
    const inList = authUsers.map((id) => `'${id}'::uuid`).join(", ");
    // Only delete if no profile remains (FK). Profiles deleted first above.
    psqlExec(`DELETE FROM auth.users WHERE id IN (${inList});`);
  }
}

/**
 * Pre-clean + assert residue for a suite identified by title/slug prefix.
 */
export async function preCleanSuiteLeftovers({
  url,
  title,
  slugPrefix,
}) {
  assertLocalOnly(url);
  assertExpectedDbContainer();
  const leftoverIds = findSuiteLeftoverListingIds({ title, slugPrefix });
  if (!leftoverIds.length) return { cleaned: 0 };

  const service = createServiceRoleClient(url);
  const paths = [];
  for (const id of leftoverIds) {
    try {
      paths.push(...(await listStorageUnderListing(service, id)));
    } catch {
      /* ignore */
    }
  }
  if (paths.length) await removeStoragePaths(service, paths);
  privilegedDeleteListingsByIds(leftoverIds);

  assert.equal(
    countSuiteListings({ title, slugPrefix }),
    0,
    "pre-clean must leave zero suite listings",
  );
  assert.equal(
    countSuitePhotos({ title, slugPrefix }),
    0,
    "pre-clean must leave zero suite photos",
  );
  assertOriginalPreserved();
  return { cleaned: leftoverIds.length };
}

/**
 * Post-cleanup asserts: fail if suite residue remains.
 */
export function assertSuiteFullyClean({ title, slugPrefix, listingIds = [] }) {
  assert.equal(
    countSuiteListings({ title, slugPrefix }),
    0,
    `residue: suite listings remain for ${title}`,
  );
  assert.equal(
    countSuitePhotos({ title, slugPrefix }),
    0,
    `residue: suite photos remain for ${title}`,
  );
  if (listingIds.length) {
    assert.equal(
      countStorageUnderListingIds(listingIds),
      0,
      "residue: storage objects remain under tracked listing ids",
    );
  }
  assertOriginalPreserved();
}
