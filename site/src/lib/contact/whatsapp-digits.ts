/**
 * Shared WhatsApp digit helpers — normalize, validate, format, resolve.
 * Precedence for public CTAs: valid listing override → valid company default → safe absence.
 */

export const WHATSAPP_DIGITS_MIN = 10;
export const WHATSAPP_DIGITS_MAX = 15;

/** Strip every non-digit character. */
export function normalizeWhatsAppDigits(value: string | null | undefined): string {
  if (typeof value !== "string") return "";
  return value.replace(/\D/g, "");
}

/** True when value is 10–15 digits (DB CHECK + wa.me contract). */
export function isValidWhatsAppDigits(value: string | null | undefined): boolean {
  const digits = normalizeWhatsAppDigits(value);
  return (
    digits.length >= WHATSAPP_DIGITS_MIN &&
    digits.length <= WHATSAPP_DIGITS_MAX &&
    /^\d+$/.test(digits)
  );
}

/**
 * Display formatting for Brazilian mobiles when length matches;
 * otherwise returns the digit string unchanged (never invents digits).
 */
export function formatWhatsAppDisplay(value: string | null | undefined): string {
  const digits = normalizeWhatsAppDigits(value);
  if (!digits) return "";

  // DDI 55 + DDD + 9-digit mobile (13 digits): 55 00 00000-0000
  if (digits.length === 13 && digits.startsWith("55")) {
    const ddd = digits.slice(2, 4);
    const local = digits.slice(4);
    return `+55 (${ddd}) ${local.slice(0, 5)}-${local.slice(5)}`;
  }

  // DDI 55 + DDD + 8-digit landline (12 digits)
  if (digits.length === 12 && digits.startsWith("55")) {
    const ddd = digits.slice(2, 4);
    const local = digits.slice(4);
    return `+55 (${ddd}) ${local.slice(0, 4)}-${local.slice(4)}`;
  }

  // Local mobile without DDI (11): (00) 00000-0000
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }

  // Local landline (10)
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }

  return digits;
}

/** E.164-style telephone for schema.org when digits are valid. */
export function formatWhatsAppTelephoneE164(
  value: string | null | undefined,
): string | null {
  const digits = normalizeWhatsAppDigits(value);
  if (!isValidWhatsAppDigits(digits)) return null;
  return `+${digits}`;
}

export type ResolveWhatsAppDigitsInput = {
  /** Per-listing override; wins only when valid. */
  override?: string | null;
  /** Company default from contact_settings (or equivalent). */
  companyDefault?: string | null;
  /** Last-resort fallback (static/env). */
  fallback?: string | null;
};

/**
 * Effective WhatsApp digits for CTAs.
 * Invalid or empty override does not erase a valid company default.
 */
export function resolveEffectiveWhatsAppDigits(
  input: ResolveWhatsAppDigitsInput,
): string | null {
  const override = normalizeWhatsAppDigits(input.override);
  if (isValidWhatsAppDigits(override)) return override;

  const company = normalizeWhatsAppDigits(input.companyDefault);
  if (isValidWhatsAppDigits(company)) return company;

  const fallback = normalizeWhatsAppDigits(input.fallback);
  if (isValidWhatsAppDigits(fallback)) return fallback;

  return null;
}
