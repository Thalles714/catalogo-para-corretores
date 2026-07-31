"use server";

import { revalidatePath } from "next/cache";
import { requireCatalogManager } from "@/lib/auth";
import { LISTING_VERSION_CONFLICT_MESSAGE } from "@/lib/listings/listing-version-conflict";
import { publishListingWithMediaGate } from "@/lib/media/listing-publication";
import type { ListingPublicationErrorCode } from "@/lib/media/listing-publication-errors";
import { LISTING_IMAGES_BUCKET } from "@/lib/media/listing-photo-upload";
import { createClient } from "@/lib/supabase/server";
import type { CommercialStatus, ListingType } from "@/types/database";

type ListingBasePayload = {
  id: string;
  expectedVersion: number;
  title: string;
  description: string;
  city: string;
  state: string;
  priceCents: number | null;
  /** Discount amount in cents off priceCents. */
  discountCents: number;
  isPriceOnRequest: boolean;
  categoryId: string | null;
  contactOverrideWhatsappDigits: string | null;
  intent?: "autosave" | "save";
};

export type ListingFormPayload = ListingBasePayload & {
  listingType: ListingType;
  rural?: {
    propertyType: "farm" | "homestead" | "smallholding" | "other";
    areaHectares: number | null;
    hasWater: boolean;
    hasEnergy: boolean;
    improvements: string;
    distanceToCityKm: number | null;
    regionLabel: string | null;
  };
  machine?: {
    brandId: string | null;
    model: string;
    year: number | null;
    usageHours: number | null;
    powerHp: number | null;
    traction: "4x2" | "4x4" | "unknown";
    condition: "used" | "refurbished" | "like_new";
  };
};

export type ListingActionResult =
  | { ok: true; version?: number; id?: string; href?: string }
  | {
      ok: false;
      reason: "forbidden" | "conflict" | "validation" | "error";
      message: string;
      errors?: string[];
      code?: ListingPublicationErrorCode;
    };

const text = (value: unknown, max = 2_000) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const nullableText = (value: unknown, max = 2_000) => {
  const result = text(value, max);
  return result || null;
};
const nullableNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

function sanitize(payload: ListingFormPayload) {
  const digits = text(payload.contactOverrideWhatsappDigits ?? "", 15).replace(/\D/g, "");
  if (digits && (digits.length < 10 || digits.length > 15)) {
    return { error: "O WhatsApp deve ter entre 10 e 15 dígitos." } as const;
  }
  if (!["machine", "rural_property"].includes(payload.listingType)) {
    return { error: "Tipo de anúncio inválido." } as const;
  }
  const base = {
    title: text(payload.title, 180),
    description: text(payload.description, 12_000),
    city: text(payload.city, 120),
    state: text(payload.state, 2).toUpperCase(),
    price_cents: payload.isPriceOnRequest ? null : nullableNumber(payload.priceCents),
    discount_cents: payload.isPriceOnRequest
      ? 0
      : Math.max(0, Math.floor(nullableNumber(payload.discountCents) ?? 0)),
    is_price_on_request: payload.isPriceOnRequest === true,
    category_id: nullableText(payload.categoryId, 36),
    contact_override_whatsapp_digits: digits || null,
  };
  if (base.price_cents !== null && base.price_cents < 0) {
    return { error: "O preço não pode ser negativo." } as const;
  }
  if (
    base.price_cents !== null &&
    base.discount_cents > 0 &&
    base.discount_cents >= base.price_cents
  ) {
    return { error: "O desconto deve ser menor que o preço." } as const;
  }
  if (payload.machine && !["used", "refurbished", "like_new"].includes(payload.machine.condition)) {
    return { error: "Condição da máquina inválida." } as const;
  }
  return { base } as const;
}

async function gate() {
  const access = await requireCatalogManager();
  return access.ok ? createClient() : null;
}

async function activity(
  supabase: Awaited<ReturnType<typeof createClient>>,
  action:
    | "listing_created"
    | "listing_updated"
    | "listing_published"
    | "listing_archived"
    | "listing_restored"
    | "listing_duplicated"
    | "listing_commercial_status_changed"
    | "listing_unpublished",
  id: string,
  metadata: Record<string, string | number | boolean | null> = {},
) {
  await supabase.rpc("record_admin_activity", {
    p_action: action,
    p_entity_type: "listing",
    p_entity_id: id,
    p_metadata: metadata,
  });
}

function paths(type: ListingType) {
  return type === "machine" ? "/admin/maquinas" : "/admin/imoveis";
}

export async function createListingDraftAction(
  listingType: ListingType,
): Promise<ListingActionResult> {
  const supabase = await gate();
  if (!supabase) return { ok: false, reason: "forbidden", message: "Sua sessão não pode gerenciar o catálogo." };
  if (listingType !== "machine" && listingType !== "rural_property") {
    return { ok: false, reason: "validation", message: "Tipo de anúncio inválido." };
  }

  const prefix = listingType === "machine" ? "maquina" : "imovel-rural";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const slug = `${prefix}-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;
    const { data, error } = await supabase
      .from("listings")
      .insert({ listing_type: listingType, title: "Rascunho sem título", slug })
      .select("id")
      .single();
    if (!error && data) {
      await activity(supabase, "listing_created", data.id, { listing_type: listingType, draft: true });
      revalidatePath(paths(listingType));
      return { ok: true, id: data.id, href: `${paths(listingType)}/${data.id}/editar` };
    }
    if (error?.code !== "23505") break;
  }
  return { ok: false, reason: "error", message: "Não foi possível abrir o rascunho. Tente novamente." };
}

export async function saveListingAction(payload: ListingFormPayload): Promise<ListingActionResult> {
  const supabase = await gate();
  if (!supabase) return { ok: false, reason: "forbidden", message: "Sua sessão não pode gerenciar o catálogo." };
  const parsed = sanitize(payload);
  if ("error" in parsed) return { ok: false, reason: "validation", message: parsed.error ?? "Dados inválidos." };

  const common = {
    p_listing_id: payload.id,
    p_expected_version: payload.expectedVersion,
    p_title: parsed.base.title,
    p_description: parsed.base.description,
    p_city: parsed.base.city,
    p_state: parsed.base.state,
    p_price_cents: parsed.base.price_cents,
    p_is_price_on_request: parsed.base.is_price_on_request,
    p_category_id: parsed.base.category_id,
    p_contact_override_whatsapp_digits: parsed.base.contact_override_whatsapp_digits,
  };
  const hasRuralDetail = payload.listingType === "rural_property"
    && Boolean(payload.rural?.areaHectares && payload.rural.areaHectares > 0);
  const hasMachineDetail = payload.listingType === "machine"
    && Boolean(payload.machine?.brandId && payload.machine.year);
  const response = payload.listingType === "machine"
    ? await supabase.rpc("save_machine_listing_draft", {
      ...common,
      p_save_detail: hasMachineDetail,
      p_brand_id: hasMachineDetail ? payload.machine!.brandId : null,
      p_model: hasMachineDetail ? text(payload.machine!.model, 180) : null,
      p_year: hasMachineDetail ? payload.machine!.year : null,
      p_usage_hours: hasMachineDetail ? nullableNumber(payload.machine!.usageHours) : null,
      p_power_hp: hasMachineDetail ? nullableNumber(payload.machine!.powerHp) : null,
      p_traction: hasMachineDetail ? payload.machine!.traction : null,
      p_condition: hasMachineDetail ? payload.machine!.condition : null,
    })
    : await supabase.rpc("save_rural_listing_draft", {
      ...common,
      p_save_detail: hasRuralDetail,
      p_property_type: hasRuralDetail ? payload.rural!.propertyType : null,
      p_area_hectares: hasRuralDetail ? payload.rural!.areaHectares : null,
      p_has_water: hasRuralDetail ? payload.rural!.hasWater : null,
      p_has_energy: hasRuralDetail ? payload.rural!.hasEnergy : null,
      p_improvements: hasRuralDetail ? text(payload.rural!.improvements, 4_000) : null,
      p_distance_to_city_km: hasRuralDetail ? nullableNumber(payload.rural!.distanceToCityKm) : null,
      p_region_label: hasRuralDetail ? nullableText(payload.rural!.regionLabel, 180) : null,
    });
  if (response.error || !response.data?.[0]) {
    return { ok: false, reason: "error", message: "Não foi possível salvar o rascunho." };
  }
  const result = response.data[0];
  if (!result.ok) {
    if (result.reason === "conflict") return { ok: false, reason: "conflict", message: LISTING_VERSION_CONFLICT_MESSAGE };
    if (result.reason === "forbidden") return { ok: false, reason: "forbidden", message: "Sua sessão não pode gerenciar o catálogo." };
    return { ok: false, reason: "validation", message: "Os dados do anúncio não são válidos." };
  }
  if (payload.intent !== "autosave") await activity(supabase, "listing_updated", payload.id);
  // Discount is stored outside the typed draft RPCs (stable signature).
  const { error: discountError } = await supabase
    .from("listings")
    .update({ discount_cents: parsed.base.discount_cents })
    .eq("id", payload.id);
  if (discountError) {
    return {
      ok: false,
      reason: "error",
      message: "O rascunho foi salvo, mas o desconto não pôde ser atualizado.",
    };
  }
  revalidatePath(paths(payload.listingType));
  revalidatePath(`${paths(payload.listingType)}/${payload.id}/editar`);
  return { ok: true, version: result.version ?? undefined };
}

export async function transitionListingAction(
  id: string, expectedVersion: number, listingType: ListingType,
  transition: "publish" | "unpublish" | "archive" | "restore" | "commercial",
  commercialStatus?: CommercialStatus,
): Promise<ListingActionResult> {
  const supabase = await gate();
  if (!supabase) return { ok: false, reason: "forbidden", message: "Sua sessão não pode gerenciar o catálogo." };
  const { data: listing } = await supabase.from("listings").select("publication_status").eq("id", id).eq("listing_type", listingType).single();
  if (!listing) return { ok: false, reason: "validation", message: "Anúncio não encontrado." };

  // Phase 4.6: publish goes through atomic RPC (media gate). Do not trust
  // client-sent status or photo metadata. Audit is recorded inside publish_listing.
  if (transition === "publish") {
    const published = await publishListingWithMediaGate(id, expectedVersion, { supabase });
    if (!published.ok) {
      const reason =
        published.error.code === "FORBIDDEN"
          ? "forbidden"
          : published.error.code === "VERSION_CONFLICT"
            ? "conflict"
            : published.error.code === "PHOTO_REQUIRED" ||
                published.error.code === "MEDIA_INCONSISTENT" ||
                published.error.code === "STORAGE_OBJECT_MISSING" ||
                published.error.code === "VALIDATION" ||
                published.error.code === "LISTING_ARCHIVED" ||
                published.error.code === "LISTING_NOT_FOUND"
              ? "validation"
              : "error";
      return {
        ok: false,
        reason,
        message: published.error.message,
        code: published.error.code,
        errors:
          published.error.code === "PHOTO_REQUIRED"
            ? ["photo_required"]
            : published.error.code === "MEDIA_INCONSISTENT" ||
                published.error.code === "STORAGE_OBJECT_MISSING"
              ? ["media_inconsistent"]
              : undefined,
      };
    }
    revalidatePath("/");
    revalidatePath(paths(listingType));
    revalidatePath(`${paths(listingType)}/${id}/editar`);
    return { ok: true, version: published.version };
  }

  const changes: Record<string, string> =
    transition === "unpublish" ? { publication_status: "draft" } :
    transition === "archive" ? { publication_status: "archived" } :
    transition === "restore" ? { publication_status: "draft" } :
    commercialStatus ? { commercial_status: commercialStatus } : {};
  if (!Object.keys(changes).length) return { ok: false, reason: "validation", message: "Status comercial inválido." };
  const { data, error } = await supabase.from("listings").update(changes).eq("id", id).eq("version", expectedVersion).select("version").maybeSingle();
  if (error) return { ok: false, reason: "error", message: "Não foi possível alterar o anúncio." };
  if (!data) return { ok: false, reason: "conflict", message: LISTING_VERSION_CONFLICT_MESSAGE };
  await activity(
    supabase,
    transition === "commercial"
      ? "listing_commercial_status_changed"
      : `listing_${transition === "unpublish" ? "unpublished" : transition === "archive" ? "archived" : "restored"}`,
    id,
    commercialStatus ? { commercial_status: commercialStatus } : {},
  );
  revalidatePath("/");
  revalidatePath(paths(listingType));
  return { ok: true, version: data.version };
}

export async function deleteListingAction(
  id: string,
  expectedVersion: number,
  listingType: ListingType,
): Promise<ListingActionResult> {
  const supabase = await gate();
  if (!supabase) return { ok: false, reason: "forbidden", message: "Sua sessão não pode gerenciar o catálogo." };

  const { data: listing } = await supabase
    .from("listings")
    .select("id")
    .eq("id", id)
    .eq("listing_type", listingType)
    .maybeSingle();
  if (!listing) return { ok: false, reason: "validation", message: "Anúncio não encontrado." };

  const { data: rows, error } = await supabase.rpc("delete_listing", {
    p_listing_id: id,
    p_expected_version: expectedVersion,
  });
  const result = Array.isArray(rows) ? rows[0] : null;
  if (error || !result) {
    return { ok: false, reason: "error", message: "Não foi possível excluir o anúncio." };
  }
  if (result.ok !== true) {
    if (result.reason === "forbidden") {
      return { ok: false, reason: "forbidden", message: "Sua sessão não pode gerenciar o catálogo." };
    }
    if (result.reason === "conflict") {
      return { ok: false, reason: "conflict", message: LISTING_VERSION_CONFLICT_MESSAGE };
    }
    if (result.reason === "not_found") {
      return { ok: false, reason: "validation", message: "Anúncio não encontrado." };
    }
    return { ok: false, reason: "validation", message: "Não foi possível excluir o anúncio." };
  }

  const storagePaths = Array.isArray(result.storage_paths)
    ? result.storage_paths.filter(
        (path: unknown): path is string => typeof path === "string" && path.length > 0,
      )
    : [];
  if (storagePaths.length > 0) {
    const { error: storageError } = await supabase.storage
      .from(LISTING_IMAGES_BUCKET)
      .remove(storagePaths);
    if (storageError) {
      console.error(
        "[listing] delete storage cleanup failed",
        JSON.stringify({ listingId: id, pathCount: storagePaths.length }),
      );
    }
  }

  revalidatePath("/");
  revalidatePath(paths(listingType));
  return { ok: true, href: paths(listingType) };
}

export async function duplicateListingAction(id: string, listingType: ListingType): Promise<ListingActionResult> {
  const supabase = await gate();
  if (!supabase) return { ok: false, reason: "forbidden", message: "Sua sessão não pode gerenciar o catálogo." };
  const { data: source } = await supabase.from("listings").select("*").eq("id", id).eq("listing_type", listingType).single();
  if (!source) return { ok: false, reason: "validation", message: "Anúncio não encontrado." };
  const slug = `${source.slug}-copia-${crypto.randomUUID().replaceAll("-", "").slice(0, 8)}`;
  const { data: copy, error } = await supabase.from("listings").insert({
    listing_type: source.listing_type, title: `Cópia de ${source.title}`, slug, description: source.description,
    price_cents: source.price_cents,
    discount_cents: source.discount_cents ?? 0,
    city: source.city, state: source.state, category_id: source.category_id,
    contact_override_whatsapp_digits: source.contact_override_whatsapp_digits, publication_status: "draft",
    commercial_status: "available",
  }).select("id").single();
  if (error || !copy) return { ok: false, reason: "error", message: "Não foi possível duplicar o anúncio." };
  if (listingType === "machine") {
    const { data: detail } = await supabase.from("machine_details").select("brand_id, model, year, usage_hours, power_hp, traction, condition, extra_specs").eq("listing_id", id).maybeSingle();
    if (detail) await supabase.from("machine_details").insert({ ...detail, listing_id: copy.id });
  } else {
    const { data: detail } = await supabase.from("rural_property_details").select("property_type, area_hectares, has_water, has_energy, improvements, distance_to_city_km, region_label, extra_features").eq("listing_id", id).maybeSingle();
    if (detail) await supabase.from("rural_property_details").insert({ ...detail, listing_id: copy.id });
  }
  await activity(supabase, "listing_duplicated", copy.id, { source_id: id });
  revalidatePath(paths(listingType));
  return { ok: true, id: copy.id, href: `${paths(listingType)}/${copy.id}/editar` };
}

export async function batchListingAction(
  rows: Array<{ id: string; version: number; listingType: ListingType }>,
  action: "publish" | "unpublish" | "archive" | "restore" | "commercial" | "delete",
  commercialStatus?: CommercialStatus,
): Promise<{ ok: true; succeeded: number; failed: Array<{ id: string; reason: string }> } | { ok: false; message: string }> {
  if (rows.length === 0 || rows.length > 100) return { ok: false, message: "Selecione entre 1 e 100 anúncios." };
  // The role is checked before processing and each transition/delete repeats its
  // version/type constraints. Rows are intentionally isolated: a bad row
  // never discards safe changes to the others.
  const results = await Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      result:
        action === "delete"
          ? await deleteListingAction(row.id, row.version, row.listingType)
          : await transitionListingAction(
              row.id,
              row.version,
              row.listingType,
              action,
              commercialStatus,
            ),
    })),
  );
  const failed = results.filter(({ result }) => !result.ok).map(({ id, result }) => ({
    id, reason: result.ok ? "" : result.message,
  }));
  return { ok: true, succeeded: results.length - failed.length, failed };
}
