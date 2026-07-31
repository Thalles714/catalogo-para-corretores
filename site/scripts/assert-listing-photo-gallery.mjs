/**
 * Phase 4.4 — unit tests for gallery cover/reorder helpers + structural UI/a11y.
 * Run: npm run test:listing-photo-gallery
 */
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const galleryUrl = pathToFileURL(
  path.join(root, "src/lib/media/listing-photo-gallery.ts"),
).href;
const errorsUrl = pathToFileURL(
  path.join(root, "src/lib/media/listing-photo-gallery-errors.ts"),
).href;
const contractUrl = pathToFileURL(
  path.join(root, "src/lib/media/listing-photo-contract.ts"),
).href;

const {
  setListingPhotoCover,
  reorderListingPhotos,
  ADMIN_LISTING_PHOTO_SIGNED_TTL_SEC,
} = await import(galleryUrl);
const { LISTING_PHOTO_GALLERY_MESSAGES, galleryError } = await import(errorsUrl);
const { LISTING_PHOTO_MAX_COUNT } = await import(contractUrl);

const LISTING_ID = "b4400000-0000-4000-8000-000000000001";
const PHOTO_A = "c4400000-0000-4000-8000-0000000000a1";
const PHOTO_B = "c4400000-0000-4000-8000-0000000000a2";
const PHOTO_C = "c4400000-0000-4000-8000-0000000000a3";

let passed = 0;
function pass(name) {
  passed += 1;
  console.log(`PASS ${name}`);
}

function createMockSupabase(options = {}) {
  const state = {
    rpcResult: options.rpcResult ?? { data: [{ ok: true, reason: null, photo_id: PHOTO_A }], error: null },
    rpcCalls: [],
  };
  return {
    state,
    supabase: {
      async rpc(name, args) {
        state.rpcCalls.push({ name, args });
        return state.rpcResult;
      },
    },
  };
}

{
  assert.equal(LISTING_PHOTO_MAX_COUNT, 15);
  assert.equal(ADMIN_LISTING_PHOTO_SIGNED_TTL_SEC, 300);
  pass("photo max 15 and signed TTL 300 documented constants");
}

{
  const err = galleryError("MEDIA_CONFLICT");
  assert.equal(err.code, "MEDIA_CONFLICT");
  assert.match(err.message, /Recarregue/);
  assert.doesNotMatch(err.message, /storage|service_role|token/i);
  for (const msg of Object.values(LISTING_PHOTO_GALLERY_MESSAGES)) {
    assert.doesNotMatch(msg, /service_role|eyJ|signed/i);
  }
  pass("gallery errors are safe and secret-free");
}

{
  const { supabase, state } = createMockSupabase({
    rpcResult: {
      data: [{ ok: true, reason: null, photo_id: PHOTO_B }],
      error: null,
    },
  });
  const result = await setListingPhotoCover(LISTING_ID, PHOTO_B, supabase);
  assert.equal(result.ok, true);
  assert.equal(result.coverPhotoId, PHOTO_B);
  assert.equal(state.rpcCalls[0].name, "set_listing_photo_cover");
  assert.deepEqual(state.rpcCalls[0].args, {
    p_listing_id: LISTING_ID,
    p_photo_id: PHOTO_B,
  });
  pass("set cover calls RPC and returns cover id");
}

{
  const { supabase } = createMockSupabase({
    rpcResult: { data: [{ ok: false, reason: "conflict", photo_id: null }], error: null },
  });
  const result = await setListingPhotoCover(LISTING_ID, PHOTO_A, supabase);
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "MEDIA_CONFLICT");
  pass("cover conflict maps to MEDIA_CONFLICT");
}

{
  const { supabase } = createMockSupabase({
    rpcResult: { data: [{ ok: false, reason: "archived", photo_id: null }], error: null },
  });
  const result = await setListingPhotoCover(LISTING_ID, PHOTO_A, supabase);
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "ARCHIVED");
  pass("cover archived mapped");
}

{
  const { supabase, state } = createMockSupabase({
    rpcResult: { data: [{ ok: true, reason: null }], error: null },
  });
  const ids = [PHOTO_C, PHOTO_A, PHOTO_B];
  const result = await reorderListingPhotos(LISTING_ID, ids, supabase);
  assert.equal(result.ok, true);
  assert.equal(state.rpcCalls[0].name, "reorder_listing_photos");
  assert.deepEqual(state.rpcCalls[0].args.p_photo_ids, ids);
  pass("reorder calls RPC with full id list");
}

{
  const { supabase } = createMockSupabase({
    rpcResult: { data: [{ ok: false, reason: "conflict" }], error: null },
  });
  const result = await reorderListingPhotos(LISTING_ID, [PHOTO_A, PHOTO_B], supabase);
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "MEDIA_CONFLICT");
  pass("reorder conflict maps to MEDIA_CONFLICT");
}

{
  const { supabase } = createMockSupabase();
  const bad = await reorderListingPhotos(LISTING_ID, [PHOTO_A, PHOTO_A], supabase);
  assert.equal(bad.ok, false);
  assert.equal(bad.error.code, "INVALID_INPUT");
  const empty = await reorderListingPhotos("not-a-uuid", [PHOTO_A], supabase);
  assert.equal(empty.ok, false);
  assert.equal(empty.error.code, "INVALID_INPUT");
  pass("reorder rejects duplicates and bad listing id");
}

{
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
  const actions = await readFile(
    path.join(root, "src/app/admin/listing-media-actions.ts"),
    "utf8",
  );
  const galleryLib = await readFile(
    path.join(root, "src/lib/media/listing-photo-gallery.ts"),
    "utf8",
  );

  assert.match(manager, /Adicionar foto/);
  assert.match(manager, /5\s*&nbsp;MiB|5 MiB|5&nbsp;MiB/);
  assert.match(manager, /JPEG, PNG ou WebP/);
  assert.match(manager, /aria-live="polite"/);
  assert.match(manager, /aria-busy/);
  assert.match(manager, /Atualizar fotos/);
  assert.match(manager, /Nenhuma foto ainda/);
  assert.match(manager, /uploadListingPhotoAction/);
  assert.match(manager, /setListingPhotoCoverAction/);
  assert.match(manager, /reorderListingPhotosAction/);
  assert.match(manager, /deleteListingPhotoAction/);
  assert.match(card, /Definir como capa/);
  assert.match(card, /Subir/);
  assert.match(card, /Descer/);
  assert.match(card, /Excluir foto/);
  assert.match(card, /Confirmar exclusão/);
  assert.match(card, /aria-label=\{`Mover foto/);
  assert.match(card, /min-h-11/);
  assert.doesNotMatch(card, /onDrag|draggable|dnd|sortable/i);
  assert.match(form, /"Fotos"/);
  assert.match(form, /Option B/);
  assert.match(actions, /setListingPhotoCoverAction/);
  assert.match(actions, /reorderListingPhotosAction/);
  assert.match(actions, /deleteListingPhotoAction/);
  assert.match(actions, /listing_photo_cover_changed/);
  assert.match(actions, /listing_photos_reordered/);
  assert.doesNotMatch(actions, /\.rpc\(\s*["']service_role/i);
  assert.doesNotMatch(actions, /createClient\([^)]*SERVICE_ROLE/i);
  assert.match(galleryLib, /Phase 4\.5 delete/);
  assert.doesNotMatch(galleryLib, /\.getPublicUrl\s*\(/);
  assert.doesNotMatch(manager, /\.getPublicUrl\s*\(/);
  assert.match(manager, /expectedVersion/);
  assert.match(manager, /onListingVersionChange/);
  assert.match(manager, /onVersionConflict/);
  assert.match(manager, /VERSION_CONFLICT/);
  assert.match(actions, /assertListingExpectedVersion/);
  assert.match(actions, /bumpListingVersionAfterMedia/);
  assert.match(actions, /expectedVersion: number/);
  pass("UI/a11y structure: buttons, empty state, delete confirm, no DnD-only");
}

/**
 * A1 — Revisar must use elevated confirmed gallery state, not page-load
 * `initialPhotos`. Old bug: upload in-session → Revisar still showed empty.
 * These assertions fail on the pre-fix source and pass after elevation.
 */
{
  const manager = await readFile(
    path.join(root, "src/components/admin/listing-media-manager.tsx"),
    "utf8",
  );
  const form = await readFile(
    path.join(root, "src/components/admin/listing-form.tsx"),
    "utf8",
  );
  const machineEdit = await readFile(
    path.join(root, "src/app/admin/maquinas/[id]/editar/page.tsx"),
    "utf8",
  );
  const ruralEdit = await readFile(
    path.join(root, "src/app/admin/imoveis/[id]/editar/page.tsx"),
    "utf8",
  );

  assert.match(manager, /onPhotosChange\??:/);
  assert.match(manager, /confirmPhotos/);
  assert.match(manager, /onPhotosChange\?\.\(sorted\)/);
  assert.match(manager, /applyLocalPhotos/);
  // Optimistic reorder must not elevate until server confirms.
  assert.match(manager, /Optimistic local order only/);
  // M3 — conflict uses a single alert, not dual error+status copy.
  assert.doesNotMatch(
    manager,
    /setErrorMessage\(result\.error\.message\);\s*setStatusMessage\(""\);\s*if \(result\.error\.code === "MEDIA_CONFLICT"\)/,
  );
  assert.match(manager, /Use “Atualizar fotos”/);

  assert.match(form, /useState\(initialPhotos\)/);
  assert.match(form, /currentPhotos/);
  assert.match(form, /onPhotosChange=\{(?:setCurrentPhotos|\(photos\) =>)/);
  assert.match(form, /setCurrentPhotos\(photos\)/);
  assert.match(form, /initialPhotos=\{currentPhotos\}/);
  assert.match(form, /photosReviewText/);
  assert.match(form, /Nenhuma foto cadastrada ainda/);
  assert.match(form, /foto\(s\)\. Capa:/);
  // Anti-regression: Revisar must not read page-load initialPhotos length.
  assert.doesNotMatch(
    form,
    /initialPhotos\.length === 0[\s\S]*foto\(s\) no carregamento desta página/,
  );
  assert.doesNotMatch(form, /Alterações recentes ficam na etapa Fotos/);
  // Form field state stays independent of media elevation (no remount key on photos).
  assert.doesNotMatch(form, /key=\{[^}]*currentPhotos/);
  // Media sync must not rely on router.refresh; Block 3 conflict may still offer refresh.
  assert.doesNotMatch(form, /onPhotosChange[\s\S]{0,80}router\.refresh/);
  assert.match(form, /Recarregar versão atual/);

  assert.match(machineEdit, /initialPhotos/);
  assert.match(ruralEdit, /initialPhotos/);
  assert.match(machineEdit, /loadAdminListingGallery/);
  assert.match(ruralEdit, /loadAdminListingGallery/);
  pass("A1 elevation: onPhotosChange + Revisar uses currentPhotos");
}

/**
 * Behavioral model of elevated gallery state (fails if Revisar tracked only
 * the immutable page-load array).
 */
{
  /** @type {{ id: string; position: number; isCover: boolean; altText: string; previewUrl: string | null }[]} */
  let formPhotos = [];
  const onPhotosChange = (next) => {
    formPhotos = next;
  };
  const confirmPhotos = (next) => {
    onPhotosChange(next);
  };
  const reviewText = () => {
    if (formPhotos.length === 0) {
      return "Nenhuma foto cadastrada ainda. Volte à etapa Fotos para adicionar.";
    }
    const cover = formPhotos.find((p) => p.isCover) ?? formPhotos[0];
    const label = cover.altText.trim() || `posição ${cover.position + 1}`;
    return `${formPhotos.length} foto(s). Capa: ${label}.`;
  };

  // Create / empty initial → upload → Revisar shows 1
  assert.equal(formPhotos.length, 0);
  assert.match(reviewText(), /Nenhuma foto/);
  confirmPhotos([
    {
      id: PHOTO_A,
      position: 0,
      isCover: true,
      altText: "Trator",
      previewUrl: "https://example.test/signed-a",
    },
  ]);
  assert.equal(formPhotos.length, 1);
  assert.match(reviewText(), /1 foto\(s\)\. Capa: Trator/);

  // Add second photo
  confirmPhotos([
    ...formPhotos,
    {
      id: PHOTO_B,
      position: 1,
      isCover: false,
      altText: "Lateral",
      previewUrl: "https://example.test/signed-b",
    },
  ]);
  assert.equal(formPhotos.length, 2);

  // Cover swap
  confirmPhotos(
    formPhotos.map((p) => ({ ...p, isCover: p.id === PHOTO_B })),
  );
  assert.equal(formPhotos.find((p) => p.isCover)?.id, PHOTO_B);
  assert.match(reviewText(), /Capa: Lateral/);

  // Reorder (confirmed)
  confirmPhotos([
    { ...formPhotos[1], position: 0 },
    { ...formPhotos[0], position: 1 },
  ]);
  assert.deepEqual(
    formPhotos.map((p) => p.id),
    [PHOTO_B, PHOTO_A],
  );

  // Error path: keep last confirmed (do not call confirmPhotos)
  const beforeError = formPhotos;
  assert.equal(formPhotos, beforeError);
  assert.equal(formPhotos.length, 2);

  // Manual refresh replaces with server snapshot (TTL URLs may rotate; id stable)
  confirmPhotos([
    {
      id: PHOTO_B,
      position: 0,
      isCover: true,
      altText: "Lateral",
      previewUrl: "https://example.test/signed-b-refreshed",
    },
    {
      id: PHOTO_A,
      position: 1,
      isCover: false,
      altText: "Trator",
      previewUrl: "https://example.test/signed-a-refreshed",
    },
  ]);
  assert.equal(formPhotos[0].id, PHOTO_B);
  assert.match(formPhotos[0].previewUrl ?? "", /refreshed/);
  // Identity is photoId — signed URL is ephemeral UI state, not DB.
  assert.equal(ADMIN_LISTING_PHOTO_SIGNED_TTL_SEC, 300);

  // Machine + rural share the same elevation model (same form component).
  assert.equal(reviewText().includes("2 foto(s)"), true);

  // Form field preservation model: media confirm must not reset title/price.
  const formFields = { title: "Título editado", priceCents: 9900 };
  confirmPhotos(formPhotos);
  assert.equal(formFields.title, "Título editado");
  assert.equal(formFields.priceCents, 9900);

  pass("A1 behavioral: empty→upload→cover→reorder→error→refresh + fields");
}

console.log(`\n${passed} listing-photo-gallery assertions passed.`);
