import { createClient } from "@/lib/supabase/server";

export type AuthUser = {
  id: string;
  email: string | undefined;
};

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

/**
 * Resolves the authenticated subject using Auth server validation (`getUser`)
 * and/or JWT claims validation (`getClaims`). Never uses `getSession()` alone
 * for authorization — cookie contents are not trusted in isolation.
 */
export async function getValidatedAuthUser(): Promise<AuthUser | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();

  // Prefer Auth-server validation for authorization decisions.
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (!userError && userData.user) {
    return {
      id: userData.user.id,
      email: userData.user.email,
    };
  }

  // Claims path (local JWKS validation when project uses asymmetric keys).
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const sub = claimsData?.claims?.sub;
  if (!claimsError && typeof sub === "string" && sub.length > 0) {
    const emailClaim = claimsData?.claims?.email;
    return {
      id: sub,
      email: typeof emailClaim === "string" ? emailClaim : undefined,
    };
  }

  return null;
}

/** @deprecated Prefer getValidatedAuthUser — kept as alias for clarity in call sites. */
export async function getAuthUser(): Promise<AuthUser | null> {
  return getValidatedAuthUser();
}

/**
 * Admin check: validated identity + DB function `is_admin()` which reads
 * `auth.uid()` only (no client-supplied role or user id).
 */
export async function isCurrentUserAdmin(): Promise<boolean> {
  if (!isSupabaseConfigured()) {
    return false;
  }

  const user = await getValidatedAuthUser();
  if (!user) {
    return false;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("is_admin");
  if (error) {
    return false;
  }

  return data === true;
}

/** Authoritative catalog gate for administrators and editors. */
export async function requireCatalogManager(): Promise<
  | { ok: true; user: AuthUser }
  | { ok: false; reason: "unauthenticated" | "forbidden" | "unconfigured" }
> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured" };
  }

  const user = await getValidatedAuthUser();
  if (!user) {
    return { ok: false, reason: "unauthenticated" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("can_manage_catalog");
  if (error || data !== true) {
    return { ok: false, reason: "forbidden" };
  }

  return { ok: true, user };
}

/**
 * Authoritative admin gate for Server Components / Actions.
 * Proxy redirects are optimistic only — never treat proxy as final authz.
 * Role is never read from form fields, query string, or custom cookies.
 */
export async function requireAdmin(): Promise<
  | { ok: true; user: AuthUser }
  | { ok: false; reason: "unauthenticated" | "forbidden" | "unconfigured" }
> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured" };
  }

  const user = await getValidatedAuthUser();
  if (!user) {
    return { ok: false, reason: "unauthenticated" };
  }

  const admin = await isCurrentUserAdmin();
  if (!admin) {
    return { ok: false, reason: "forbidden" };
  }

  return { ok: true, user };
}
