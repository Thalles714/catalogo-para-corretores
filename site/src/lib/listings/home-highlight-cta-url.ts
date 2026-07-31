/**
 * Sanitize Destino URL for Home Destaques CTAs.
 * Does not consult the catalog. Blocks unsafe schemes.
 */

export type HeroCtaUrlResult =
  | { ok: true; url: string }
  | { ok: false; message: string };

const UNSAFE_SCHEME =
  /^(javascript|data|vbscript|file|about|blob):/i;

/**
 * Accepts absolute http(s) URLs or site-relative paths starting with `/`
 * (not `//` protocol-relative). Rejects other schemes.
 */
export function normalizeHeroCtaUrl(
  raw: string | null | undefined,
): HeroCtaUrlResult {
  if (raw == null) {
    return { ok: false, message: "Informe a URL de destino do botão." };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, message: "Informe a URL de destino do botão." };
  }
  if (trimmed.length > 2048) {
    return { ok: false, message: "URL de destino muito longa." };
  }
  if (UNSAFE_SCHEME.test(trimmed)) {
    return { ok: false, message: "Protocolo de URL não permitido." };
  }

  // Site-relative path (internal) — normalize without host.
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    if (trimmed.includes("\\") || trimmed.includes("\0")) {
      return { ok: false, message: "URL interna inválida." };
    }
    return { ok: true, url: trimmed };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      message: "URL inválida. Use um caminho /… ou http(s)://…",
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, message: "Somente http(s) ou caminhos internos /…." };
  }

  return { ok: true, url: parsed.toString() };
}
