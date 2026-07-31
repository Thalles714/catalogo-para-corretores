/**
 * Home Destaques exclusive image upload / replace / remove.
 * Bucket: home-highlights. Paths never enter listing_photos or listing-images.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { validateListingPhoto } from "./image-validation";
import {
  hasValidHomeHighlightDimensions,
  HOME_HIGHLIGHT_MAX_BYTES,
  HOME_HIGHLIGHT_IMAGE_MESSAGES,
} from "./home-highlight-contract";
import {
  LISTING_PHOTO_ALT_TEXT_MAX_LENGTH,
  LISTING_PHOTO_MIME_TO_EXTENSION,
  type ListingPhotoExtension,
} from "./listing-photo-contract";
import type { Database } from "@/types/database";

export const HOME_HIGHLIGHTS_BUCKET = "home-highlights";

export type HomeHighlightSlot = 1 | 2;

export type HomeHighlightUploadResult =
  | {
      ok: true;
      slot: HomeHighlightSlot;
      storagePath: string;
      altText: string | null;
    }
  | {
      ok: false;
      code:
        | "FORBIDDEN"
        | "VALIDATION"
        | "SLOT_MISSING"
        | "STORAGE_FAILED"
        | "METADATA_FAILED"
        | "COMPENSATION_FAILED";
      message: string;
    };

export type HomeHighlightRemoveResult =
  | { ok: true; slot: HomeHighlightSlot; alreadyEmpty: boolean }
  | {
      ok: false;
      code: "FORBIDDEN" | "SLOT_MISSING" | "METADATA_FAILED" | "STORAGE_FAILED";
      message: string;
    };

export function buildHomeHighlightStoragePath(
  slot: HomeHighlightSlot,
  objectId: string,
  extension: ListingPhotoExtension,
): string {
  return `${slot}/${objectId}.${extension}`;
}

export function isHomeHighlightStoragePathValid(
  slot: HomeHighlightSlot,
  storagePath: string,
): boolean {
  const re = new RegExp(
    `^${slot}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|jpeg|png|webp)$`,
    "i",
  );
  return re.test(storagePath);
}

function parseAlt(
  raw: string | null | undefined,
): { ok: true; value: string | null } | { ok: false } {
  if (raw == null) return { ok: true, value: null };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (trimmed.length > LISTING_PHOTO_ALT_TEXT_MAX_LENGTH) return { ok: false };
  return { ok: true, value: trimmed };
}

async function ensureSlotRow(
  supabase: SupabaseClient<Database>,
  slot: HomeHighlightSlot,
): Promise<{ ok: true; previousPath: string | null } | { ok: false; message: string }> {
  const { data: slotRow, error: slotError } = await supabase
    .from("home_hero_slots")
    .select("slot, highlight_storage_path")
    .eq("slot", slot)
    .maybeSingle();

  if (slotError) {
    return { ok: false, message: "Não foi possível carregar o destaque." };
  }

  if (slotRow) {
    return { ok: true, previousPath: slotRow.highlight_storage_path };
  }

  const { error: insertError } = await supabase.from("home_hero_slots").insert({
    slot,
    is_active: false,
    layout: slot === 1 ? "left_content" : "right_content",
    title: null,
    highlight_storage_path: null,
    highlight_alt_text: null,
  });

  if (insertError) {
    return { ok: false, message: "Não foi possível criar o slot de destaque." };
  }

  return { ok: true, previousPath: null };
}

export async function uploadHomeHighlightImage(input: {
  supabase: SupabaseClient<Database>;
  slot: HomeHighlightSlot;
  file: Blob;
  declaredMimeType?: string | null;
  originalFileName?: string | null;
  altText?: string | null;
  randomUUID?: () => string;
}): Promise<HomeHighlightUploadResult> {
  // Only touch highlight_alt_text when the caller passes altText (including "").
  // Omit the key on image-only replace so admin-edited alt is preserved (B6.3).
  let altForMeta: string | null | undefined = undefined;
  if (input.altText !== undefined) {
    const alt = parseAlt(input.altText);
    if (!alt.ok) {
      return {
        ok: false,
        code: "VALIDATION",
        message: "Texto alternativo inválido.",
      };
    }
    altForMeta = alt.value;
  }

  const ensured = await ensureSlotRow(input.supabase, input.slot);
  if (!ensured.ok) {
    return { ok: false, code: "METADATA_FAILED", message: ensured.message };
  }

  const bytes = new Uint8Array(await input.file.arrayBuffer());
  const validated = validateListingPhoto({
    bytes,
    declaredMimeType: input.declaredMimeType,
    originalFileName: input.originalFileName,
  });
  if (!validated.ok) {
    return {
      ok: false,
      code: "VALIDATION",
      message: validated.error.message,
    };
  }

  if (validated.photo.sizeBytes > HOME_HIGHLIGHT_MAX_BYTES) {
    return {
      ok: false,
      code: "VALIDATION",
      message: HOME_HIGHLIGHT_IMAGE_MESSAGES.FILE_TOO_LARGE,
    };
  }

  if (
    !hasValidHomeHighlightDimensions(
      validated.photo.width,
      validated.photo.height,
    )
  ) {
    return {
      ok: false,
      code: "VALIDATION",
      message: HOME_HIGHLIGHT_IMAGE_MESSAGES.DIMENSIONS_TOO_SMALL,
    };
  }

  const objectId = (input.randomUUID ?? (() => crypto.randomUUID()))();
  const extension =
    LISTING_PHOTO_MIME_TO_EXTENSION[validated.photo.mimeType];
  const storagePath = buildHomeHighlightStoragePath(
    input.slot,
    objectId,
    extension,
  );
  if (!isHomeHighlightStoragePathValid(input.slot, storagePath)) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Caminho de imagem do destaque inválido.",
    };
  }

  const previousPath = ensured.previousPath;

  const { error: uploadError } = await input.supabase.storage
    .from(HOME_HIGHLIGHTS_BUCKET)
    .upload(storagePath, bytes, {
      contentType: validated.photo.mimeType,
      upsert: false,
    });

  if (uploadError) {
    return {
      ok: false,
      code: "STORAGE_FAILED",
      message: "Não foi possível enviar a imagem do destaque.",
    };
  }

  const metadataUpdate: {
    highlight_storage_path: string;
    highlight_alt_text?: string | null;
  } = {
    highlight_storage_path: storagePath,
  };
  if (altForMeta !== undefined) {
    metadataUpdate.highlight_alt_text = altForMeta;
  }

  const { error: updateError } = await input.supabase
    .from("home_hero_slots")
    .update(metadataUpdate)
    .eq("slot", input.slot);

  if (updateError) {
    const { error: cleanupError } = await input.supabase.storage
      .from(HOME_HIGHLIGHTS_BUCKET)
      .remove([storagePath]);
    if (cleanupError) {
      return {
        ok: false,
        code: "COMPENSATION_FAILED",
        message:
          "A imagem foi enviada, mas não gravou no destaque. Contate o suporte.",
      };
    }
    return {
      ok: false,
      code: "METADATA_FAILED",
      message: "Não foi possível salvar a imagem do destaque.",
    };
  }

  if (previousPath && previousPath !== storagePath) {
    await input.supabase.storage
      .from(HOME_HIGHLIGHTS_BUCKET)
      .remove([previousPath]);
  }

  return {
    ok: true,
    slot: input.slot,
    storagePath,
    altText: altForMeta === undefined ? null : altForMeta,
  };
}

/**
 * Same FormData contract as `uploadHeroSlotImageAction` / admin "Trocar imagem".
 * `altText` is applied only when the form field is present (string); omitted
 * otherwise so admin-edited alt is preserved on image-only replace.
 */
export async function uploadHomeHighlightImageFromFormData(input: {
  supabase: SupabaseClient<Database>;
  slot: HomeHighlightSlot;
  formData: FormData;
  randomUUID?: () => string;
}): Promise<HomeHighlightUploadResult> {
  const file = input.formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Selecione uma imagem para o destaque.",
    };
  }

  const altRaw = input.formData.get("altText");
  return uploadHomeHighlightImage({
    supabase: input.supabase,
    slot: input.slot,
    file,
    declaredMimeType: file.type,
    originalFileName: file.name,
    ...(typeof altRaw === "string" ? { altText: altRaw } : {}),
    randomUUID: input.randomUUID,
  });
}

export type HomeHighlightBannerRow = {
  slot: number;
  is_active: boolean;
  layout: Database["public"]["Tables"]["home_hero_slots"]["Row"]["layout"];
  eyebrow: string | null;
  title: string | null;
  body: string | null;
  price_label: string | null;
  cta_enabled: boolean;
  cta_label: string | null;
  cta_kind: Database["public"]["Tables"]["home_hero_slots"]["Row"]["cta_kind"];
  cta_url: string | null;
  highlight_storage_path: string | null;
  highlight_alt_text: string | null;
  starts_at: string | null;
  ends_at: string | null;
};

export type HomeHighlightSwapResult =
  | { ok: true; pathsCreated: string[]; pathsRemoved: string[] }
  | {
      ok: false;
      code: "METADATA_FAILED" | "STORAGE_FAILED" | "COMPENSATION_FAILED";
      message: string;
    };

function extensionFromHighlightPath(
  storagePath: string,
): ListingPhotoExtension | null {
  const match = storagePath.match(/\.(jpg|jpeg|png|webp)$/i);
  if (!match) return null;
  const raw = match[1].toLowerCase();
  if (raw === "jpeg") return "jpg";
  if (raw === "jpg" || raw === "png" || raw === "webp") return raw;
  return null;
}

function mimeFromHighlightExtension(ext: ListingPhotoExtension): string {
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  return "image/jpeg";
}

/**
 * Copy a highlight object into a new path under `toSlot` (constraint: {slot}/uuid.ext).
 * Does not delete the source; caller owns cleanup.
 */
async function copyHighlightToSlotPath(input: {
  supabase: SupabaseClient<Database>;
  fromPath: string;
  toSlot: HomeHighlightSlot;
  randomUUID: () => string;
}): Promise<{ ok: true; path: string } | { ok: false; message: string }> {
  const extension = extensionFromHighlightPath(input.fromPath);
  if (!extension) {
    return { ok: false, message: "Caminho de imagem do destaque inválido." };
  }

  const { data: blob, error: downloadError } = await input.supabase.storage
    .from(HOME_HIGHLIGHTS_BUCKET)
    .download(input.fromPath);

  if (downloadError || !blob) {
    return {
      ok: false,
      message: "Não foi possível ler a imagem para trocar os destaques.",
    };
  }

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const storagePath = buildHomeHighlightStoragePath(
    input.toSlot,
    input.randomUUID(),
    extension,
  );
  if (!isHomeHighlightStoragePathValid(input.toSlot, storagePath)) {
    return { ok: false, message: "Caminho de imagem do destaque inválido." };
  }

  const { error: uploadError } = await input.supabase.storage
    .from(HOME_HIGHLIGHTS_BUCKET)
    .upload(storagePath, bytes, {
      contentType: mimeFromHighlightExtension(extension),
      upsert: false,
    });

  if (uploadError) {
    return {
      ok: false,
      message: "Não foi possível copiar a imagem ao trocar os destaques.",
    };
  }

  return { ok: true, path: storagePath };
}

function bannerContentPayload(
  source: HomeHighlightBannerRow,
  highlightStoragePath: string | null,
) {
  return {
    is_active: source.is_active,
    layout: source.layout,
    eyebrow: source.eyebrow,
    title: source.title,
    body: source.body,
    price_label: source.price_label,
    cta_enabled: source.cta_enabled,
    cta_label: source.cta_label,
    cta_kind: source.cta_kind,
    cta_url: source.cta_url,
    highlight_alt_text: source.highlight_alt_text,
    highlight_storage_path: highlightStoragePath,
    starts_at: source.starts_at,
    ends_at: source.ends_at,
  };
}

/**
 * Swap all banner content between slot 1 and slot 2.
 * Home still opens on slot 1 — this only moves content.
 * Images are re-copied to slot-prefixed paths (DB trigger requirement).
 */
export async function swapHomeHighlightBanners(input: {
  supabase: SupabaseClient<Database>;
  randomUUID?: () => string;
}): Promise<HomeHighlightSwapResult> {
  const randomUUID = input.randomUUID ?? (() => crypto.randomUUID());
  const selectCols =
    "slot, is_active, layout, eyebrow, title, body, price_label, cta_enabled, cta_label, cta_kind, cta_url, highlight_storage_path, highlight_alt_text, starts_at, ends_at";

  for (const slot of [1, 2] as const) {
    const ensured = await ensureSlotRow(input.supabase, slot);
    if (!ensured.ok) {
      return { ok: false, code: "METADATA_FAILED", message: ensured.message };
    }
  }

  const { data: rows, error: readError } = await input.supabase
    .from("home_hero_slots")
    .select(selectCols)
    .in("slot", [1, 2])
    .order("slot");

  if (readError || !rows || rows.length !== 2) {
    return {
      ok: false,
      code: "METADATA_FAILED",
      message: "Não foi possível carregar os dois destaques.",
    };
  }

  const row1 = rows.find((r) => r.slot === 1) as HomeHighlightBannerRow | undefined;
  const row2 = rows.find((r) => r.slot === 2) as HomeHighlightBannerRow | undefined;
  if (!row1 || !row2) {
    return {
      ok: false,
      code: "METADATA_FAILED",
      message: "Os dois slots de destaque são obrigatórios.",
    };
  }

  const createdPaths: string[] = [];
  const oldPaths = [row1.highlight_storage_path, row2.highlight_storage_path].filter(
    (p): p is string => Boolean(p),
  );

  let newPathForSlot1: string | null = null;
  let newPathForSlot2: string | null = null;

  if (row2.highlight_storage_path) {
    const copied = await copyHighlightToSlotPath({
      supabase: input.supabase,
      fromPath: row2.highlight_storage_path,
      toSlot: 1,
      randomUUID,
    });
    if (!copied.ok) {
      return { ok: false, code: "STORAGE_FAILED", message: copied.message };
    }
    newPathForSlot1 = copied.path;
    createdPaths.push(copied.path);
  }

  if (row1.highlight_storage_path) {
    const copied = await copyHighlightToSlotPath({
      supabase: input.supabase,
      fromPath: row1.highlight_storage_path,
      toSlot: 2,
      randomUUID,
    });
    if (!copied.ok) {
      if (createdPaths.length) {
        await input.supabase.storage
          .from(HOME_HIGHLIGHTS_BUCKET)
          .remove(createdPaths);
      }
      return { ok: false, code: "STORAGE_FAILED", message: copied.message };
    }
    newPathForSlot2 = copied.path;
    createdPaths.push(copied.path);
  }

  // Clear paths first so crossed updates never violate {slot}/… checks mid-write.
  const { error: clearError } = await input.supabase
    .from("home_hero_slots")
    .update({ highlight_storage_path: null })
    .in("slot", [1, 2]);

  if (clearError) {
    if (createdPaths.length) {
      await input.supabase.storage
        .from(HOME_HIGHLIGHTS_BUCKET)
        .remove(createdPaths);
    }
    return {
      ok: false,
      code: "METADATA_FAILED",
      message: "Não foi possível preparar a troca dos destaques.",
    };
  }

  const { error: update1Error } = await input.supabase
    .from("home_hero_slots")
    .update(bannerContentPayload(row2, newPathForSlot1))
    .eq("slot", 1);

  if (update1Error) {
    await input.supabase
      .from("home_hero_slots")
      .update(
        bannerContentPayload(row1, row1.highlight_storage_path),
      )
      .eq("slot", 1);
    await input.supabase
      .from("home_hero_slots")
      .update(
        bannerContentPayload(row2, row2.highlight_storage_path),
      )
      .eq("slot", 2);
    if (createdPaths.length) {
      await input.supabase.storage
        .from(HOME_HIGHLIGHTS_BUCKET)
        .remove(createdPaths);
    }
    return {
      ok: false,
      code: "METADATA_FAILED",
      message: "Não foi possível gravar o destaque 1 após a troca.",
    };
  }

  const { error: update2Error } = await input.supabase
    .from("home_hero_slots")
    .update(bannerContentPayload(row1, newPathForSlot2))
    .eq("slot", 2);

  if (update2Error) {
    await input.supabase
      .from("home_hero_slots")
      .update(
        bannerContentPayload(row1, row1.highlight_storage_path),
      )
      .eq("slot", 1);
    await input.supabase
      .from("home_hero_slots")
      .update(
        bannerContentPayload(row2, row2.highlight_storage_path),
      )
      .eq("slot", 2);
    if (createdPaths.length) {
      await input.supabase.storage
        .from(HOME_HIGHLIGHTS_BUCKET)
        .remove(createdPaths);
    }
    return {
      ok: false,
      code: "COMPENSATION_FAILED",
      message:
        "A troca ficou incompleta. Recarregue a página e tente de novo; se persistir, contate o suporte.",
    };
  }

  const pathsRemoved: string[] = [];
  if (oldPaths.length) {
    const { error: removeError } = await input.supabase.storage
      .from(HOME_HIGHLIGHTS_BUCKET)
      .remove(oldPaths);
    if (!removeError) {
      pathsRemoved.push(...oldPaths);
    }
  }

  return { ok: true, pathsCreated: createdPaths, pathsRemoved };
}

export async function removeHomeHighlightImage(input: {
  supabase: SupabaseClient<Database>;
  slot: HomeHighlightSlot;
}): Promise<HomeHighlightRemoveResult> {
  const { data: slotRow, error: slotError } = await input.supabase
    .from("home_hero_slots")
    .select("slot, highlight_storage_path")
    .eq("slot", input.slot)
    .maybeSingle();

  if (slotError) {
    return {
      ok: false,
      code: "METADATA_FAILED",
      message: "Não foi possível carregar o destaque.",
    };
  }
  if (!slotRow) {
    return {
      ok: false,
      code: "SLOT_MISSING",
      message: "Este destaque ainda não existe.",
    };
  }

  const previousPath = slotRow.highlight_storage_path;
  if (!previousPath) {
    return { ok: true, slot: input.slot, alreadyEmpty: true };
  }

  const { error: updateError } = await input.supabase
    .from("home_hero_slots")
    .update({
      highlight_storage_path: null,
      highlight_alt_text: null,
    })
    .eq("slot", input.slot);

  if (updateError) {
    return {
      ok: false,
      code: "METADATA_FAILED",
      message: "Não foi possível remover a imagem do destaque.",
    };
  }

  const { error: removeError } = await input.supabase.storage
    .from(HOME_HIGHLIGHTS_BUCKET)
    .remove([previousPath]);

  if (removeError) {
    return {
      ok: false,
      code: "STORAGE_FAILED",
      message:
        "A referência da imagem foi removida, mas o arquivo pode ter ficado órfão.",
    };
  }

  return { ok: true, slot: input.slot, alreadyEmpty: false };
}
