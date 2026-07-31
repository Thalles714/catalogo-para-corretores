/**
 * Phase 4.6 — unit tests for publication media gate helpers.
 * Run: npm run test:listing-publication-media-gate
 */
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const readinessUrl = pathToFileURL(
  path.join(root, "src/lib/media/listing-publication-readiness.ts"),
).href;
const errorsUrl = pathToFileURL(
  path.join(root, "src/lib/media/listing-publication-errors.ts"),
).href;
const publishUrl = pathToFileURL(
  path.join(root, "src/lib/media/listing-publication.ts"),
).href;

const {
  getListingPublishMediaReadiness,
  listingPublishMediaStatusLabel,
} = await import(readinessUrl);
const {
  LISTING_PUBLICATION_MESSAGES,
  mapPublishRpcReason,
  publicationError,
} = await import(errorsUrl);
const { publishListingWithMediaGate } = await import(publishUrl);

let passed = 0;
function pass(name) {
  passed += 1;
  console.log(`PASS ${name}`);
}

assert.equal(getListingPublishMediaReadiness([]), "photo_required");
pass("draft without photos → photo_required");

assert.equal(
  getListingPublishMediaReadiness([{ position: 0, isCover: true }]),
  "ready",
);
pass("single valid photo → ready");

assert.equal(
  getListingPublishMediaReadiness([
    { position: 0, isCover: true },
    { position: 1, isCover: false },
    { position: 2, isCover: false },
  ]),
  "ready",
);
pass("multiple contiguous photos → ready");

assert.equal(
  getListingPublishMediaReadiness([
    { position: 0, isCover: false },
    { position: 1, isCover: false },
  ]),
  "media_inconsistent",
);
pass("no cover → media_inconsistent");

assert.equal(
  getListingPublishMediaReadiness([
    { position: 0, isCover: true },
    { position: 1, isCover: true },
  ]),
  "media_inconsistent",
);
pass("two covers → media_inconsistent");

assert.equal(
  getListingPublishMediaReadiness([
    { position: 0, isCover: true },
    { position: 2, isCover: false },
  ]),
  "media_inconsistent",
);
pass("position gap → media_inconsistent");

assert.match(
  listingPublishMediaStatusLabel("photo_required"),
  /pelo menos uma foto/i,
);
assert.match(
  listingPublishMediaStatusLabel("media_inconsistent"),
  /Atualize a galeria/i,
);
assert.match(listingPublishMediaStatusLabel("ready"), /Pronto para publicar/i);
pass("UI status labels are layperson-safe");

assert.equal(mapPublishRpcReason("photo_required").code, "PHOTO_REQUIRED");
assert.equal(mapPublishRpcReason("media_inconsistent").code, "MEDIA_INCONSISTENT");
assert.equal(mapPublishRpcReason("conflict").code, "VERSION_CONFLICT");
assert.equal(mapPublishRpcReason("archived").code, "LISTING_ARCHIVED");
assert.equal(mapPublishRpcReason("forbidden").code, "FORBIDDEN");
assert.equal(mapPublishRpcReason("validation").code, "VALIDATION");
assert.match(LISTING_PUBLICATION_MESSAGES.VALIDATION, /obrigatórios/i);
assert.match(
  LISTING_PUBLICATION_MESSAGES.MEDIA_INCONSISTENT,
  /atualizadas|Fotos/i,
);
assert.doesNotMatch(LISTING_PUBLICATION_MESSAGES.PHOTO_REQUIRED, /SQL|RPC|storage_path/i);
assert.doesNotMatch(LISTING_PUBLICATION_MESSAGES.MEDIA_INCONSISTENT, /malformed|22P02|array literal/i);
pass("RPC reason mapping + safe PHOTO_REQUIRED / VALIDATION / MEDIA_INCONSISTENT");

const LISTING_ID = "b4600000-0000-4000-8000-0000000000d1";
const COVER_PATH = `${LISTING_ID}/c4600000-0000-4000-8000-0000000000d1.jpg`;

function createMockSupabase(options = {}) {
  const state = {
    photos: options.photos ?? [
      {
        id: "c4600000-0000-4000-8000-0000000000d1",
        storage_path: COVER_PATH,
        is_cover: true,
        position: 0,
      },
    ],
    photosError: options.photosError ?? null,
    rpcResult:
      options.rpcResult ?? {
        data: [
          {
            ok: true,
            reason: null,
            version: 2,
            photo_count: 1,
            cover_photo_id: "c4600000-0000-4000-8000-0000000000d1",
          },
        ],
        error: null,
      },
    rpcCalls: [],
  };
  return {
    state,
    supabase: {
      from(table) {
        assert.equal(table, "listing_photos");
        return {
          select() {
            return {
              eq() {
                return {
                  order: async () => ({
                    data: state.photos,
                    error: state.photosError,
                  }),
                };
              },
            };
          },
        };
      },
      async rpc(name, args) {
        state.rpcCalls.push({ name, args });
        assert.equal(name, "publish_listing");
        return state.rpcResult;
      },
    },
  };
}

{
  const { supabase, state } = createMockSupabase();
  const result = await publishListingWithMediaGate(LISTING_ID, 1, {
    supabase,
    coverObjectExists: async () => true,
  });
  assert.equal(result.ok, true);
  assert.equal(result.version, 2);
  assert.equal(state.rpcCalls.length, 1);
  pass("publish success with Storage cover present");
}

{
  const { supabase, state } = createMockSupabase({ photos: [] });
  const result = await publishListingWithMediaGate(LISTING_ID, 1, {
    supabase,
    coverObjectExists: async () => true,
  });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "PHOTO_REQUIRED");
  assert.equal(state.rpcCalls.length, 0);
  pass("empty gallery short-circuits PHOTO_REQUIRED before RPC");
}

{
  const { supabase, state } = createMockSupabase();
  const result = await publishListingWithMediaGate(LISTING_ID, 1, {
    supabase,
    coverObjectExists: async () => false,
  });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "STORAGE_OBJECT_MISSING");
  assert.equal(state.rpcCalls.length, 0);
  pass("missing Storage object → STORAGE_OBJECT_MISSING");
}

{
  const { supabase } = createMockSupabase({
    rpcResult: {
      data: [{ ok: false, reason: "conflict", version: 5, photo_count: null, cover_photo_id: null }],
      error: null,
    },
  });
  const result = await publishListingWithMediaGate(LISTING_ID, 1, {
    supabase,
    coverObjectExists: async () => true,
  });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "VERSION_CONFLICT");
  pass("RPC conflict → VERSION_CONFLICT");
}

{
  const { supabase, state } = createMockSupabase({
    rpcResult: {
      data: [
        {
          ok: false,
          reason: "validation",
          version: 1,
          photo_count: 1,
          cover_photo_id: "c4600000-0000-4000-8000-0000000000d1",
        },
      ],
      error: null,
    },
  });
  const result = await publishListingWithMediaGate(LISTING_ID, 1, {
    supabase,
    coverObjectExists: async () => true,
  });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "VALIDATION");
  assert.equal(state.rpcCalls.length, 1);
  assert.notEqual(result.error.code, "OPERATION_FAILED");
  pass("RPC soft validation → VALIDATION (not OPERATION_FAILED)");
}

{
  const result = await publishListingWithMediaGate("not-a-uuid", 1, {
    supabase: createMockSupabase().supabase,
  });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "VALIDATION");
  pass("invalid listing id → VALIDATION");
}

{
  const result = publicationError("LISTING_ARCHIVED");
  assert.equal(result.code, "LISTING_ARCHIVED");
  assert.match(result.message, /arquivados/i);
  pass("archived message");
}

const form = await readFile(
  path.join(root, "src/components/admin/listing-form.tsx"),
  "utf8",
);
assert.match(form, /getListingPublishMediaReadiness/);
assert.match(form, /Voltar para Fotos/);
assert.match(form, /Publicar/);
assert.match(form, /Salvar alterações/);
assert.match(form, /salvar o rascunho sem fotos/i);
pass("Revisar UX wires readiness + publish + draft save");

const actions = await readFile(
  path.join(root, "src/app/admin/listing-actions.ts"),
  "utf8",
);
assert.match(actions, /publishListingWithMediaGate/);
assert.doesNotMatch(
  actions,
  /transition === "publish" \? \{ publication_status: "published" \}/,
);
pass("Server Action publish path uses gate helper (no direct status update)");

console.log(`listing-publication-media-gate unit: ${passed} passed`);
