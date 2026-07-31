/**
 * Build next/image remotePatterns entry for signed listing photos.
 * Protocol + hostname + port must mirror NEXT_PUBLIC_SUPABASE_URL exactly.
 * Hard-coding `https` breaks local Supabase (`http://127.0.0.1:54321`).
 */
export type SupabaseImageRemotePattern = {
  protocol: "http" | "https";
  hostname: string;
  port: string;
  pathname: string;
};

export function supabaseImageRemotePatternFromUrl(
  rawUrl: string | null | undefined,
): SupabaseImageRemotePattern | null {
  const raw = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname) return null;
    return {
      protocol: url.protocol === "https:" ? "https" : "http",
      hostname: url.hostname,
      port: url.port,
      pathname: "/storage/v1/object/sign/**",
    };
  } catch {
    return null;
  }
}

/** Whether a signed Storage URL is allowed by the configured remote pattern. */
export function signedListingImageUrlMatchesRemotePattern(
  signedUrl: string,
  pattern: SupabaseImageRemotePattern,
): boolean {
  let parsed: URL;
  try {
    parsed = new URL(signedUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== `${pattern.protocol}:`) return false;
  if (parsed.hostname !== pattern.hostname) return false;
  if ((parsed.port || "") !== (pattern.port || "")) return false;
  const pathOk =
    parsed.pathname === "/storage/v1/object/sign" ||
    parsed.pathname.startsWith("/storage/v1/object/sign/");
  return pathOk;
}

/** True when next/image must opt into fetching loopback/private Storage hosts. */
export function supabaseImageRequiresLocalIpAllowance(
  pattern: SupabaseImageRemotePattern | null,
): boolean {
  if (!pattern) return false;
  return (
    pattern.hostname === "127.0.0.1" ||
    pattern.hostname === "localhost" ||
    pattern.hostname === "::1"
  );
}
