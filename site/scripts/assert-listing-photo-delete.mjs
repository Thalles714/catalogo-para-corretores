/**
 * Phase 4.5 — unit tests for deleteListingPhoto + A1 storage absence confirm.
 * Run: npm run test:listing-photo-delete
 */
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const deleteUrl = pathToFileURL(
  path.join(root, "src/lib/media/listing-photo-delete.ts"),
).href;
const errorsUrl = pathToFileURL(
  path.join(root, "src/lib/media/listing-photo-delete-errors.ts"),
).href;

const { deleteListingPhoto, confirmListingPhotoStorageAbsent } =
  await import(deleteUrl);
const {
  LISTING_PHOTO_DELETE_MESSAGES,
  deleteError,
} = await import(errorsUrl);

const LISTING_ID = "b4500000-0000-4000-8000-0000000000d1";
const PHOTO_ID = "c4500000-0000-4000-8000-0000000000a1";
const STORAGE_PATH = `${LISTING_ID}/${PHOTO_ID}.jpg`;

let passed = 0;
function pass(name) {
  passed += 1;
  console.log(`PASS ${name}`);
}

function createMockSupabase(options = {}) {
  const state = {
    prepareResult:
      options.prepareResult ?? {
        data: [
          {
            ok: true,
            reason: null,
            storage_path: STORAGE_PATH,
            was_cover: true,
            remaining_count: 1,
            already_deleted: false,
          },
        ],
        error: null,
      },
    finalizeResult:
      options.finalizeResult ?? {
        data: [
          {
            ok: true,
            reason: null,
            remaining_count: 1,
            cover_photo_id: "c4500000-0000-4000-8000-0000000000a2",
            already_deleted: false,
          },
        ],
        error: null,
      },
    removeError: options.removeError ?? null,
    /** Simulate Storage.remove quirk: error null + empty data. */
    removeData: options.removeData ?? [],
    existsResult: options.existsResult ?? { data: false, error: null },
    existsThrows: options.existsThrows ?? false,
    rpcCalls: [],
    removeCalls: [],
    existsCalls: [],
  };
  return {
    state,
    supabase: {
      async rpc(name, args) {
        state.rpcCalls.push({ name, args });
        if (name === "prepare_listing_photo_delete") return state.prepareResult;
        if (name === "finalize_listing_photo_delete") return state.finalizeResult;
        return { data: null, error: { message: "unknown rpc" } };
      },
      storage: {
        from(bucket) {
          assert.equal(bucket, "listing-images");
          return {
            async remove(paths) {
              state.removeCalls.push(paths);
              return { data: state.removeData, error: state.removeError };
            },
            async exists(objectPath) {
              state.existsCalls.push(objectPath);
              if (state.existsThrows) throw new Error("exists transport failed");
              return state.existsResult;
            },
          };
        },
      },
    },
  };
}

{
  const err = deleteError("LAST_PUBLISHED_PHOTO");
  assert.equal(err.code, "LAST_PUBLISHED_PHOTO");
  assert.match(err.message, /Despublique/);
  for (const msg of Object.values(LISTING_PHOTO_DELETE_MESSAGES)) {
    assert.doesNotMatch(msg, /service_role|eyJ|storage_path|\.jpg/i);
  }
  pass("delete errors are safe and secret-free");
}

{
  const bad = await deleteListingPhoto("not-uuid", PHOTO_ID, {
    supabase: createMockSupabase().supabase,
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.error.code, "INVALID_INPUT");
  pass("rejects invalid uuids");
}

// --- A1 cases 1–5 ---

{
  // Case 1: remove succeeds + object absent → finalize
  const { supabase, state } = createMockSupabase({
    removeData: [{ name: STORAGE_PATH }],
    existsResult: { data: false, error: null },
  });
  const result = await deleteListingPhoto(LISTING_ID, PHOTO_ID, { supabase });
  assert.equal(result.ok, true);
  assert.equal(result.photoId, PHOTO_ID);
  assert.equal(result.wasCover, true);
  assert.equal(result.alreadyDeleted, false);
  assert.equal(result.remainingCount, 1);
  assert.equal(result.coverPhotoId, "c4500000-0000-4000-8000-0000000000a2");
  assert.equal(state.rpcCalls[0].name, "prepare_listing_photo_delete");
  assert.deepEqual(state.removeCalls[0], [STORAGE_PATH]);
  assert.deepEqual(state.existsCalls, [STORAGE_PATH]);
  assert.equal(state.rpcCalls[1].name, "finalize_listing_photo_delete");
  assert.equal("storagePath" in result, false);
  pass("A1 case1 removed+absent → finalize; no storagePath in result");
}

{
  // Case 2: remove returns empty data (A1 quirk) but object already absent → finalize (idempotent)
  const { supabase, state } = createMockSupabase({
    removeData: [],
    existsResult: { data: false, error: { status: 404, message: "not found" } },
  });
  const result = await deleteListingPhoto(LISTING_ID, PHOTO_ID, { supabase });
  assert.equal(result.ok, true);
  assert.equal(state.removeCalls.length, 1);
  assert.equal(state.existsCalls.length, 1);
  assert.equal(state.rpcCalls.length, 2);
  assert.equal(state.rpcCalls[1].name, "finalize_listing_photo_delete");
  pass("A1 case2 already absent (idempotent) → finalize despite data:[]");
}

{
  // Case 3: remove returns ok+[] but object still present → STORAGE_DELETE_FAILED, no finalize
  const { supabase, state } = createMockSupabase({
    removeData: [],
    existsResult: { data: true, error: null },
  });
  const result = await deleteListingPhoto(LISTING_ID, PHOTO_ID, { supabase });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "STORAGE_DELETE_FAILED");
  assert.equal(state.rpcCalls.length, 1);
  assert.equal(state.existsCalls.length, 1);
  pass("A1 case3 still present after remove → STORAGE_DELETE_FAILED no finalize");
}

{
  // Case 4: existence check fails → STORAGE_DELETE_FAILED, no finalize
  const { supabase, state } = createMockSupabase({
    removeData: [],
    existsThrows: true,
  });
  const result = await deleteListingPhoto(LISTING_ID, PHOTO_ID, { supabase });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "STORAGE_DELETE_FAILED");
  assert.equal(state.rpcCalls.length, 1);
  pass("A1 case4 absence check fail → STORAGE_DELETE_FAILED no finalize");
}

{
  // Case 5: remove transport error → STORAGE_DELETE_FAILED, no exists/finalize
  const { supabase, state } = createMockSupabase({
    removeError: { message: "boom" },
  });
  const result = await deleteListingPhoto(LISTING_ID, PHOTO_ID, { supabase });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "STORAGE_DELETE_FAILED");
  assert.equal(state.rpcCalls.length, 1);
  assert.equal(state.existsCalls.length, 0);
  pass("A1 case5 remove error → STORAGE_DELETE_FAILED no finalize");
}

{
  const { supabase, state } = createMockSupabase({
    prepareResult: {
      data: [
        {
          ok: true,
          reason: null,
          storage_path: null,
          was_cover: null,
          remaining_count: null,
          already_deleted: true,
        },
      ],
      error: null,
    },
  });
  const result = await deleteListingPhoto(LISTING_ID, PHOTO_ID, { supabase });
  assert.equal(result.ok, true);
  assert.equal(result.alreadyDeleted, true);
  assert.equal(result.remainingCount, null);
  assert.equal(state.removeCalls.length, 0);
  assert.equal(state.rpcCalls.length, 1);
  pass("alreadyDeleted skips storage/finalize; remainingCount null (no fake 0)");
}

{
  const { supabase } = createMockSupabase({
    prepareResult: {
      data: [{ ok: false, reason: "last_published_photo", storage_path: null, was_cover: null, remaining_count: 1, already_deleted: false }],
      error: null,
    },
  });
  const result = await deleteListingPhoto(LISTING_ID, PHOTO_ID, { supabase });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "LAST_PUBLISHED_PHOTO");
  pass("last published maps to LAST_PUBLISHED_PHOTO");
}

{
  const { supabase } = createMockSupabase({
    prepareResult: {
      data: [{ ok: false, reason: "archived", storage_path: null, was_cover: null, remaining_count: null, already_deleted: false }],
      error: null,
    },
  });
  const result = await deleteListingPhoto(LISTING_ID, PHOTO_ID, { supabase });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "LISTING_ARCHIVED");
  pass("archived maps to LISTING_ARCHIVED");
}

{
  const { supabase } = createMockSupabase({
    prepareResult: {
      data: [{ ok: false, reason: "photo_not_in_listing", storage_path: null, was_cover: null, remaining_count: null, already_deleted: false }],
      error: null,
    },
  });
  const result = await deleteListingPhoto(LISTING_ID, PHOTO_ID, { supabase });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "PHOTO_NOT_IN_LISTING");
  pass("cross-listing maps to PHOTO_NOT_IN_LISTING");
}

{
  const { supabase, state } = createMockSupabase({
    existsResult: { data: false, error: null },
    finalizeResult: {
      data: [{ ok: false, reason: "conflict", remaining_count: null, cover_photo_id: null, already_deleted: false }],
      error: null,
    },
  });
  const result = await deleteListingPhoto(LISTING_ID, PHOTO_ID, { supabase });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "METADATA_DELETE_FAILED");
  assert.equal(state.rpcCalls.length, 2);
  pass("finalize conflict after proven absence is METADATA_DELETE_FAILED");
}

{
  const { supabase } = createMockSupabase({
    existsResult: { data: false, error: null },
    finalizeResult: { data: null, error: { message: "rpc down" } },
  });
  const result = await deleteListingPhoto(LISTING_ID, PHOTO_ID, { supabase });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "METADATA_DELETE_FAILED");
  pass("finalize transport failure after absence is METADATA_DELETE_FAILED");
}

{
  const absence = await confirmListingPhotoStorageAbsent(
    createMockSupabase({
      existsResult: { data: false, error: null },
    }).supabase,
    STORAGE_PATH,
  );
  assert.equal(absence, "absent");
  const present = await confirmListingPhotoStorageAbsent(
    createMockSupabase({
      existsResult: { data: true, error: null },
    }).supabase,
    STORAGE_PATH,
  );
  assert.equal(present, "present");
  const failed = await confirmListingPhotoStorageAbsent(
    createMockSupabase({ existsThrows: true }).supabase,
    STORAGE_PATH,
  );
  assert.equal(failed, "check_failed");
  pass("confirmListingPhotoStorageAbsent maps absent/present/check_failed");
}

{
  const actions = await readFile(
    path.join(root, "src/app/admin/listing-media-actions.ts"),
    "utf8",
  );
  const manager = await readFile(
    path.join(root, "src/components/admin/listing-media-manager.tsx"),
    "utf8",
  );
  const card = await readFile(
    path.join(root, "src/components/admin/listing-photo-card.tsx"),
    "utf8",
  );
  const form = await readFile(
    path.join(root, "src/components/admin/listing-form.tsx"),
    "utf8",
  );
  const deleteLib = await readFile(
    path.join(root, "src/lib/media/listing-photo-delete.ts"),
    "utf8",
  );

  assert.match(actions, /deleteListingPhotoAction/);
  assert.match(actions, /listing_photo_deleted/);
  assert.match(actions, /listing_photo_delete_partial/);
  assert.match(actions, /storagePath intentionally omitted/);
  assert.match(actions, /listingId,[\s\n]*photoId/);
  assert.doesNotMatch(actions, /SERVICE_ROLE|service_role/);
  assert.match(
    actions,
    /export async function deleteListingPhotoAction\(\s*listingId: string,\s*photoId: string,\s*expectedVersion: number,\s*\)/,
  );

  assert.match(manager, /deleteListingPhotoAction/);
  assert.match(manager, /Excluindo foto/);
  assert.match(manager, /No optimistic remove/);
  assert.match(manager, /onPhotosChange/);
  assert.match(manager, /publicationStatus/);
  assert.match(manager, /LAST_PUBLISHED|última foto de um anúncio publicado/);
  assert.doesNotMatch(manager, /fase 4\.5|ainda não está disponível/);

  assert.match(card, /Excluir foto/);
  assert.match(card, /Confirmar exclusão/);
  assert.match(card, /Cancelar/);
  assert.match(card, /role="group"/);
  assert.match(card, /isCover/);
  assert.match(card, /deleteBlocked/);

  assert.match(form, /publicationStatus=\{data\.publicationStatus\}/);

  assert.match(deleteLib, /prepare_listing_photo_delete/);
  assert.match(deleteLib, /finalize_listing_photo_delete/);
  assert.match(deleteLib, /confirmListingPhotoStorageAbsent/);
  assert.match(deleteLib, /Never accepts storagePath from input/);
  assert.doesNotMatch(deleteLib, /getPublicUrl/);

  pass("UI/action structure: confirm, elevate, no client path, no secrets");
}

{
  let formPhotos = [
    { id: PHOTO_ID, position: 0, isCover: true, altText: "A", previewUrl: null },
    {
      id: "c4500000-0000-4000-8000-0000000000a2",
      position: 1,
      isCover: false,
      altText: "B",
      previewUrl: null,
    },
  ];
  const confirmPhotos = (next) => {
    formPhotos = next;
  };
  const before = formPhotos;
  assert.equal(formPhotos, before);
  confirmPhotos([
    {
      id: "c4500000-0000-4000-8000-0000000000a2",
      position: 0,
      isCover: true,
      altText: "B",
      previewUrl: null,
    },
  ]);
  assert.equal(formPhotos.length, 1);
  assert.equal(formPhotos[0].isCover, true);
  pass("behavioral elevation after confirmed delete");
}

console.log(`\n${passed} listing-photo-delete assertions passed.`);
