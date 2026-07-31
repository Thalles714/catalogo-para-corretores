/**
 * Canonical contact / identity — single source for public UI.
 * Do not hardcode phone, CRECI, or Instagram in components.
 * Portfolio demo: fictional placeholders only.
 */
export const contact = {
  brandName: "Imóveis Rurais PI",
  professionalName: "Corretor Exemplo",
  /** Visible phone (UI). */
  whatsappDisplay: "(00) 00000-0000",
  /** Digits for wa.me (DDI + DDD + number) — fictional; CTAs are demo-intercepted. */
  whatsappDigits: "5500000000000",
  creci: "CRECI 0000/UF — Demonstração",
  creciNumber: "0000/UF",
  areaServed: "Piauí",
  segments: [
    "fazendas, sítios, chácaras e imóveis rurais",
    "máquinas e equipamentos agrícolas",
  ] as const,
  instagramHandle: "@catalogorural.demo",
  instagramUrl: "https://www.instagram.com/catalogorural.demo/",
  email: "contato@exemplo.com",
  /** E.164-style for schema.org telephone. */
  telephoneE164: "+55 00 00000-0000",
} as const;
