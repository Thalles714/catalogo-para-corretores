/**
 * Phase 4.3 — unit tests for listing photo upload (mocked Supabase, no network).
 * Run: npm run test:listing-photo-upload
 */
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const uploadUrl = pathToFileURL(
  path.join(root, "src/lib/media/listing-photo-upload.ts"),
).href;
const errorsUrl = pathToFileURL(
  path.join(root, "src/lib/media/listing-photo-errors.ts"),
).href;
const actionsPath = path.join(root, "src/app/admin/listing-media-actions.ts");
const { readFile } = await import("node:fs/promises");

const {
  uploadListingPhoto,
  buildListingPhotoStoragePath,
  isListingPhotoStoragePathValid,
  LISTING_IMAGES_BUCKET,
} = await import(uploadUrl);
const { LISTING_PHOTO_UPLOAD_MESSAGES, uploadError } = await import(errorsUrl);

const LISTING_ID = "b3000000-0000-4000-8000-000000000001";
const PHOTO_ID = "c4000000-0000-4000-8000-0000000000aa";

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

function blobFrom(bytes, type = "image/jpeg", name = "photo.jpg") {
  return new File([bytes], name, { type });
}

function createMockSupabase(options = {}) {
  const state = {
    listing:
      "listing" in options
        ? options.listing
        : {
            id: LISTING_ID,
            publication_status: "draft",
            listing_type: "machine",
          },
    listingError: options.listingError ?? null,
    uploadError: options.uploadError ?? null,
    uploaded: null,
    uploadCalls: [],
    rpcResult: options.rpcResult ?? {
      data: [
        {
          ok: true,
          reason: null,
          photo_id: PHOTO_ID,
          photo_position: 0,
          is_cover: true,
          alt_text: "",
        },
      ],
      error: null,
    },
    removeError: options.removeError ?? null,
    removeCalls: [],
    rpcCalls: [],
    photoCount: options.photoCount ?? 0,
    photoCountError: options.photoCountError ?? null,
  };

  const supabase = {
    from(table) {
      if (table === "listing_photos") {
        return {
          select() {
            return {
              eq() {
                return Promise.resolve({
                  count: state.photoCount,
                  error: state.photoCountError,
                });
              },
            };
          },
        };
      }
      assert.equal(table, "listings");
      return {
        select() {
          return {
            eq() {
              return {
                async maybeSingle() {
                  return { data: state.listing, error: state.listingError };
                },
              };
            },
          };
        },
      };
    },
    storage: {
      from(bucket) {
        assert.equal(bucket, LISTING_IMAGES_BUCKET);
        return {
          async upload(path, body, opts) {
            state.uploadCalls.push({ path, body, opts });
            state.uploaded = path;
            return { data: state.uploadError ? null : { path }, error: state.uploadError };
          },
          async remove(paths) {
            state.removeCalls.push(paths);
            return { data: state.removeError ? null : paths, error: state.removeError };
          },
        };
      },
    },
    async rpc(name, args) {
      state.rpcCalls.push({ name, args });
      assert.equal(name, "append_listing_photo");
      return state.rpcResult;
    },
    __state: state,
  };
  return supabase;
}

// --- Path helpers ---
{
  const pathBuilt = buildListingPhotoStoragePath(LISTING_ID, PHOTO_ID, "jpg");
  assert.equal(pathBuilt, `${LISTING_ID}/${PHOTO_ID}.jpg`);
  assert.equal(isListingPhotoStoragePathValid(LISTING_ID, pathBuilt), true);
  assert.equal(
    isListingPhotoStoragePathValid(LISTING_ID, `${LISTING_ID}/../evil.jpg`),
    false,
  );
  assert.equal(
    isListingPhotoStoragePathValid(LISTING_ID, `other/${PHOTO_ID}.jpg`),
    false,
  );
  pass("path generation + validation helpers");
}

// --- Invalid listing id ---
{
  const supabase = createMockSupabase();
  const result = await uploadListingPhoto(
    { listingId: "not-a-uuid", file: blobFrom(makeJpeg()) },
    { supabase, randomUUID: () => PHOTO_ID },
  );
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "INVALID_INPUT");
  assert.equal(supabase.__state.uploadCalls.length, 0);
  pass("rejects invalid listingId");
}

// --- Not found ---
{
  const supabase = createMockSupabase({ listing: null });
  const result = await uploadListingPhoto(
    { listingId: LISTING_ID, file: blobFrom(makeJpeg()) },
    { supabase, randomUUID: () => PHOTO_ID },
  );
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "NOT_FOUND");
  assert.equal(supabase.__state.uploadCalls.length, 0);
  pass("nonexistent listing denied before storage");
}

// --- Archived allowed (media ops on archived) ---
{
  const supabase = createMockSupabase({
    listing: {
      id: LISTING_ID,
      publication_status: "archived",
      listing_type: "machine",
    },
  });
  const result = await uploadListingPhoto(
    { listingId: LISTING_ID, file: blobFrom(makeJpeg()) },
    { supabase, randomUUID: () => PHOTO_ID },
  );
  assert.equal(result.ok, true, result.ok ? "" : result.error.message);
  assert.equal(supabase.__state.uploadCalls.length, 1);
  pass("archived listing allows upload");
}

// --- Invalid file (HTML as jpeg mime) ---
{
  const supabase = createMockSupabase();
  const html = new TextEncoder().encode("<html><body>nope</body></html>");
  const result = await uploadListingPhoto(
    {
      listingId: LISTING_ID,
      file: blobFrom(html, "image/jpeg", "evil.jpg"),
    },
    { supabase, randomUUID: () => PHOTO_ID },
  );
  assert.equal(result.ok, false);
  assert.ok(
    ["UNSUPPORTED_CONTENT_TYPE", "INVALID_IMAGE", "MIME_MISMATCH"].includes(
      result.error.code,
    ),
  );
  assert.equal(supabase.__state.uploadCalls.length, 0);
  pass("invalid file rejected by validation only");
}

// --- Success: first photo cover, upsert false ---
{
  const supabase = createMockSupabase();
  const result = await uploadListingPhoto(
    { listingId: LISTING_ID, file: blobFrom(makeJpeg()) },
    { supabase, randomUUID: () => PHOTO_ID },
  );
  assert.equal(result.ok, true);
  assert.equal(result.photo.id, PHOTO_ID);
  assert.equal(result.photo.position, 0);
  assert.equal(result.photo.isCover, true);
  assert.equal(result.photo.mimeType, "image/jpeg");
  assert.equal("storagePath" in result.photo, false);
  const upload = supabase.__state.uploadCalls[0];
  assert.equal(upload.path, `${LISTING_ID}/${PHOTO_ID}.jpg`);
  assert.equal(upload.opts.upsert, false);
  assert.equal(upload.opts.contentType, "image/jpeg");
  assert.equal(supabase.__state.removeCalls.length, 0);
  pass("success: cover position 0, upsert false, no storagePath in return");
}

// --- Storage upload failure: no metadata ---
{
  const supabase = createMockSupabase({
    uploadError: { message: "storage down" },
  });
  const result = await uploadListingPhoto(
    { listingId: LISTING_ID, file: blobFrom(makeJpeg()) },
    { supabase, randomUUID: () => PHOTO_ID },
  );
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "UPLOAD_FAILED");
  assert.equal(supabase.__state.rpcCalls.length, 0);
  assert.equal(supabase.__state.removeCalls.length, 0);
  assert.doesNotMatch(result.error.message, /storage down/i);
  pass("storage fail → no metadata, safe error");
}

// --- Metadata fail → compensation removes object ---
{
  const supabase = createMockSupabase({
    rpcResult: {
      data: [
        {
          ok: false,
          reason: "conflict",
          photo_id: null,
          photo_position: null,
          is_cover: null,
          alt_text: null,
        },
      ],
      error: null,
    },
  });
  const result = await uploadListingPhoto(
    { listingId: LISTING_ID, file: blobFrom(makeJpeg()) },
    { supabase, randomUUID: () => PHOTO_ID },
  );
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "CONFLICT");
  assert.deepEqual(supabase.__state.removeCalls, [
    [`${LISTING_ID}/${PHOTO_ID}.jpg`],
  ]);
  pass("metadata fail → compensation delete");
}

// --- Metadata rpc transport error → METADATA_INSERT_FAILED after delete ---
{
  const supabase = createMockSupabase({
    rpcResult: { data: null, error: { message: "db boom" } },
  });
  const result = await uploadListingPhoto(
    { listingId: LISTING_ID, file: blobFrom(makeJpeg()) },
    { supabase, randomUUID: () => PHOTO_ID },
  );
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "METADATA_INSERT_FAILED");
  assert.equal(supabase.__state.removeCalls.length, 1);
  assert.doesNotMatch(result.error.message, /db boom/i);
  pass("rpc error → METADATA_INSERT_FAILED after compensation");
}

// --- Compensation failure ---
{
  const logs = [];
  const supabase = createMockSupabase({
    rpcResult: { data: null, error: { message: "db boom" } },
    removeError: { message: "cannot delete" },
  });
  const result = await uploadListingPhoto(
    { listingId: LISTING_ID, file: blobFrom(makeJpeg()) },
    {
      supabase,
      randomUUID: () => PHOTO_ID,
      logCompensationFailure: (info) => logs.push(info),
    },
  );
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "COMPENSATION_FAILED");
  assert.equal(logs.length, 1);
  assert.equal(logs[0].listingId, LISTING_ID);
  assert.equal(logs[0].storagePath, `${LISTING_ID}/${PHOTO_ID}.jpg`);
  assert.doesNotMatch(result.error.message, /cannot delete|db boom/i);
  pass("compensation fail → COMPENSATION_FAILED + secure log");
}

// --- Concurrent collision surfaces as conflict after compensation ---
{
  const supabase = createMockSupabase({
    rpcResult: {
      data: [
        {
          ok: false,
          reason: "conflict",
          photo_id: null,
          photo_position: null,
          is_cover: null,
          alt_text: null,
        },
      ],
      error: null,
    },
  });
  const result = await uploadListingPhoto(
    { listingId: LISTING_ID, file: blobFrom(makeJpeg()) },
    { supabase, randomUUID: () => PHOTO_ID },
  );
  assert.equal(result.error.code, "CONFLICT");
  pass("concurrency collision mapped to CONFLICT");
}

// --- Photo limit (Phase 4.4) ---
{
  const supabase = createMockSupabase({ photoCount: 15 });
  const result = await uploadListingPhoto(
    { listingId: LISTING_ID, file: blobFrom(makeJpeg()) },
    { supabase, randomUUID: () => PHOTO_ID },
  );
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "PHOTO_LIMIT_REACHED");
  assert.equal(supabase.__state.uploadCalls.length, 0);
  pass("photo count at max blocks before storage");
}

{
  const supabase = createMockSupabase({
    rpcResult: {
      data: [
        {
          ok: false,
          reason: "limit_reached",
          photo_id: null,
          photo_position: null,
          is_cover: null,
          alt_text: null,
        },
      ],
      error: null,
    },
  });
  const result = await uploadListingPhoto(
    { listingId: LISTING_ID, file: blobFrom(makeJpeg()) },
    { supabase, randomUUID: () => PHOTO_ID },
  );
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "PHOTO_LIMIT_REACHED");
  assert.equal(supabase.__state.removeCalls.length, 1);
  pass("RPC limit_reached maps to PHOTO_LIMIT_REACHED after compensation");
}

// --- Safe public messages (no secrets) ---
{
  for (const [code, message] of Object.entries(LISTING_PHOTO_UPLOAD_MESSAGES)) {
    assert.doesNotMatch(message, /service_role|password|token|cookie|secret/i);
    assert.equal(uploadError(code).code, code);
  }
  pass("upload error messages are safe");
}

// --- Structural: Server Action gates + no service_role ---
{
  const actions = await readFile(actionsPath, "utf8");
  assert.match(actions, /"use server"/);
  assert.match(actions, /requireCatalogManager/);
  assert.match(actions, /uploadListingPhotoAction/);
  assert.match(actions, /import "server-only"/);
  assert.doesNotMatch(actions, /SERVICE_ROLE|createClient\([^)]*service/i);
  assert.doesNotMatch(actions, /getPublicUrl/);
  assert.match(actions, /storagePath intentionally omitted/);
  pass("Server Action structure: gate, server-only, no privileged key");
}

console.log(`\nlisting-photo-upload unit: ${passed} passed`);
