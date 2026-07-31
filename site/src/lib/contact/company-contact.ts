import "server-only";

import { cache } from "react";
import { contact } from "@/data/contact";
import {
  formatWhatsAppDisplay,
  formatWhatsAppTelephoneE164,
  isValidWhatsAppDigits,
  normalizeWhatsAppDigits,
} from "@/lib/contact/whatsapp-digits";
import { DEMO_PORTFOLIO } from "@/lib/demo-portfolio";
import { createClient } from "@/lib/supabase/server";

export type CompanyContact = {
  /** Digits for wa.me (10–15). Null only when no safe number exists. */
  whatsappDigits: string | null;
  /** Human-readable phone for UI. */
  whatsappDisplay: string;
  /** schema.org telephone when digits exist. */
  telephoneE164: string | null;
  /** Where the digits came from (for admin previews / debugging only). */
  source:
    | "contact_settings"
    | "env"
    | "static_fallback"
    | "none"
    | "demo_portfolio";
};

function envWhatsAppDigits(): string {
  return normalizeWhatsAppDigits(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "");
}

function demoPortfolioContact(): CompanyContact {
  return {
    whatsappDigits: contact.whatsappDigits,
    whatsappDisplay: contact.whatsappDisplay,
    telephoneE164: contact.telephoneE164,
    source: "demo_portfolio",
  };
}

function fallbackCompanyContact(): CompanyContact {
  const fromEnv = envWhatsAppDigits();
  if (isValidWhatsAppDigits(fromEnv)) {
    return {
      whatsappDigits: fromEnv,
      whatsappDisplay: formatWhatsAppDisplay(fromEnv),
      telephoneE164: formatWhatsAppTelephoneE164(fromEnv),
      source: "env",
    };
  }

  const staticDigits = contact.whatsappDigits;
  if (isValidWhatsAppDigits(staticDigits)) {
    return {
      whatsappDigits: staticDigits,
      whatsappDisplay: contact.whatsappDisplay,
      telephoneE164: contact.telephoneE164,
      source: "static_fallback",
    };
  }

  return {
    whatsappDigits: null,
    whatsappDisplay: "",
    telephoneE164: null,
    source: "none",
  };
}

/**
 * Company default WhatsApp — prefer `contact_settings`, then env, then static.
 * Portfolio demo always uses fictional static contact (ignores DB/env leftovers).
 * Cached per request; safe for SiteShell + listing queries in the same render.
 */
export const getCompanyContact = cache(async (): Promise<CompanyContact> => {
  if (DEMO_PORTFOLIO) {
    return demoPortfolioContact();
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("contact_settings")
      .select("whatsapp_digits")
      .eq("singleton", true)
      .maybeSingle();

    if (!error && data?.whatsapp_digits && isValidWhatsAppDigits(data.whatsapp_digits)) {
      const digits = normalizeWhatsAppDigits(data.whatsapp_digits);
      return {
        whatsappDigits: digits,
        whatsappDisplay: formatWhatsAppDisplay(digits),
        telephoneE164: formatWhatsAppTelephoneE164(digits),
        source: "contact_settings",
      };
    }
  } catch {
    // Fall through to env/static — public pages must not crash without contact row.
  }

  return fallbackCompanyContact();
});

/** Digits-only helper for mappers / WhatsApp URL builders. */
export async function getCompanyWhatsAppDigits(): Promise<string | null> {
  const company = await getCompanyContact();
  return company.whatsappDigits;
}
