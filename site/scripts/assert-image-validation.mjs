/**
 * Phase 4.2 — listing photo image validation unit tests.
 * Run: npm run test:image-validation
 * No Docker, Supabase, network, or secrets.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const mediaUrl = pathToFileURL(
  path.join(root, "src/lib/media/image-validation.ts"),
).href;
const contractUrl = pathToFileURL(
  path.join(root, "src/lib/media/listing-photo-contract.ts"),
).href;

const {
  validateListingPhoto,
  __imageValidationInternals,
} = await import(mediaUrl);
const {
  LISTING_PHOTO_MAX_BYTES,
  LISTING_PHOTO_MIN_WIDTH,
  LISTING_PHOTO_MIN_HEIGHT,
  LISTING_PHOTO_MAX_WIDTH,
  LISTING_PHOTO_MAX_HEIGHT,
  LISTING_PHOTO_MAX_PIXELS,
  LISTING_PHOTO_VALIDATION_MESSAGES,
  normalizeDeclaredMimeType,
} = await import(contractUrl);

const { parseJpegDimensions, parsePngDimensions, parseWebpDimensions } =
  __imageValidationInternals;

let passed = 0;
function pass(name) {
  passed += 1;
  console.log(`PASS ${name}`);
}

function u16be(n) {
  return [(n >> 8) & 0xff, n & 0xff];
}

function u32be(n) {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function u32le(n) {
  return [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];
}

function u24le(n) {
  return [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff];
}

function u16le(n) {
  return [n & 0xff, (n >>> 8) & 0xff];
}

/** Minimal structurally valid JPEG with given SOF dimensions (no image data). */
function makeJpeg(width, height) {
  return Uint8Array.from([
    0xff, 0xd8,
    0xff, 0xc0, 0x00, 0x0b, 0x08,
    ...u16be(height),
    ...u16be(width),
    0x01, 0x01, 0x11, 0x00,
    0xff, 0xd9,
  ]);
}

/** PNG signature + IHDR only (CRC unchecked by validator). */
function makePng(width, height) {
  return Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...u32be(13),
    0x49, 0x48, 0x44, 0x52,
    ...u32be(width),
    ...u32be(height),
    0x08, 0x02, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00,
  ]);
}

/** Wrap a WebP payload (starting at WEBP…) in a RIFF header with exact size. */
function wrapRiff(payloadBytes, riffPayloadSize = payloadBytes.length) {
  return Uint8Array.from([
    0x52, 0x49, 0x46, 0x46, // RIFF
    ...u32le(riffPayloadSize),
    ...payloadBytes,
  ]);
}

/** Minimal VP8X WebP with canvas dimensions. */
function makeWebpVp8x(width, height) {
  const chunk = Uint8Array.from([
    0x56, 0x50, 0x38, 0x58, // VP8X
    ...u32le(10),
    0x00, 0x00, 0x00, 0x00,
    ...u24le(width - 1),
    ...u24le(height - 1),
  ]);
  const payload = Uint8Array.from([
    0x57, 0x45, 0x42, 0x50, // WEBP
    ...chunk,
  ]);
  return wrapRiff(payload);
}

/** Minimal VP8L WebP. */
function makeWebpVp8l(width, height) {
  const w = width - 1;
  const h = height - 1;
  const b1 = w & 0xff;
  const b2 = ((w >> 8) & 0x3f) | ((h & 0x3) << 6);
  const b3 = (h >> 2) & 0xff;
  const b4 = (h >> 10) & 0x0f;
  const chunkData = [0x2f, b1, b2, b3, b4];
  const chunk = Uint8Array.from([
    0x56, 0x50, 0x38, 0x4c, // VP8L
    ...u32le(chunkData.length),
    ...chunkData,
  ]);
  const payload = Uint8Array.from([0x57, 0x45, 0x42, 0x50, ...chunk]);
  return wrapRiff(payload);
}

/**
 * Minimal VP8 lossy WebP keyframe header (structural metadata only).
 * Frame tag (keyframe) + start code 9D 01 2A + 14-bit width/height.
 */
function makeWebpVp8(width, height) {
  const chunkData = [
    0x00, 0x00, 0x00, // keyframe frame tag
    0x9d, 0x01, 0x2a, // start code
    ...u16le(width & 0x3fff),
    ...u16le(height & 0x3fff),
  ];
  const chunk = Uint8Array.from([
    0x56, 0x50, 0x38, 0x20, // "VP8 "
    ...u32le(chunkData.length),
    ...chunkData,
  ]);
  const payload = Uint8Array.from([0x57, 0x45, 0x42, 0x50, ...chunk]);
  return wrapRiff(payload);
}

/** VP8X chunk bytes only (no RIFF/WEBP wrapper). */
function vp8xChunk(width, height) {
  return Uint8Array.from([
    0x56, 0x50, 0x38, 0x58,
    ...u32le(10),
    0x00, 0x00, 0x00, 0x00,
    ...u24le(width - 1),
    ...u24le(height - 1),
  ]);
}

/** Concatenate Uint8Arrays. */
function concatBytes(...parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

const jpegOk = makeJpeg(640, 480);
const pngOk = makePng(640, 480);
const webpOk = makeWebpVp8x(640, 480);
const webpLossless = makeWebpVp8l(320, 240);
const webpLossy = makeWebpVp8(640, 480);

// --- Contract / normalize ---
{
  assert.equal(normalizeDeclaredMimeType(null), null);
  assert.equal(normalizeDeclaredMimeType(""), null);
  assert.equal(normalizeDeclaredMimeType("   "), null);
  assert.equal(normalizeDeclaredMimeType("image/JPEG"), "image/jpeg");
  assert.equal(normalizeDeclaredMimeType("image/jpg"), "image/jpeg");
  assert.equal(
    normalizeDeclaredMimeType("image/png; charset=binary"),
    "image/png",
  );
  pass("normalizeDeclaredMimeType");
}

// --- General ---
{
  const empty = validateListingPhoto({ bytes: new Uint8Array(0) });
  assert.equal(empty.ok, false);
  assert.equal(empty.error.code, "EMPTY_FILE");
  assert.equal(
    empty.error.message,
    LISTING_PHOTO_VALIDATION_MESSAGES.EMPTY_FILE,
  );
  pass("EMPTY_FILE");
}

{
  const huge = new Uint8Array(LISTING_PHOTO_MAX_BYTES + 1);
  huge[0] = 0xff;
  huge[1] = 0xd8;
  huge[2] = 0xff;
  const r = validateListingPhoto({ bytes: huge, declaredMimeType: "image/jpeg" });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "FILE_TOO_LARGE");
  pass("FILE_TOO_LARGE before deep parse");
}

{
  const r = validateListingPhoto({
    bytes: jpegOk,
    declaredMimeType: "image/svg+xml",
  });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "UNSUPPORTED_DECLARED_MIME");
  pass("disallowed declared MIME rejects even if content valid");
}

{
  const r = validateListingPhoto({
    bytes: jpegOk,
    declaredMimeType: "image/png",
  });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "MIME_MISMATCH");
  pass("allowed declared MIME mismatch");
}

{
  const r = validateListingPhoto({ bytes: jpegOk });
  assert.equal(r.ok, true);
  assert.equal(r.photo.mimeType, "image/jpeg");
  assert.equal(r.photo.extension, "jpg");
  pass("absent declared MIME → detect from content");
}

{
  const r = validateListingPhoto({
    bytes: Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]), // GIF89a
    declaredMimeType: "image/gif",
  });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "UNSUPPORTED_DECLARED_MIME");
  pass("GIF declared rejected");
}

{
  const r = validateListingPhoto({
    bytes: Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]),
  });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "UNSUPPORTED_CONTENT_TYPE");
  pass("GIF content rejected");
}

{
  const svg = new TextEncoder().encode(
    '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>',
  );
  const r = validateListingPhoto({
    bytes: svg,
    declaredMimeType: "image/svg+xml",
    originalFileName: "photo.jpg",
  });
  assert.equal(r.ok, false);
  assert.ok(
    r.error.code === "UNSUPPORTED_DECLARED_MIME" ||
      r.error.code === "UNSUPPORTED_CONTENT_TYPE",
  );
  pass("SVG rejected (filename ignored)");
}

{
  const r = validateListingPhoto({
    bytes: new TextEncoder().encode("%PDF-1.4"),
    originalFileName: "doc.pdf",
  });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "UNSUPPORTED_CONTENT_TYPE");
  pass("PDF rejected");
}

{
  const r = validateListingPhoto({
    bytes: new TextEncoder().encode("MZ\0\0not-an-image"),
  });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "UNSUPPORTED_CONTENT_TYPE");
  pass("executable-like bytes rejected");
}

{
  const r = validateListingPhoto({
    bytes: new TextEncoder().encode("hello world"),
  });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "UNSUPPORTED_CONTENT_TYPE");
  pass("plain text rejected");
}

{
  // BMP
  const r = validateListingPhoto({
    bytes: Uint8Array.from([0x42, 0x4d, 0x00, 0x00, 0x00, 0x00]),
  });
  assert.equal(r.error.code, "UNSUPPORTED_CONTENT_TYPE");
  pass("BMP rejected");
}

{
  // TIFF little-endian
  const r = validateListingPhoto({
    bytes: Uint8Array.from([0x49, 0x49, 0x2a, 0x00]),
  });
  assert.equal(r.error.code, "UNSUPPORTED_CONTENT_TYPE");
  pass("TIFF rejected");
}

{
  // ICO
  const r = validateListingPhoto({
    bytes: Uint8Array.from([0x00, 0x00, 0x01, 0x00, 0x01, 0x00]),
  });
  assert.equal(r.error.code, "UNSUPPORTED_CONTENT_TYPE");
  pass("ICO rejected");
}

{
  // AVIF / ISO BMFF ftyp
  const r = validateListingPhoto({
    bytes: Uint8Array.from([
      0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66,
    ]),
  });
  assert.equal(r.error.code, "UNSUPPORTED_CONTENT_TYPE");
  pass("AVIF-like rejected");
}

{
  // Generic RIFF (WAVE) — not WEBP
  const r = validateListingPhoto({
    bytes: Uint8Array.from([
      0x52, 0x49, 0x46, 0x46, ...u32le(12), 0x57, 0x41, 0x56, 0x45,
      0x66, 0x6d, 0x74, 0x20, ...u32le(0),
    ]),
  });
  assert.equal(r.error.code, "UNSUPPORTED_CONTENT_TYPE");
  pass("generic RIFF rejected");
}

// --- JPEG ---
{
  const r = validateListingPhoto({
    bytes: jpegOk,
    declaredMimeType: "image/jpeg",
  });
  assert.equal(r.ok, true);
  assert.deepEqual(
    {
      mimeType: r.photo.mimeType,
      extension: r.photo.extension,
      width: r.photo.width,
      height: r.photo.height,
      sizeBytes: r.photo.sizeBytes,
    },
    {
      mimeType: "image/jpeg",
      extension: "jpg",
      width: 640,
      height: 480,
      sizeBytes: jpegOk.length,
    },
  );
  pass("valid JPEG accept + metadata");
}

{
  const r = validateListingPhoto({
    bytes: makeJpeg(199, 200),
    declaredMimeType: "image/jpeg",
  });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "DIMENSIONS_TOO_SMALL");
  pass("JPEG DIMENSIONS_TOO_SMALL");
}

{
  const r = validateListingPhoto({
    bytes: makeJpeg(LISTING_PHOTO_MAX_WIDTH + 1, 400),
  });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "DIMENSIONS_TOO_LARGE");
  pass("JPEG DIMENSIONS_TOO_LARGE width");
}

{
  const truncated = jpegOk.slice(0, 8);
  const r = validateListingPhoto({ bytes: truncated });
  assert.equal(r.ok, false);
  assert.ok(
    r.error.code === "TRUNCATED_IMAGE" || r.error.code === "INVALID_IMAGE",
  );
  pass("truncated JPEG rejected");
}

{
  const badLen = Uint8Array.from([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x02, 0x08, 0xff, 0xd9,
  ]);
  const parsed = parseJpegDimensions(badLen);
  assert.equal(parsed.ok, false);
  pass("JPEG invalid segment length");
}

{
  const zero = makeJpeg(0, 480);
  const parsed = parseJpegDimensions(zero);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.code, "INVALID_IMAGE");
  pass("JPEG zero width invalid");
}

{
  // SOS before SOF
  const sos = Uint8Array.from([
    0xff, 0xd8, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00,
  ]);
  const parsed = parseJpegDimensions(sos);
  assert.equal(parsed.ok, false);
  pass("JPEG SOS without SOF rejected");
}

// --- PNG ---
{
  const r = validateListingPhoto({
    bytes: pngOk,
    declaredMimeType: "image/png",
  });
  assert.equal(r.ok, true);
  assert.equal(r.photo.extension, "png");
  assert.equal(r.photo.width, 640);
  assert.equal(r.photo.height, 480);
  pass("valid PNG accept");
}

{
  const shortSig = pngOk.slice(0, 7);
  const r = validateListingPhoto({ bytes: shortSig });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "UNSUPPORTED_CONTENT_TYPE");
  pass("PNG truncated signature rejected");
}

{
  // Wrong IHDR length but enough bytes so parser reaches the length check
  const badIhdrLen = Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...u32be(8),
    0x49, 0x48, 0x44, 0x52,
    ...u32be(10),
    ...u32be(10),
    0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00,
  ]);
  const parsed = parsePngDimensions(badIhdrLen);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.code, "INVALID_IMAGE");
  pass("PNG wrong IHDR length");
}

{
  const zero = makePng(0, 100);
  const parsed = parsePngDimensions(zero);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.code, "INVALID_IMAGE");
  pass("PNG zero dimensions");
}

{
  const tiny = makePng(LISTING_PHOTO_MIN_WIDTH - 1, LISTING_PHOTO_MIN_HEIGHT);
  const r = validateListingPhoto({ bytes: tiny });
  assert.equal(r.error.code, "DIMENSIONS_TOO_SMALL");
  pass("PNG too small");
}

{
  const r = validateListingPhoto({
    bytes: makePng(LISTING_PHOTO_MAX_WIDTH, LISTING_PHOTO_MAX_HEIGHT + 1),
  });
  assert.equal(r.error.code, "DIMENSIONS_TOO_LARGE");
  pass("PNG too large height");
}

// --- WebP ---
{
  const r = validateListingPhoto({
    bytes: webpOk,
    declaredMimeType: "image/webp",
  });
  assert.equal(r.ok, true);
  assert.equal(r.photo.extension, "webp");
  assert.equal(r.photo.width, 640);
  assert.equal(r.photo.height, 480);
  pass("valid WebP VP8X accept");
}

{
  const r = validateListingPhoto({
    bytes: webpLossless,
    declaredMimeType: "image/webp",
  });
  assert.equal(r.ok, true);
  assert.equal(r.photo.width, 320);
  assert.equal(r.photo.height, 240);
  pass("valid WebP VP8L accept");
}

{
  const r = validateListingPhoto({
    bytes: webpLossy,
    declaredMimeType: "image/webp",
  });
  assert.equal(r.ok, true);
  assert.deepEqual(
    {
      mimeType: r.photo.mimeType,
      extension: r.photo.extension,
      width: r.photo.width,
      height: r.photo.height,
      sizeBytes: r.photo.sizeBytes,
    },
    {
      mimeType: "image/webp",
      extension: "webp",
      width: 640,
      height: 480,
      sizeBytes: webpLossy.length,
    },
  );
  pass("valid WebP VP8 lossy accept + metadata");
}

{
  const r = validateListingPhoto({
    bytes: webpLossy,
    declaredMimeType: "image/jpeg",
  });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "MIME_MISMATCH");
  pass("WebP VP8 lossy MIME mismatch");
}

{
  // VP8 with invalid start code
  const chunkData = [
    0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, // bad start code (not 9d 01 2a)
    ...u16le(640),
    ...u16le(480),
  ];
  const chunk = Uint8Array.from([
    0x56, 0x50, 0x38, 0x20,
    ...u32le(chunkData.length),
    ...chunkData,
  ]);
  const payload = Uint8Array.from([0x57, 0x45, 0x42, 0x50, ...chunk]);
  const bad = wrapRiff(payload);
  const parsed = parseWebpDimensions(bad);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.code, "INVALID_IMAGE");
  pass("WebP VP8 invalid start code rejected");
}

{
  // Truncated VP8 payload (header claims 10 bytes, only 4 present)
  const chunk = Uint8Array.from([
    0x56, 0x50, 0x38, 0x20,
    ...u32le(10),
    0x00, 0x00, 0x00, 0x9d,
  ]);
  const payload = Uint8Array.from([0x57, 0x45, 0x42, 0x50, ...chunk]);
  const truncated = wrapRiff(payload);
  const parsed = parseWebpDimensions(truncated);
  assert.equal(parsed.ok, false);
  assert.ok(
    parsed.code === "TRUNCATED_IMAGE" || parsed.code === "INVALID_IMAGE",
  );
  pass("WebP VP8 truncated payload rejected");
}

{
  // WEBP container without dimension chunk
  const payload = Uint8Array.from([
    0x57, 0x45, 0x42, 0x50,
    0x45, 0x58, 0x49, 0x46, // EXIF-like unknown
    ...u32le(4),
    0x00, 0x00, 0x00, 0x00,
  ]);
  const buf = wrapRiff(payload);
  const parsed = parseWebpDimensions(buf);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.code, "INVALID_IMAGE");
  pass("WebP without dimension chunk rejected");
}

{
  const truncated = webpOk.slice(0, 20);
  const r = validateListingPhoto({ bytes: truncated });
  assert.equal(r.ok, false);
  assert.ok(
    r.error.code === "TRUNCATED_IMAGE" || r.error.code === "INVALID_IMAGE",
  );
  pass("truncated WebP rejected");
}

{
  // Inflated RIFF size (> buffer)
  const bad = Uint8Array.from(webpOk);
  bad[4] = 0xff;
  bad[5] = 0xff;
  bad[6] = 0xff;
  bad[7] = 0x7f;
  const parsed = parseWebpDimensions(bad);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.code, "TRUNCATED_IMAGE");
  pass("WebP RIFF size greater than buffer");
}

{
  const r = validateListingPhoto({
    bytes: makeWebpVp8x(100, 100),
  });
  assert.equal(r.error.code, "DIMENSIONS_TOO_SMALL");
  pass("WebP too small");
}

// --- WebP RIFF container bound ---
{
  // Exact RIFF size covering valid VP8X
  const exact = makeWebpVp8x(640, 480);
  const riffPayloadSize =
    exact[4] | (exact[5] << 8) | (exact[6] << 16) | (exact[7] << 24);
  assert.equal(8 + riffPayloadSize, exact.length);
  const r = validateListingPhoto({
    bytes: exact,
    declaredMimeType: "image/webp",
  });
  assert.equal(r.ok, true);
  pass("WebP RIFF exact size accept");
}

{
  // RIFF size=4 (only WEBP) + external VP8X must reject (reviewer probe)
  const trailing = vp8xChunk(640, 480);
  const undersize = concatBytes(
    wrapRiff(Uint8Array.from([0x57, 0x45, 0x42, 0x50]), 4),
    trailing,
  );
  const parsed = parseWebpDimensions(undersize);
  assert.equal(parsed.ok, false);
  assert.ok(
    parsed.code === "INVALID_IMAGE" || parsed.code === "TRUNCATED_IMAGE",
  );
  const r = validateListingPhoto({ bytes: undersize });
  assert.equal(r.ok, false);
  assert.ok(
    r.error.code === "INVALID_IMAGE" || r.error.code === "TRUNCATED_IMAGE",
  );
  pass("WebP RIFF undersize + trailing VP8X rejected");
}

{
  // VP8 trailing outside RIFF
  const vp8Chunk = Uint8Array.from([
    0x56, 0x50, 0x38, 0x20,
    ...u32le(10),
    0x00, 0x00, 0x00, 0x9d, 0x01, 0x2a,
    ...u16le(640),
    ...u16le(480),
  ]);
  const buf = concatBytes(
    wrapRiff(Uint8Array.from([0x57, 0x45, 0x42, 0x50]), 4),
    vp8Chunk,
  );
  const parsed = parseWebpDimensions(buf);
  assert.equal(parsed.ok, false);
  pass("WebP RIFF undersize + trailing VP8 rejected");
}

{
  // VP8L trailing outside RIFF
  const w = 320 - 1;
  const h = 240 - 1;
  const b1 = w & 0xff;
  const b2 = ((w >> 8) & 0x3f) | ((h & 0x3) << 6);
  const b3 = (h >> 2) & 0xff;
  const b4 = (h >> 10) & 0x0f;
  const vp8lChunk = Uint8Array.from([
    0x56, 0x50, 0x38, 0x4c,
    ...u32le(5),
    0x2f, b1, b2, b3, b4,
  ]);
  const buf = concatBytes(
    wrapRiff(Uint8Array.from([0x57, 0x45, 0x42, 0x50]), 4),
    vp8lChunk,
  );
  const parsed = parseWebpDimensions(buf);
  assert.equal(parsed.ok, false);
  pass("WebP RIFF undersize + trailing VP8L rejected");
}

{
  // Valid RIFF + trailing garbage / fake dims chunk — trailing ignored
  const valid = makeWebpVp8x(640, 480);
  const withTrailing = concatBytes(
    valid,
    vp8xChunk(9999, 9999),
    new TextEncoder().encode("NOT-A-CHUNK"),
  );
  const r = validateListingPhoto({
    bytes: withTrailing,
    declaredMimeType: "image/webp",
  });
  assert.equal(r.ok, true);
  assert.equal(r.photo.width, 640);
  assert.equal(r.photo.height, 480);
  assert.equal(r.photo.sizeBytes, withTrailing.length);
  pass("WebP valid RIFF trailing bytes ignored");
}

{
  // Chunk header crosses riffEnd (4 bytes of header inside, 4 outside)
  const payload = Uint8Array.from([
    0x57, 0x45, 0x42, 0x50,
    0x56, 0x50, 0x38, 0x58, // partial "VP8X" fourcc only
  ]);
  // riffPayloadSize = 4 (WEBP) + 4 = 8 → riffEnd cuts mid-header
  const buf = wrapRiff(payload, 8);
  const parsed = parseWebpDimensions(buf);
  assert.equal(parsed.ok, false);
  assert.ok(
    parsed.code === "INVALID_IMAGE" || parsed.code === "TRUNCATED_IMAGE",
  );
  pass("WebP chunk header crossing riffEnd rejected");
}

{
  // Payload crosses riffEnd: header fits, declared chunk size overflows container
  const payload = Uint8Array.from([
    0x57, 0x45, 0x42, 0x50,
    0x56, 0x50, 0x38, 0x58, // VP8X
    ...u32le(10),
    0x00, 0x00, 0x00, 0x00,
    ...u24le(639),
    ...u24le(479),
  ]);
  // Claim riff only covers WEBP + fourcc + size (12) — payload of VP8X overflows
  const buf = wrapRiff(payload, 12);
  const parsed = parseWebpDimensions(buf);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.code, "TRUNCATED_IMAGE");
  pass("WebP chunk payload crossing riffEnd rejected");
}

{
  // Padding crosses riffEnd: odd-sized unknown chunk whose pad byte is past riffEnd
  const oddData = [0xaa]; // size 1 → needs 1 pad byte
  const payload = Uint8Array.from([
    0x57, 0x45, 0x42, 0x50,
    0x45, 0x58, 0x49, 0x46, // EXIF-like
    ...u32le(oddData.length),
    ...oddData,
    // deliberately omit pad byte from buffer; riff size ends at last data byte
  ]);
  // payload length includes WEBP(4)+header(8)+1 data = 13; no pad
  const buf = wrapRiff(payload, payload.length);
  const parsed = parseWebpDimensions(buf);
  assert.equal(parsed.ok, false);
  assert.ok(
    parsed.code === "TRUNCATED_IMAGE" || parsed.code === "INVALID_IMAGE",
  );
  pass("WebP padding crossing riffEnd rejected");
}

{
  // RIFF size smaller than needed for WEBP form type alone is already INVALID
  // (riffPayloadSize < 4). Also cover size that claims WEBP but cuts before chunks
  // with only trailing containing a recognized chunk — covered above.
  const onlyWebp = wrapRiff(Uint8Array.from([0x57, 0x45, 0x42, 0x50]), 4);
  const parsed = parseWebpDimensions(onlyWebp);
  assert.equal(parsed.ok, false);
  assert.ok(
    parsed.code === "INVALID_IMAGE" || parsed.code === "TRUNCATED_IMAGE",
  );
  pass("WebP RIFF with only WEBP (no dim chunk) rejected");
}

// --- Extension / filename trust ---
{
  const r = validateListingPhoto({
    bytes: pngOk,
    declaredMimeType: "image/png",
    originalFileName: "evil.exe.jpg",
  });
  assert.equal(r.ok, true);
  assert.equal(r.photo.extension, "png");
  pass("extension from content not filename");
}

{
  const r = validateListingPhoto({
    bytes: jpegOk,
    declaredMimeType: "image/jpeg",
    originalFileName: "photo.webp",
  });
  assert.equal(r.ok, true);
  assert.equal(r.photo.extension, "jpg");
  pass("JPEG extension jpg despite .webp name");
}

// --- Max pixels ---
{
  // 8000x8000 = 64MP > 36MP
  const r = validateListingPhoto({
    bytes: makeJpeg(8000, 8000),
  });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "DIMENSIONS_TOO_LARGE");
  pass("max pixels gate");
}

{
  // Boundary: exactly at max dimension and under pixel cap
  // 6000x6000 = 36MP exactly
  const r = validateListingPhoto({
    bytes: makePng(6000, 6000),
    declaredMimeType: "image/png",
  });
  assert.equal(r.ok, true);
  assert.equal(r.photo.width * r.photo.height, LISTING_PHOTO_MAX_PIXELS);
  pass("exact max pixels accepted");
}

// --- Determinism ---
{
  const a = validateListingPhoto({
    bytes: jpegOk,
    declaredMimeType: "image/jpeg",
    originalFileName: "a.jpg",
  });
  const b = validateListingPhoto({
    bytes: jpegOk,
    declaredMimeType: "image/jpeg",
    originalFileName: "b.png",
  });
  assert.deepEqual(a, b);
  pass("deterministic result ignores filename");
}

// --- Safe messages (no binary/stack/path leakage) ---
{
  const r = validateListingPhoto({
    bytes: Uint8Array.from([0xff, 0xd8, 0xff]),
  });
  assert.equal(r.ok, false);
  assert.equal(typeof r.error.message, "string");
  assert.ok(!r.error.message.includes("\0"));
  assert.ok(!r.error.message.includes("node_modules"));
  assert.ok(!r.error.message.includes("C:\\"));
  assert.ok(!/stack|at\s+\w+\s+\(/i.test(r.error.message));
  pass("safe public error messages");
}

// --- Light seeded fuzz ---
{
  function mulberry32(seed) {
    let t = seed >>> 0;
    return function () {
      t = (t + 0x6d2b79f5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  const bases = [jpegOk, pngOk, webpOk, webpLossless];
  const rand = mulberry32(0x41424142);
  let fuzzRuns = 0;
  for (let i = 0; i < 80; i++) {
    const base = bases[i % bases.length];
    const clone = new Uint8Array(base);
    const mutations = 1 + Math.floor(rand() * 5);
    for (let m = 0; m < mutations; m++) {
      const idx = Math.floor(rand() * clone.length);
      clone[idx] = Math.floor(rand() * 256);
    }
    const result = validateListingPhoto({ bytes: clone });
    assert.ok(result.ok === true || result.ok === false);
    if (!result.ok) {
      assert.ok(typeof result.error.code === "string");
      assert.ok(typeof result.error.message === "string");
      assert.ok(
        result.error.message ===
          LISTING_PHOTO_VALIDATION_MESSAGES[result.error.code],
      );
    } else {
      assert.ok(result.photo.width >= LISTING_PHOTO_MIN_WIDTH);
      assert.ok(result.photo.height >= LISTING_PHOTO_MIN_HEIGHT);
    }
    fuzzRuns += 1;
  }
  assert.equal(fuzzRuns, 80);
  pass("seeded fuzz does not throw / keeps safe errors");
}

// Boundary min accepted
{
  const r = validateListingPhoto({
    bytes: makeJpeg(LISTING_PHOTO_MIN_WIDTH, LISTING_PHOTO_MIN_HEIGHT),
  });
  assert.equal(r.ok, true);
  pass("min dimensions accepted");
}

console.log(`\n${passed} assertions passed.`);
