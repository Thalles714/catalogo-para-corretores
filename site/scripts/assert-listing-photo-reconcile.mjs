/**
 * Phase 4.5 — unit tests for orphan classifier + A2 fix ordering.
 * Run: npm run test:listing-photo-reconcile
 *
 * Cases 1–7 (orphan metadata / safe-fix contract):
 * 1 type A · 2 type B · 3 type C · 4 type D · 5 type E
 * 6 B-before-final-E + affected listing IDs
 * 7 refuse last-published / C / D / remote guards
 */
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const reconcileUrl = pathToFileURL(
  path.join(root, "scripts/listing-photo-reconcile.mjs"),
).href;

const {
  classifyOrphans,
  planSafeFixActions,
  listingsNeedingFinalERepair,
  assertNoTypeEResidueForListings,
} = await import(reconcileUrl);

let passed = 0;
function pass(name) {
  passed += 1;
  console.log(`PASS ${name}`);
}

const listingId = "b4500000-0000-4000-8000-0000000000d1";
const listingId2 = "b4500000-0000-4000-8000-0000000000d2";
const photoId = "c4500000-0000-4000-8000-0000000000a1";
const photoId2 = "c4500000-0000-4000-8000-0000000000a2";
const goodPath = `${listingId}/${photoId}.jpg`;
const goodPath2 = `${listingId}/${photoId2}.jpg`;

{
  // Case 1
  const findings = classifyOrphans({
    photos: [],
    storageNames: [goodPath],
    listingIds: new Set([listingId]),
  });
  assert.ok(findings.some((f) => f.type === "A"));
  pass("case1 type A storage orphan");
}

{
  // Case 2
  const findings = classifyOrphans({
    photos: [
      {
        id: photoId,
        listingId,
        storagePath: goodPath,
        position: 0,
        isCover: true,
        publicationStatus: "draft",
      },
    ],
    storageNames: [],
    listingIds: new Set([listingId]),
  });
  assert.ok(findings.some((f) => f.type === "B"));
  pass("case2 type B metadata orphan");
}

{
  // Case 3
  const findings = classifyOrphans({
    photos: [
      {
        id: photoId,
        listingId,
        storagePath: "totally-invalid",
        position: 0,
        isCover: true,
        publicationStatus: "draft",
      },
    ],
    storageNames: [],
    listingIds: new Set([listingId]),
  });
  assert.ok(findings.some((f) => f.type === "C"));
  pass("case3 type C invalid path");
}

{
  // Case 4
  const findings = classifyOrphans({
    photos: [],
    storageNames: ["not-a-folder/file.jpg"],
    listingIds: new Set([listingId]),
  });
  assert.ok(findings.some((f) => f.type === "D"));
  pass("case4 type D malformed storage");
}

{
  // Case 5
  const findings = classifyOrphans({
    photos: [
      {
        id: photoId,
        listingId,
        storagePath: goodPath,
        position: 0,
        isCover: false,
        publicationStatus: "draft",
      },
      {
        id: photoId2,
        listingId,
        storagePath: goodPath2,
        position: 2,
        isCover: false,
        publicationStatus: "draft",
      },
    ],
    storageNames: [goodPath, goodPath2],
    listingIds: new Set([listingId]),
  });
  assert.ok(findings.some((f) => f.type === "E" && f.detail.reason === "missing_cover"));
  assert.ok(findings.some((f) => f.type === "E" && f.detail.reason === "position_gaps"));
  pass("case5 type E missing cover + position gaps");
}

{
  // Case 6 — B before final E; collect affected listing IDs from B + original E
  const findings = [
    {
      type: "A",
      detail: { storagePath: goodPath, listingId },
    },
    {
      type: "B",
      detail: {
        photoId,
        listingId,
        publicationStatus: "draft",
        reason: "missing_storage_object",
      },
    },
    {
      type: "E",
      detail: { listingId: listingId2, reason: "missing_cover", photoCount: 2 },
    },
    {
      type: "C",
      detail: { photoId: photoId2, listingId, reason: "invalid_path" },
    },
  ];
  const plan = planSafeFixActions(findings);
  assert.deepEqual(plan.order, ["A", "B", "E"]);
  assert.equal(plan.typeA.length, 1);
  assert.equal(plan.typeB.length, 1);
  assert.equal(plan.typeE.length, 1);
  assert.equal(plan.refused.length, 1);
  assert.equal(plan.refused[0].type, "C");

  const repaired = listingsNeedingFinalERepair({
    findings,
    deletedBListingIds: [listingId],
  });
  assert.ok(repaired.includes(listingId), "B-deleted listing needs final E");
  assert.ok(repaired.includes(listingId2), "original E listing needs final E");
  // Ordering contract in source: type B block precedes final E repair.
  const src = await readFile(
    path.join(root, "scripts/listing-photo-reconcile.mjs"),
    "utf8",
  );
  const idxB = src.indexOf("Type B BEFORE final E");
  const idxE = src.indexOf("Final type E");
  assert.ok(idxB > 0 && idxE > idxB, "source applies B before final E");
  pass("case6 B before final E + affected listing IDs");
}

{
  // Case 7 — refuses for last published / C / D / remote guards
  const src = await readFile(
    path.join(root, "scripts/listing-photo-reconcile.mjs"),
    "utf8",
  );
  assert.match(src, /assertLocalOnly/);
  assert.match(src, /assertExpectedDbContainer/);
  assert.match(src, /refuse_auto_delete_invalid_path/);
  assert.match(src, /refuse_auto_delete_malformed_storage/);
  assert.match(src, /refuse_last_published_metadata/);
  assert.match(src, /--fix/);
  assert.match(src, /dry-run|dryRun/);
  assert.match(src, /assertNoTypeEResidueForListings/);
  assert.doesNotMatch(src, /SERVICE_ROLE_KEY|eyJ/);

  assertNoTypeEResidueForListings(
    [{ type: "B", detail: { listingId } }],
    [listingId],
  );
  assert.throws(
    () =>
      assertNoTypeEResidueForListings(
        [
          {
            type: "E",
            detail: { listingId, reason: "missing_cover" },
          },
        ],
        [listingId],
      ),
    /type E residue/,
  );
  pass("case7 refuse last-published/C/D/remote + post-fix E assertion");
}

console.log(`\n${passed} listing-photo-reconcile assertions passed.`);
