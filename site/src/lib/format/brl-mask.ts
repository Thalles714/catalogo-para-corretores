/**
 * Brazilian Real masking — digits are centavos (fill decimals left→right).
 * Example: "1" → R$ 0,01 · "150000" → R$ 1.500,00 · "15000000" → R$ 150.000,00
 */

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/** Keep only centavo digits; strip leading zeros (empty stays empty). */
export function normalizeCentsDigits(digits: string): string {
  const clean = digitsOnly(digits);
  if (!clean) return "";
  return clean.replace(/^0+(?=\d)/, "");
}

/** Format centavo-digit string as BRL. Empty → "". */
export function formatCentsDigits(digits: string): string {
  const clean = normalizeCentsDigits(digits);
  if (!clean) return "";
  const cents = Number(clean);
  if (!Number.isFinite(cents) || cents < 0) return "";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

/** Parse a formatted/free BRL string into centavo digits. */
export function brlStringToCentsDigits(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^\d+$/.test(trimmed)) return normalizeCentsDigits(trimmed);

  const withoutSymbol = trimmed.replace(/R\$\s?/gi, "").trim();
  const normalized = withoutSymbol.replace(/\./g, "").replace(",", ".");
  const n = Number(normalized);
  if (!Number.isFinite(n) || n < 0) return "";
  return normalizeCentsDigits(String(Math.round(n * 100)));
}

export function centsDigitsToCents(digits: string): number | null {
  const clean = normalizeCentsDigits(digits);
  if (!clean) return null;
  const cents = Number(clean);
  if (!Number.isFinite(cents) || cents < 0) return null;
  return Math.floor(cents);
}

export function centsToCentsDigits(cents: number | null | undefined): string {
  if (cents == null || !Number.isFinite(cents) || cents < 0) return "";
  return normalizeCentsDigits(String(Math.floor(cents)));
}

export function formatBrlFromCents(cents: number | null | undefined): string {
  if (cents == null || !Number.isFinite(cents) || cents < 0) return "";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function formatBrlFromReais(reais: number | null | undefined): string {
  if (reais == null || !Number.isFinite(reais) || reais < 0) return "";
  return formatBrlFromCents(Math.round(reais * 100));
}

/** Integer reais for filter query params (floor of cents/100). */
export function centsDigitsToReais(digits: string): number | null {
  const cents = centsDigitsToCents(digits);
  if (cents == null) return null;
  return Math.floor(cents / 100);
}

export function reaisToCentsDigits(reais: number | null | undefined): string {
  if (reais == null || !Number.isFinite(reais) || reais < 0) return "";
  return centsToCentsDigits(Math.round(reais * 100));
}

// --- Back-compat aliases (older call sites) ---
export const formatBrlDigits = formatCentsDigits;
export const brlStringToReaisDigits = brlStringToCentsDigits;
export function parseBrlDigitsToReais(value: string): number | null {
  return centsDigitsToReais(brlStringToCentsDigits(value));
}
export function reaisToCents(reais: number): number {
  return Math.round(reais * 100);
}
export function centsToReaisDigits(cents: number | null | undefined): string {
  return centsToCentsDigits(cents);
}
