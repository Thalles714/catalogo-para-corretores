/**
 * Phase 4.5 — local-only listing photo orphan reconciler.
 *
 * Modes:
 *   default / --check / --dry-run  → report only (no mutations)
 *   --fix                        → apply safe fixes only
 *
 * Orphan types:
 *   A — Storage object with contract path, no listing_photos row
 *   B — listing_photos row with no matching storage.objects row
 *   C — listing_photos with invalid storage_path (contract fail)
 *   D — Storage object folder UUID does not match a listing / malformed
 *   E — Gallery invariant residue (0 covers when n>0, >1 covers, position gaps)
 *
 * --fix order (A2): A → B (collect affected listing IDs) → final E repair
 * for original E listings ∪ B-deleted listings. Never auto-deletes type C/D,
 * or last published metadata (type B on published with count=1), without an
 * explicit future decision flag. Local anti-remote guards required.
 *
 * Usage (from site/):
 *   npm run listing-photo:reconcile
 *   npm run listing-photo:reconcile -- --fix
 */
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import {
  LOCAL_API,
  LISTING_IMAGES_BUCKET,
  loadDotEnvLocal,
  assertLocalOnly,
  assertExpectedDbContainer,
  createServiceRoleClient,
  psqlExec,
  removeStoragePaths,
} from "./local-supabase-privileged.mjs";

const __filename = fileURLToPath(import.meta.url);

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PATH_RE =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(jpg|jpeg|png|webp)$/i;

function parseArgs(argv) {
  const flags = new Set(argv.slice(2));
  const fix = flags.has("--fix");
  return { fix, dryRun: !fix };
}

function escapeLiteral(value) {
  return String(value).replace(/'/g, "''");
}

function loadPhotoRows() {
  const { stdout } = psqlExec(
    `SELECT p.id::text, p.listing_id::text, p.storage_path, p.position::text, p.is_cover::text,
            l.publication_status::text
     FROM public.listing_photos p
     JOIN public.listings l ON l.id = p.listing_id
     ORDER BY p.listing_id, p.position, p.id;`,
    { tuplesOnly: true },
  );
  return stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [id, listingId, storagePath, position, isCover, publicationStatus] =
        line.split("|");
      return {
        id,
        listingId,
        storagePath,
        position: Number(position),
        isCover: isCover === "t" || isCover === "true",
        publicationStatus,
      };
    });
}

function loadStorageObjectNames() {
  const { stdout } = psqlExec(
    `SELECT name FROM storage.objects
     WHERE bucket_id = '${LISTING_IMAGES_BUCKET}'
     ORDER BY name;`,
    { tuplesOnly: true },
  );
  return stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

function loadListingIds() {
  const { stdout } = psqlExec(
    `SELECT id::text FROM public.listings ORDER BY id;`,
    { tuplesOnly: true },
  );
  return new Set(
    stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => UUID_RE.test(l)),
  );
}

/**
 * Classify residues. Pure report — no mutations.
 */
export function classifyOrphans({ photos, storageNames, listingIds }) {
  /** @type {{ type: string, detail: Record<string, unknown> }[]} */
  const findings = [];

  const photoByPath = new Map();
  for (const photo of photos) {
    photoByPath.set(photo.storagePath, photo);
  }
  const storageSet = new Set(storageNames);

  // Type C — invalid path metadata
  for (const photo of photos) {
    if (!PATH_RE.test(photo.storagePath)) {
      findings.push({
        type: "C",
        detail: {
          photoId: photo.id,
          listingId: photo.listingId,
          reason: "invalid_path",
        },
      });
    } else {
      const match = photo.storagePath.match(PATH_RE);
      if (match && match[1].toLowerCase() !== photo.listingId.toLowerCase()) {
        findings.push({
          type: "C",
          detail: {
            photoId: photo.id,
            listingId: photo.listingId,
            reason: "path_listing_mismatch",
          },
        });
      }
    }
  }

  // Type B — metadata without storage object
  for (const photo of photos) {
    if (!PATH_RE.test(photo.storagePath)) continue;
    if (!storageSet.has(photo.storagePath)) {
      findings.push({
        type: "B",
        detail: {
          photoId: photo.id,
          listingId: photo.listingId,
          publicationStatus: photo.publicationStatus,
          reason: "missing_storage_object",
        },
      });
    }
  }

  // Type A — storage without metadata (contract path only)
  const listingIdLower = new Set([...listingIds].map((id) => id.toLowerCase()));
  for (const name of storageNames) {
    if (!PATH_RE.test(name)) {
      findings.push({
        type: "D",
        detail: { storagePath: name, reason: "malformed_or_non_contract" },
      });
      continue;
    }
    const match = name.match(PATH_RE);
    const folderId = match[1];
    if (!listingIdLower.has(folderId.toLowerCase())) {
      findings.push({
        type: "D",
        detail: { storagePath: name, reason: "listing_folder_missing" },
      });
      continue;
    }
    if (!photoByPath.has(name)) {
      findings.push({
        type: "A",
        detail: { storagePath: name, listingId: folderId, reason: "storage_orphan" },
      });
    }
  }

  // Type E — cover / position invariants per listing
  /** @type {Map<string, typeof photos>} */
  const byListing = new Map();
  for (const photo of photos) {
    const list = byListing.get(photo.listingId) ?? [];
    list.push(photo);
    byListing.set(photo.listingId, list);
  }
  for (const [listingId, rows] of byListing) {
    const covers = rows.filter((r) => r.isCover);
    if (rows.length > 0 && covers.length === 0) {
      findings.push({
        type: "E",
        detail: { listingId, reason: "missing_cover", photoCount: rows.length },
      });
    }
    if (covers.length > 1) {
      findings.push({
        type: "E",
        detail: {
          listingId,
          reason: "multiple_covers",
          coverCount: covers.length,
        },
      });
    }
    const positions = [...rows.map((r) => r.position)].sort((a, b) => a - b);
    const expected = positions.map((_, i) => i);
    if (positions.join(",") !== expected.join(",")) {
      findings.push({
        type: "E",
        detail: {
          listingId,
          reason: "position_gaps",
          positions,
        },
      });
    }
  }

  return findings;
}

/**
 * A2 — listings that need a final cover/position repair after type-B deletes.
 * Union of original type-E findings and listing IDs whose type-B metadata was deleted.
 */
export function listingsNeedingFinalERepair({
  findings,
  deletedBListingIds = [],
}) {
  const fromE = findings
    .filter((f) => f.type === "E")
    .map((f) => f.detail.listingId)
    .filter(Boolean);
  return [...new Set([...fromE, ...deletedBListingIds])].filter((id) =>
    UUID_RE.test(id),
  );
}

/**
 * Pure plan of --fix actions (ordering contract for tests).
 * Safe order: A → B (collect listing IDs) → final E for affected listings.
 * C/D always refused.
 */
export function planSafeFixActions(findings) {
  const typeA = findings.filter((f) => f.type === "A");
  const typeB = findings.filter((f) => f.type === "B");
  const typeE = findings.filter((f) => f.type === "E");
  const refused = findings.filter((f) => f.type === "C" || f.type === "D");
  return {
    order: ["A", "B", "E"],
    typeA,
    typeB,
    typeE,
    refused,
  };
}

function repairListingCoverAndPositions(listingId) {
  psqlExec(`
BEGIN;
-- Compact positions
WITH ordered AS (
  SELECT id, row_number() OVER (ORDER BY position ASC, created_at ASC, id ASC) - 1 AS new_pos
  FROM public.listing_photos
  WHERE listing_id = '${escapeLiteral(listingId)}'::uuid
)
UPDATE public.listing_photos p
SET position = ordered.new_pos + 100000
FROM ordered WHERE p.id = ordered.id;

WITH ordered AS (
  SELECT id, row_number() OVER (ORDER BY position ASC, created_at ASC, id ASC) - 1 AS new_pos
  FROM public.listing_photos
  WHERE listing_id = '${escapeLiteral(listingId)}'::uuid
)
UPDATE public.listing_photos p
SET position = ordered.new_pos
FROM ordered WHERE p.id = ordered.id;

UPDATE public.listing_photos SET is_cover = false
WHERE listing_id = '${escapeLiteral(listingId)}'::uuid;

UPDATE public.listing_photos SET is_cover = true
WHERE listing_id = '${escapeLiteral(listingId)}'::uuid AND position = 0
  AND EXISTS (
    SELECT 1 FROM public.listing_photos x
    WHERE x.listing_id = '${escapeLiteral(listingId)}'::uuid
  );
COMMIT;
`);
}

/**
 * After --fix, affected listings must not retain type-E residues from this pass.
 */
export function assertNoTypeEResidueForListings(findings, listingIds) {
  const wanted = new Set([...listingIds].map((id) => String(id).toLowerCase()));
  const leftover = findings.filter(
    (f) =>
      f.type === "E" &&
      wanted.has(String(f.detail.listingId ?? "").toLowerCase()),
  );
  if (leftover.length) {
    throw new Error(
      `post-fix invariant: type E residue remains for ${leftover.length} listing(s)`,
    );
  }
}

async function applySafeFixes({ findings, url, dryRun }) {
  const applied = [];
  const skipped = [];

  if (dryRun) {
    return { applied, skipped: findings.map((f) => ({ ...f, why: "dry_run" })) };
  }

  const service = createServiceRoleClient(url);
  const plan = planSafeFixActions(findings);

  // Type A — safe to remove storage orphans with contract paths under known listings.
  const pathsA = plan.typeA.map((f) => f.detail.storagePath).filter(Boolean);
  if (pathsA.length) {
    await removeStoragePaths(service, pathsA);
    for (const f of plan.typeA) {
      applied.push({ ...f, action: "storage_remove" });
    }
  }

  // Type B BEFORE final E — deleting metadata orphans can create cover/position gaps.
  const deletedBListingIds = [];
  for (const f of plan.typeB) {
    const { publicationStatus, listingId, photoId } = f.detail;
    if (publicationStatus === "published") {
      const { stdout } = psqlExec(
        `SELECT count(*)::text FROM public.listing_photos
         WHERE listing_id = '${escapeLiteral(listingId)}'::uuid;`,
        { tuplesOnly: true },
      );
      const count = Number(stdout.trim() || "0");
      if (count <= 1) {
        skipped.push({
          ...f,
          why: "refuse_last_published_metadata_without_explicit_decision",
        });
        continue;
      }
    }
    if (UUID_RE.test(photoId) && UUID_RE.test(listingId)) {
      psqlExec(
        `DELETE FROM public.listing_photos
         WHERE id = '${escapeLiteral(photoId)}'::uuid
           AND listing_id = '${escapeLiteral(listingId)}'::uuid;`,
      );
      applied.push({ ...f, action: "metadata_delete" });
      deletedBListingIds.push(listingId);
    } else {
      skipped.push({ ...f, why: "invalid_ids" });
    }
  }

  // Final type E — original E findings ∪ listings affected by B deletes.
  const listingIdsE = listingsNeedingFinalERepair({
    findings,
    deletedBListingIds,
  });
  for (const listingId of listingIdsE) {
    repairListingCoverAndPositions(listingId);
    applied.push({
      type: "E",
      detail: { listingId },
      action: "repair_cover_positions",
    });
  }

  // Type C / D — never auto-delete
  for (const f of plan.refused) {
    skipped.push({
      ...f,
      why:
        f.type === "C"
          ? "refuse_auto_delete_invalid_path"
          : "refuse_auto_delete_malformed_storage",
    });
  }

  // Post-fix invariant: reclassify and require no E residue on repaired listings.
  if (listingIdsE.length) {
    const photosAfter = loadPhotoRows();
    const storageAfter = loadStorageObjectNames();
    const listingIdsAfter = loadListingIds();
    const afterFindings = classifyOrphans({
      photos: photosAfter,
      storageNames: storageAfter,
      listingIds: listingIdsAfter,
    });
    assertNoTypeEResidueForListings(afterFindings, listingIdsE);
  }

  return { applied, skipped, repairedListingIds: listingIdsE };
}

async function main() {
  const { dryRun } = parseArgs(process.argv);
  loadDotEnvLocal();
  const url = assertLocalOnly(
    (process.env.PIAUI_LOCAL_SUPABASE_URL || LOCAL_API).replace(/\/$/, ""),
  );
  assertExpectedDbContainer();

  const photos = loadPhotoRows();
  const storageNames = loadStorageObjectNames();
  const listingIds = loadListingIds();

  const findings = classifyOrphans({ photos, storageNames, listingIds });
  const byType = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  for (const f of findings) {
    if (byType[f.type] !== undefined) byType[f.type] += 1;
  }

  console.log(
    JSON.stringify(
      {
        mode: dryRun ? "dry-run" : "fix",
        local: true,
        totals: byType,
        findingCount: findings.length,
        findings: findings.slice(0, 50),
        truncated: findings.length > 50,
      },
      null,
      2,
    ),
  );

  const { applied, skipped } = await applySafeFixes({
    findings,
    url,
    dryRun,
  });

  if (!dryRun) {
    console.log(
      JSON.stringify(
        {
          appliedCount: applied.length,
          skippedCount: skipped.length,
          applied: applied.slice(0, 50),
          skipped: skipped.slice(0, 50),
        },
        null,
        2,
      ),
    );
  }

  // Exit 0 even with findings in dry-run (report mode). Non-zero only on hard failure.
  assert.ok(true);
}

const isMain =
  Boolean(process.argv[1]) &&
  pathToFileURL(path.resolve(process.argv[1])).href === pathToFileURL(__filename).href;

if (isMain) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : "reconcile failed");
    process.exit(1);
  });
}
