/**
 * Portfolio sanitization — contact CTAs never open real outbound channels,
 * even if env/DB still hold leftover numbers.
 */
export const DEMO_PORTFOLIO = true as const;

export const DEMO_CONTACT_NOTICE = {
  title: "Demonstração de portfólio",
  body: "Este é um projeto demonstrativo para portfólio. Nenhum contato, mensagem ou ligação será enviada.",
} as const;

const DEMO_NOTICE_EVENT = "piaui:demo-contact-notice";

/** True when href would leave the site via WhatsApp, phone, email, or Instagram. */
export function isDemoBlockedHref(href: string | null | undefined): boolean {
  if (!href) return false;
  const h = href.trim().toLowerCase();
  return (
    h.startsWith("https://wa.me/") ||
    h.startsWith("http://wa.me/") ||
    h.startsWith("https://api.whatsapp.com/") ||
    h.startsWith("http://api.whatsapp.com/") ||
    h.startsWith("tel:") ||
    h.startsWith("mailto:") ||
    h.includes("instagram.com/")
  );
}

/** Dispatch the shared demo notice dialog (client only). */
export function requestDemoContactNotice(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(DEMO_NOTICE_EVENT));
}

export function subscribeDemoContactNotice(handler: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(DEMO_NOTICE_EVENT, handler);
  return () => window.removeEventListener(DEMO_NOTICE_EVENT, handler);
}
