/**
 * Central WhatsApp URL builder — do not duplicate digits or messages in components.
 */

import { contact } from "@/data/contact";
import { siteContent } from "@/data/site-content";
import {
  isValidWhatsAppDigits,
  normalizeWhatsAppDigits,
  resolveEffectiveWhatsAppDigits,
} from "@/lib/contact/whatsapp-digits";

function envDigits(): string {
  return normalizeWhatsAppDigits(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "");
}

/**
 * Site-wide default digits (env → static). Prefer passing explicit digits from
 * resolved company/listing contact on public surfaces.
 */
export function getWhatsAppNumber(): string | null {
  return resolveEffectiveWhatsAppDigits({
    companyDefault: envDigits(),
    fallback: contact.whatsappDigits,
  });
}

export type WhatsAppListingContext = {
  id?: string;
  slug?: string;
  listingType?: "machine" | "rural_property";
  title?: string;
  pageUrl?: string;
  commercialStatus?: "available" | "reserved" | "sold";
  /** Effective digits for this listing (override or company). */
  whatsappDigits?: string | null;
};

/**
 * Builds wa.me URL with normalized digits and encodeURIComponent text.
 * Returns null when no valid number exists — callers must not render a broken link.
 */
export function buildWhatsAppUrl(options?: {
  listing?: WhatsAppListingContext;
  genericMessage?: string;
  /** Reserved for future analytics; not appended to message text. */
  source?: string;
  /** Explicit digits (company default or listing effective). */
  whatsappDigits?: string | null;
}): string | null {
  const number = resolveEffectiveWhatsAppDigits({
    override: options?.whatsappDigits ?? options?.listing?.whatsappDigits,
    companyDefault: getWhatsAppNumber(),
  });

  if (!number || !isValidWhatsAppDigits(number)) {
    return null;
  }

  let message = options?.genericMessage ?? siteContent.whatsapp.home;

  if (options?.listing?.title) {
    if (options.listing.commercialStatus === "sold") {
      message = siteContent.whatsapp.soldListing(options.listing.title);
    } else if (options.listing.listingType === "rural_property") {
      message = siteContent.whatsapp.ruralListing(options.listing.title);
    } else {
      message = siteContent.whatsapp.machineListing(options.listing.title);
    }
  }

  void options?.source;

  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
