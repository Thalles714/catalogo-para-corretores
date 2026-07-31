/**
 * Manual-validation helper: uploads an exclusive image to a Destaques slot.
 *
 * Browser automation cannot drive the OS file picker, so the image step of the
 * authenticated manual validation goes through the same server-side upload lib
 * the admin action uses. Local Supabase only.
 *
 * Usage: node --experimental-strip-types --import ./scripts/listing-photo-upload-test-register.mjs \
 *          scripts/upload-banner-image-manual.mjs <slot> <imagePath>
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
  psqlExec,
} from "./local-supabase-privileged.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const highlightMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/home-highlight-upload.ts")).href
);
const { uploadHomeHighlightImage } = highlightMod;

const slot = Number(process.argv[2]);
const imagePath = process.argv[3];
assert.ok(slot === 1 || slot === 2, "slot must be 1 or 2");
assert.ok(imagePath, "image path required");

loadDotEnvLocal();
assertExpectedDbContainer();

const url = assertLocalOnly(
  (process.env.NEXT_PUBLIC_SUPABASE_URL || LOCAL_API).replace(/\/$/, ""),
);
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || readStatusValue("ANON_KEY");
const email = process.env.TEST_ADMIN_EMAIL;
const password = process.env.TEST_ADMIN_PASSWORD;
assert.ok(email && password, "missing TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD");

const client = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data, error } = await client.auth.signInWithPassword({
  email,
  password,
});
if (error || !data.session) throw new Error("admin sign-in failed");

const bytes = await readFile(imagePath);
const name = path.basename(imagePath);
const mime = name.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";

const result = await uploadHomeHighlightImage({
  supabase: client,
  slot,
  file: new Blob([bytes], { type: mime }),
  declaredMimeType: mime,
  originalFileName: name,
  altText: `Banner ${slot}`,
});

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);

const { stdout } = psqlExec(
  `SELECT slot || ' -> ' || coalesce(highlight_storage_path, 'NULL')
   FROM public.home_hero_slots WHERE slot = ${slot};`,
  { tuplesOnly: true },
);
console.log(`DB: ${String(stdout).trim()}`);
