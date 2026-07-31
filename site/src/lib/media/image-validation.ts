/**
 * Server-side listing photo validation (Phase 4.2).
 *
 * Server-only convention: do not import from Client Components.
 * Validates declared MIME (untrusted), magic bytes, structural parse for
 * dimensions, size/dimension limits. No pixel decode, EXIF, transform, or Storage.
 */

import {
  LISTING_PHOTO_MAX_BYTES,
  LISTING_PHOTO_MAX_HEIGHT,
  LISTING_PHOTO_MAX_PIXELS,
  LISTING_PHOTO_MAX_WIDTH,
  LISTING_PHOTO_MIME_TO_EXTENSION,
  LISTING_PHOTO_MIN_HEIGHT,
  LISTING_PHOTO_MIN_WIDTH,
  LISTING_PHOTO_VALIDATION_MESSAGES,
  isAllowedListingPhotoMime,
  normalizeDeclaredMimeType,
  type ListingPhotoMimeType,
  type ListingPhotoValidationError,
  type ListingPhotoValidationErrorCode,
  type ListingPhotoValidationResult,
  type ValidateListingPhotoInput,
} from "./listing-photo-contract";

const JPEG_SOI_0 = 0xff;
const JPEG_SOI_1 = 0xd8;
const MAX_JPEG_SEGMENTS = 4096;

const PNG_SIGNATURE = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

type ContentKind = ListingPhotoMimeType;

type ParseOk = { ok: true; width: number; height: number };
type ParseFail = {
  ok: false;
  code: Extract<
    ListingPhotoValidationErrorCode,
    "INVALID_IMAGE" | "TRUNCATED_IMAGE"
  >;
};
type ParseResult = ParseOk | ParseFail;

function fail(
  code: ListingPhotoValidationErrorCode,
): ListingPhotoValidationResult {
  const error: ListingPhotoValidationError = {
    code,
    message: LISTING_PHOTO_VALIDATION_MESSAGES[code],
  };
  return { ok: false, error };
}

function readU16BE(bytes: Uint8Array, offset: number): number | null {
  if (offset + 2 > bytes.length) return null;
  return (bytes[offset]! << 8) | bytes[offset + 1]!;
}

function readU32BE(bytes: Uint8Array, offset: number): number | null {
  if (offset + 4 > bytes.length) return null;
  return (
    ((bytes[offset]! << 24) |
      (bytes[offset + 1]! << 16) |
      (bytes[offset + 2]! << 8) |
      bytes[offset + 3]!) >>>
    0
  );
}

function readU24LE(bytes: Uint8Array, offset: number): number | null {
  if (offset + 3 > bytes.length) return null;
  return bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16);
}

function readU16LE(bytes: Uint8Array, offset: number): number | null {
  if (offset + 2 > bytes.length) return null;
  return bytes[offset]! | (bytes[offset + 1]! << 8);
}

function startsWith(bytes: Uint8Array, sig: Uint8Array): boolean {
  if (bytes.length < sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[i] !== sig[i]) return false;
  }
  return true;
}

function asciiEquals(
  bytes: Uint8Array,
  offset: number,
  expected: string,
): boolean {
  if (offset + expected.length > bytes.length) return false;
  for (let i = 0; i < expected.length; i++) {
    if (bytes[offset + i] !== expected.charCodeAt(i)) return false;
  }
  return true;
}

/** Identify content family from magic bytes only (no deep parse). */
function detectContentKind(bytes: Uint8Array): ContentKind | null {
  if (bytes.length >= 3 && bytes[0] === JPEG_SOI_0 && bytes[1] === JPEG_SOI_1 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (startsWith(bytes, PNG_SIGNATURE)) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    asciiEquals(bytes, 0, "RIFF") &&
    asciiEquals(bytes, 8, "WEBP")
  ) {
    return "image/webp";
  }
  return null;
}

function isSofMarker(marker: number): boolean {
  // SOF0–SOF3, SOF5–SOF7, SOF9–SOF11, SOF13–SOF15 (exclude DHT/DAC/JPG etc.)
  return (
    (marker >= 0xc0 && marker <= 0xc3) ||
    (marker >= 0xc5 && marker <= 0xc7) ||
    (marker >= 0xc9 && marker <= 0xcb) ||
    (marker >= 0xcd && marker <= 0xcf)
  );
}

function parseJpegDimensions(bytes: Uint8Array): ParseResult {
  if (bytes.length < 4) return { ok: false, code: "TRUNCATED_IMAGE" };
  if (!(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) {
    return { ok: false, code: "INVALID_IMAGE" };
  }

  let offset = 2;
  for (let i = 0; i < MAX_JPEG_SEGMENTS; i++) {
    if (offset >= bytes.length) return { ok: false, code: "TRUNCATED_IMAGE" };

    // Skip fill bytes (FF padding)
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= bytes.length) return { ok: false, code: "TRUNCATED_IMAGE" };

    const marker = bytes[offset]!;
    offset += 1;

    // Standalone markers without length
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }
    if (marker === 0xd9) {
      // EOI without SOF
      return { ok: false, code: "INVALID_IMAGE" };
    }
    if (marker === 0xd8) {
      return { ok: false, code: "INVALID_IMAGE" };
    }

    const length = readU16BE(bytes, offset);
    if (length == null) return { ok: false, code: "TRUNCATED_IMAGE" };
    if (length < 2) return { ok: false, code: "INVALID_IMAGE" };

    const segmentStart = offset + 2;
    const segmentEnd = offset + length;
    if (segmentEnd > bytes.length) return { ok: false, code: "TRUNCATED_IMAGE" };

    if (marker === 0xda) {
      // Start of Scan — entropy-coded data follows; SOF must already exist
      return { ok: false, code: "INVALID_IMAGE" };
    }

    if (isSofMarker(marker)) {
      // SOF: [P][Yhi Ylo][Xhi Xlo][Nf]...
      if (length < 8) return { ok: false, code: "INVALID_IMAGE" };
      const height = readU16BE(bytes, segmentStart + 1);
      const width = readU16BE(bytes, segmentStart + 3);
      if (height == null || width == null) {
        return { ok: false, code: "TRUNCATED_IMAGE" };
      }
      if (width === 0 || height === 0) {
        return { ok: false, code: "INVALID_IMAGE" };
      }
      return { ok: true, width, height };
    }

    offset = segmentEnd;
  }

  return { ok: false, code: "INVALID_IMAGE" };
}

function parsePngDimensions(bytes: Uint8Array): ParseResult {
  if (!startsWith(bytes, PNG_SIGNATURE)) {
    return { ok: false, code: "INVALID_IMAGE" };
  }
  // signature (8) + length(4) + type(4) + IHDR data(13) + crc(4) = 33 minimum
  if (bytes.length < 33) return { ok: false, code: "TRUNCATED_IMAGE" };

  const chunkLength = readU32BE(bytes, 8);
  if (chunkLength == null) return { ok: false, code: "TRUNCATED_IMAGE" };
  if (chunkLength !== 13) return { ok: false, code: "INVALID_IMAGE" };
  if (!asciiEquals(bytes, 12, "IHDR")) {
    return { ok: false, code: "INVALID_IMAGE" };
  }

  const width = readU32BE(bytes, 16);
  const height = readU32BE(bytes, 20);
  if (width == null || height == null) {
    return { ok: false, code: "TRUNCATED_IMAGE" };
  }
  if (width === 0 || height === 0) {
    return { ok: false, code: "INVALID_IMAGE" };
  }
  // Ensure IHDR payload + CRC bytes exist (do not trust declared length alone)
  if (bytes.length < 8 + 4 + 4 + 13 + 4) {
    return { ok: false, code: "TRUNCATED_IMAGE" };
  }
  return { ok: true, width, height };
}

function parseWebpDimensions(bytes: Uint8Array): ParseResult {
  if (bytes.length < 16) return { ok: false, code: "TRUNCATED_IMAGE" };
  if (!asciiEquals(bytes, 0, "RIFF") || !asciiEquals(bytes, 8, "WEBP")) {
    return { ok: false, code: "INVALID_IMAGE" };
  }

  // RIFF chunk size is little-endian (bytes after the size field).
  const riffPayloadSize =
    bytes[4]! |
    (bytes[5]! << 8) |
    (bytes[6]! << 16) |
    (bytes[7]! << 24);
  if (riffPayloadSize < 4) return { ok: false, code: "INVALID_IMAGE" };

  // Logical end of the RIFF container. Trailing bytes past riffEnd are ignored
  // and must never be treated as WebP chunks.
  const riffEnd = 8 + riffPayloadSize;
  if (riffEnd > bytes.length) {
    return { ok: false, code: "TRUNCATED_IMAGE" };
  }

  let offset = 12;
  const maxChunks = 64;
  for (let i = 0; i < maxChunks && offset + 8 <= riffEnd; i++) {
    const fourcc =
      String.fromCharCode(
        bytes[offset]!,
        bytes[offset + 1]!,
        bytes[offset + 2]!,
        bytes[offset + 3]!,
      );
    const chunkSize =
      bytes[offset + 4]! |
      (bytes[offset + 5]! << 8) |
      (bytes[offset + 6]! << 16) |
      (bytes[offset + 7]! << 24);
    if (chunkSize < 0 || chunkSize > 0x7fffffff) {
      return { ok: false, code: "INVALID_IMAGE" };
    }
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkSize;
    // Payload must lie wholly inside the declared RIFF container.
    if (dataEnd > riffEnd) return { ok: false, code: "TRUNCATED_IMAGE" };

    if (fourcc === "VP8X") {
      if (chunkSize < 10) return { ok: false, code: "INVALID_IMAGE" };
      const wMinus1 = readU24LE(bytes, dataStart + 4);
      const hMinus1 = readU24LE(bytes, dataStart + 7);
      if (wMinus1 == null || hMinus1 == null) {
        return { ok: false, code: "TRUNCATED_IMAGE" };
      }
      const width = wMinus1 + 1;
      const height = hMinus1 + 1;
      if (width <= 0 || height <= 0) {
        return { ok: false, code: "INVALID_IMAGE" };
      }
      return { ok: true, width, height };
    }

    if (fourcc === "VP8L") {
      // signature 0x2f, then 14-bit width-1, 14-bit height-1
      if (chunkSize < 5) return { ok: false, code: "INVALID_IMAGE" };
      if (bytes[dataStart] !== 0x2f) {
        return { ok: false, code: "INVALID_IMAGE" };
      }
      const b1 = bytes[dataStart + 1]!;
      const b2 = bytes[dataStart + 2]!;
      const b3 = bytes[dataStart + 3]!;
      const b4 = bytes[dataStart + 4]!;
      const width = 1 + (((b2 & 0x3f) << 8) | b1);
      const height =
        1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
      if (width <= 0 || height <= 0) {
        return { ok: false, code: "INVALID_IMAGE" };
      }
      return { ok: true, width, height };
    }

    if (fourcc === "VP8 ") {
      // Lossy bitstream: frame tag (3) + start code (3) + width/height (4) for keyframe
      if (chunkSize < 10) return { ok: false, code: "INVALID_IMAGE" };
      const frameTag =
        bytes[dataStart]! |
        (bytes[dataStart + 1]! << 8) |
        (bytes[dataStart + 2]! << 16);
      const keyFrame = (frameTag & 0x1) === 0;
      if (!keyFrame) return { ok: false, code: "INVALID_IMAGE" };
      // start code 9d 01 2a
      if (
        bytes[dataStart + 3] !== 0x9d ||
        bytes[dataStart + 4] !== 0x01 ||
        bytes[dataStart + 5] !== 0x2a
      ) {
        return { ok: false, code: "INVALID_IMAGE" };
      }
      const rawW = readU16LE(bytes, dataStart + 6);
      const rawH = readU16LE(bytes, dataStart + 8);
      if (rawW == null || rawH == null) {
        return { ok: false, code: "TRUNCATED_IMAGE" };
      }
      const width = rawW & 0x3fff;
      const height = rawH & 0x3fff;
      if (width === 0 || height === 0) {
        return { ok: false, code: "INVALID_IMAGE" };
      }
      return { ok: true, width, height };
    }

    // Skip unknown chunk (padded to even size per RIFF). Padding must not
    // extend past the declared container end.
    const padded = chunkSize + (chunkSize & 1);
    const nextOffset = dataStart + padded;
    if (nextOffset > riffEnd) {
      return { ok: false, code: "TRUNCATED_IMAGE" };
    }
    offset = nextOffset;
  }

  // Generic RIFF or WEBP without a dimension-bearing chunk inside riffEnd
  return { ok: false, code: "INVALID_IMAGE" };
}

function parseDimensions(
  kind: ContentKind,
  bytes: Uint8Array,
): ParseResult {
  switch (kind) {
    case "image/jpeg":
      return parseJpegDimensions(bytes);
    case "image/png":
      return parsePngDimensions(bytes);
    case "image/webp":
      return parseWebpDimensions(bytes);
  }
}

function checkDimensions(
  width: number,
  height: number,
): ListingPhotoValidationErrorCode | null {
  if (
    width < LISTING_PHOTO_MIN_WIDTH ||
    height < LISTING_PHOTO_MIN_HEIGHT
  ) {
    return "DIMENSIONS_TOO_SMALL";
  }
  if (
    width > LISTING_PHOTO_MAX_WIDTH ||
    height > LISTING_PHOTO_MAX_HEIGHT
  ) {
    return "DIMENSIONS_TOO_LARGE";
  }
  const pixels = width * height;
  if (pixels > LISTING_PHOTO_MAX_PIXELS) {
    return "DIMENSIONS_TOO_LARGE";
  }
  return null;
}

/**
 * Validate listing photo bytes. Derives MIME + extension from content only.
 * Filename is never trusted. Declared MIME is untrusted and checked for
 * allowlist + coherence when present.
 */
export function validateListingPhoto(
  input: ValidateListingPhotoInput,
): ListingPhotoValidationResult {
  const bytes = input.bytes;

  if (!(bytes instanceof Uint8Array)) {
    return fail("INVALID_IMAGE");
  }

  if (bytes.length === 0) {
    return fail("EMPTY_FILE");
  }

  if (bytes.length > LISTING_PHOTO_MAX_BYTES) {
    return fail("FILE_TOO_LARGE");
  }

  const declared = normalizeDeclaredMimeType(input.declaredMimeType);

  if (declared != null && !isAllowedListingPhotoMime(declared)) {
    return fail("UNSUPPORTED_DECLARED_MIME");
  }

  const kind = detectContentKind(bytes);
  if (kind == null) {
    return fail("UNSUPPORTED_CONTENT_TYPE");
  }

  const parsed = parseDimensions(kind, bytes);
  if (!parsed.ok) {
    return fail(parsed.code);
  }

  if (declared != null && declared !== kind) {
    return fail("MIME_MISMATCH");
  }

  const dimError = checkDimensions(parsed.width, parsed.height);
  if (dimError) {
    return fail(dimError);
  }

  const mimeType: ListingPhotoMimeType = kind;
  return {
    ok: true,
    photo: {
      mimeType,
      extension: LISTING_PHOTO_MIME_TO_EXTENSION[mimeType],
      sizeBytes: bytes.length,
      width: parsed.width,
      height: parsed.height,
    },
  };
}

/** Exported for focused unit coverage of parsers (still server-only). */
export const __imageValidationInternals = {
  detectContentKind,
  parseJpegDimensions,
  parsePngDimensions,
  parseWebpDimensions,
};
