/**
 * B6.5 — Automated coverage of admin Destaques image upload via the same
 * FormData pipeline as `uploadHeroSlotImageAction` (UI → action → Storage → DB).
 *
 * Browser file pickers cannot be driven in CI; this script builds FormData the
 * way the admin UI does and calls `uploadHomeHighlightImageFromFormData`.
 *
 * Run: npm run test:home-highlight-upload-ui
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  LOCAL_API,
  loadDotEnvLocal,
  readStatusValue,
  assertLocalOnly,
  assertExpectedDbContainer,
} from "./local-supabase-privileged.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.join(root, "..");
const HOME_HIGHLIGHTS_BUCKET = "home-highlights";
const FRAME_JPEG = path.join(
  repoRoot,
  "docs",
  "videos",
  "_frames",
  "frame-001.jpg",
);

const highlightMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/home-highlight-upload.ts")).href
);
const {
  uploadHomeHighlightImageFromFormData,
  removeHomeHighlightImage,
  HOME_HIGHLIGHTS_BUCKET: bucketFromLib,
} = highlightMod;

const contractMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/home-highlight-contract.ts")).href
);
const { HOME_HIGHLIGHT_MAX_BYTES, HOME_HIGHLIGHT_IMAGE_MESSAGES } = contractMod;

const activityMod = await import(
  pathToFileURL(path.join(root, "src/lib/admin/hero-activity.ts")).href
);
const { recordHeroSlotActivity } = activityMod;

const resolveMod = await import(
  pathToFileURL(path.join(root, "src/lib/listings/home-highlight-image.ts")).href
);
const { resolveHomeHighlightImage } = resolveMod;

assert.equal(bucketFromLib, HOME_HIGHLIGHTS_BUCKET);

let passed = 0;
function pass(name) {
  passed += 1;
  console.log(`PASS ${name}`);
}

function u16be(n) {
  return [(n >> 8) & 0xff, n & 0xff];
}

function makeJpeg(width, height) {
  return Uint8Array.from([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, ...u16be(height), ...u16be(width),
    0x01, 0x01, 0x11, 0x00, 0xff, 0xd9,
  ]);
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
    throw new Error(`sign-in failed (${email.split("@")[0]})`);
  }
  return client;
}

async function snapshotHeroBanners(supabase) {
  const { data: rows, error } = await supabase
    .from("home_hero_slots")
    .select(
      "slot, is_active, layout, eyebrow, title, body, price_label, cta_enabled, cta_label, cta_kind, cta_url, highlight_storage_path, highlight_alt_text, starts_at, ends_at",
    )
    .in("slot", [1, 2])
    .order("slot");
  if (error) throw new Error(error.message);

  const files = [];
  for (const row of rows ?? []) {
    const storagePath = row.highlight_storage_path;
    if (!storagePath) continue;
    const { data: blob, error: downloadError } = await supabase.storage
      .from(HOME_HIGHLIGHTS_BUCKET)
      .download(storagePath);
    if (downloadError || !blob) continue;
    const bytes = Buffer.from(await blob.arrayBuffer());
    const ext = (storagePath.split(".").pop() || "jpg").toLowerCase();
    const contentType =
      ext === "png"
        ? "image/png"
        : ext === "webp"
          ? "image/webp"
          : "image/jpeg";
    files.push({ path: storagePath, bytes, contentType });
  }

  return { rows: rows ?? [], files };
}

async function restoreHeroBanners(supabase, snapshot) {
  for (const file of snapshot.files) {
    const { error: uploadError } = await supabase.storage
      .from(HOME_HIGHLIGHTS_BUCKET)
      .upload(file.path, file.bytes, {
        contentType: file.contentType,
        upsert: true,
      });
    if (uploadError) {
      throw new Error(`restore storage ${file.path}: ${uploadError.message}`);
    }
  }

  for (const row of snapshot.rows) {
    const { error } = await supabase.from("home_hero_slots").upsert(row, {
      onConflict: "slot",
    });
    if (error) {
      throw new Error(`restore slot ${row.slot}: ${error.message}`);
    }
  }
}

async function main() {
  loadDotEnvLocal();
  assertExpectedDbContainer();

  const url = assertLocalOnly(
    (process.env.PIAUI_LOCAL_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      LOCAL_API).replace(/\/$/, ""),
  );
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || readStatusValue("ANON_KEY");
  const adminEmail =
    process.env.TEST_ADMIN_EMAIL ||
    process.env.ADMIN_BOOTSTRAP_EMAIL ||
    "demo@exemplo.local";
  const adminPassword =
    process.env.TEST_ADMIN_PASSWORD || process.env.ADMIN_BOOTSTRAP_PASSWORD;
  if (!adminPassword) {
    console.error(
      "Missing TEST_ADMIN_PASSWORD. Run npm run auth:setup-local first.",
    );
    process.exit(1);
  }

  // Structural: UI → action → FormData pipeline (not only the lib).
  const heroActionsSrc = await readFile(
    path.join(root, "src/app/admin/hero-actions.ts"),
    "utf8",
  );
  const previewSrc = await readFile(
    path.join(root, "src/components/admin/hero-selection-preview.tsx"),
    "utf8",
  );
  const uploadSrc = await readFile(
    path.join(root, "src/lib/media/home-highlight-upload.ts"),
    "utf8",
  );
  assert.match(previewSrc, /uploadHeroSlotImageAction/);
  assert.match(previewSrc, /formData\.set\(["']file["']/);
  assert.match(heroActionsSrc, /uploadHomeHighlightImageFromFormData/);
  assert.match(heroActionsSrc, /op:\s*["']upload_highlight_image["']/);
  assert.match(uploadSrc, /export async function uploadHomeHighlightImageFromFormData/);
  assert.match(uploadSrc, /formData\.get\(["']file["']\)/);
  pass("structural UI → action → FromFormData pipeline");

  const admin = await signIn(url, anonKey, adminEmail, adminPassword);
  const snapshot = await snapshotHeroBanners(admin);
  const createdPaths = [];

  try {
    // Empty FormData (no file) — same message as the action.
    const emptyFd = new FormData();
    const empty = await uploadHomeHighlightImageFromFormData({
      supabase: admin,
      slot: 1,
      formData: emptyFd,
    });
    assert.equal(empty.ok, false);
    assert.match(empty.message ?? "", /Selecione uma imagem/);
    pass("reject empty FormData (no file)");

    // MIME rejection via FormData (declared type disallowed).
    const badMimeFd = new FormData();
    badMimeFd.set(
      "file",
      new File([makeJpeg(1280, 720)], "banner.svg", {
        type: "image/svg+xml",
      }),
    );
    const badMime = await uploadHomeHighlightImageFromFormData({
      supabase: admin,
      slot: 1,
      formData: badMimeFd,
    });
    assert.equal(badMime.ok, false);
    assert.equal(badMime.code, "VALIDATION");
    pass("reject disallowed MIME via FormData");

    // Size rejection (> 3 MB highlight limit) via FormData.
    const oversized = new Uint8Array(HOME_HIGHLIGHT_MAX_BYTES + 1);
    oversized.set(makeJpeg(1280, 720));
    const bigFd = new FormData();
    bigFd.set(
      "file",
      new File([oversized], "too-big.jpg", { type: "image/jpeg" }),
    );
    const tooBig = await uploadHomeHighlightImageFromFormData({
      supabase: admin,
      slot: 1,
      formData: bigFd,
    });
    assert.equal(tooBig.ok, false);
    assert.equal(tooBig.code, "VALIDATION");
    assert.equal(tooBig.message, HOME_HIGHLIGHT_IMAGE_MESSAGES.FILE_TOO_LARGE);
    pass("reject oversized file via FormData (>3 MB)");

    // Success with real JPEG (same fixture family as manual script).
    const frameBytes = await readFile(FRAME_JPEG);
    const okFd = new FormData();
    okFd.set(
      "file",
      new File([frameBytes], "frame-001.jpg", { type: "image/jpeg" }),
    );
    const uploaded = await uploadHomeHighlightImageFromFormData({
      supabase: admin,
      slot: 1,
      formData: okFd,
    });
    assert.equal(uploaded.ok, true, uploaded.message);
    assert.match(uploaded.storagePath, /^1\/[0-9a-f-]{36}\.jpg$/i);
    createdPaths.push(uploaded.storagePath);

    const { data: row, error: rowErr } = await admin
      .from("home_hero_slots")
      .select("highlight_storage_path, highlight_alt_text")
      .eq("slot", 1)
      .maybeSingle();
    assert.equal(rowErr, null, rowErr?.message);
    assert.equal(row?.highlight_storage_path, uploaded.storagePath);

    const { data: blob, error: dlErr } = await admin.storage
      .from(HOME_HIGHLIGHTS_BUCKET)
      .download(uploaded.storagePath);
    assert.equal(dlErr, null, dlErr?.message);
    assert.ok(blob);

    const resolved = resolveHomeHighlightImage({
      segment: "rural",
      signedHighlightUrl: "https://example.test/signed",
      highlightAltText: row?.highlight_alt_text ?? null,
    });
    assert.equal(resolved.imageSource, "admin");
    assert.equal(resolved.imageUrl, "https://example.test/signed");

    const logged = await recordHeroSlotActivity(admin, {
      slot: 1,
      op: "upload_highlight_image",
    });
    assert.equal(logged.ok, true, logged.message);

    pass("success FormData → Storage → DB → Home image resolve + activity");

    // Image-only FormData must not clear alt (omit altText field).
    const customAlt = "Alt preservado no upload UI";
    await admin
      .from("home_hero_slots")
      .update({ highlight_alt_text: customAlt })
      .eq("slot", 1);
    const replaceFd = new FormData();
    replaceFd.set(
      "file",
      new File([frameBytes], "frame-001-b.jpg", { type: "image/jpeg" }),
    );
    const replaced = await uploadHomeHighlightImageFromFormData({
      supabase: admin,
      slot: 1,
      formData: replaceFd,
    });
    assert.equal(replaced.ok, true, replaced.message);
    createdPaths.push(replaced.storagePath);
    const { data: preserved } = await admin
      .from("home_hero_slots")
      .select("highlight_alt_text")
      .eq("slot", 1)
      .maybeSingle();
    assert.equal(preserved?.highlight_alt_text, customAlt);
    pass("FormData without altText preserves existing alt");
  } finally {
    for (const storagePath of createdPaths) {
      await admin.storage.from(HOME_HIGHLIGHTS_BUCKET).remove([storagePath]);
    }
    // Best-effort remove current slot image if restore will rewrite path.
    await removeHomeHighlightImage({ supabase: admin, slot: 1 }).catch(() => {});
    await restoreHeroBanners(admin, snapshot);
  }

  console.log(`\nassert-home-highlight-upload-ui: ${passed} passed`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
