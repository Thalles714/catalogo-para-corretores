"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import {
  isValidWhatsAppDigits,
  normalizeWhatsAppDigits,
} from "@/lib/contact/whatsapp-digits";
import { createClient } from "@/lib/supabase/server";

export type ContactSettingsActionResult =
  | { ok: true; whatsappDigits: string }
  | {
      ok: false;
      reason: "forbidden" | "validation" | "error";
      message: string;
    };

/**
 * Update the singleton company WhatsApp default.
 * Admin only (`can_manage_users` / `is_admin`). Does not touch listing overrides.
 */
export async function updateContactSettingsAction(input: {
  whatsappDigits: string;
}): Promise<ContactSettingsActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return {
      ok: false,
      reason: "forbidden",
      message: "Somente administradores podem alterar o contato padrão.",
    };
  }

  const digits = normalizeWhatsAppDigits(input.whatsappDigits);
  if (!isValidWhatsAppDigits(digits)) {
    return {
      ok: false,
      reason: "validation",
      message: "Informe um WhatsApp válido com 10 a 15 dígitos.",
    };
  }

  const supabase = await createClient();
  const { data: before, error: readError } = await supabase
    .from("contact_settings")
    .select("whatsapp_digits")
    .eq("singleton", true)
    .maybeSingle();

  if (readError || !before) {
    return {
      ok: false,
      reason: "error",
      message: "Não foi possível carregar o contato padrão.",
    };
  }

  if (before.whatsapp_digits === digits) {
    return { ok: true, whatsappDigits: digits };
  }

  const { error: updateError } = await supabase
    .from("contact_settings")
    .update({ whatsapp_digits: digits })
    .eq("singleton", true);

  if (updateError) {
    return {
      ok: false,
      reason: "error",
      message: "Não foi possível salvar o contato padrão.",
    };
  }

  await supabase.rpc("record_admin_activity", {
    p_action: "contact_settings_updated",
    p_entity_type: "contact_settings",
    p_entity_id: null,
    p_metadata: {
      previous_digits_length: before.whatsapp_digits.length,
      next_digits_length: digits.length,
    },
  });

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/contato");
  revalidatePath("/maquinas");
  revalidatePath("/fazendas-sitios");

  return { ok: true, whatsappDigits: digits };
}
