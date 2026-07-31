/**
 * Idempotent local Auth bootstrap for Piaui (Supabase local ONLY).
 *
 * Creates/updates three confirmed users and matching profiles.roles:
 *   - admin  (TEST_ADMIN_EMAIL, default demo@exemplo.local)
 *   - editor (TEST_EDITOR_EMAIL)
 *   - user   (TEST_USER_EMAIL)
 *
 * Passwords and service role come only from the environment / local
 * `supabase status`. Nothing is printed except emails and roles.
 *
 * Usage (PowerShell), after `npx supabase start` (+ optional `db reset`):
 *
 *   cd site
 *   npm run auth:setup-local
 *
 * Optional env (loaded from .env.local when present):
 *   TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD
 *   TEST_EDITOR_EMAIL / TEST_EDITOR_PASSWORD
 *   TEST_USER_EMAIL / TEST_USER_PASSWORD
 *   SUPABASE_SERVICE_ROLE_KEY  (else read from `npx supabase status -o env`)
 *
 * Never import this file from the Next.js app.
 */
import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const siteRoot = resolve(__dirname, "..");
const LOCAL_API = "http://127.0.0.1:54321";

function fail(message) {
  console.error(`Local auth setup failed: ${message}`);
  process.exitCode = 1;
}

function loadDotEnvLocal() {
  const path = resolve(siteRoot, ".env.local");
  if (!existsSync(path)) return;
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function readStatusValue(name) {
  const result = spawnSync("npx", ["supabase", "status", "-o", "env"], {
    cwd: siteRoot,
    encoding: "utf8",
    shell: true,
  });
  if (result.status !== 0) {
    throw new Error("Could not read local `supabase status -o env`.");
  }
  const match = result.stdout.match(new RegExp(`^${name}=(.+)$`, "m"));
  if (!match) throw new Error(`${name} missing from supabase status.`);
  return match[1].trim().replace(/^"|"$/g, "");
}

function assertLocalOnly() {
  const url = (process.env.PIAUI_LOCAL_SUPABASE_URL || LOCAL_API).replace(/\/$/, "");
  if (!url.includes("127.0.0.1") && !url.includes("localhost")) {
    throw new Error("Refusing to run against a non-local Supabase URL.");
  }
  return url;
}

async function authFetch(baseUrl, serviceKey, path, init = {}) {
  const res = await fetch(`${baseUrl}/auth/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text };
  }
  return { res, body };
}

async function findUserByEmail(baseUrl, serviceKey, email) {
  const { res, body } = await authFetch(
    baseUrl,
    serviceKey,
    `/admin/users?page=1&per_page=200`,
  );
  if (!res.ok) {
    throw new Error(`List users failed (${res.status}).`);
  }
  const users = body?.users ?? body ?? [];
  return users.find((u) => u.email?.toLowerCase() === email.toLowerCase()) ?? null;
}

async function ensureUser(baseUrl, serviceKey, email, password) {
  const existing = await findUserByEmail(baseUrl, serviceKey, email);
  if (existing) {
    const { res, body } = await authFetch(baseUrl, serviceKey, `/admin/users/${existing.id}`, {
      method: "PUT",
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
      }),
    });
    if (!res.ok) {
      throw new Error(`Update user failed for ${email} (${res.status}).`);
    }
    return body ?? existing;
  }

  const { res, body } = await authFetch(baseUrl, serviceKey, "/admin/users", {
    method: "POST",
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  if (!res.ok) {
    throw new Error(`Create user failed for ${email} (${res.status}).`);
  }
  return body;
}

async function setRole(userId, role) {
  if (!["admin", "editor", "user"].includes(role)) {
    throw new Error(`Unsupported role: ${role}`);
  }
  if (!/^[0-9a-f-]{36}$/i.test(userId)) {
    throw new Error("Invalid user id.");
  }
  // Local Postgres only — Auth Admin API create/update stays on the Auth API.
  // Role promotion uses the DB container so we never depend on REST RLS for bootstrap.
  const sql = `UPDATE public.profiles SET role = '${role}'::public.user_role WHERE id = '${userId}'::uuid RETURNING id::text, role::text;`;
  const result = spawnSync(
    "docker",
    ["exec", "-i", "supabase_db_site", "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-t", "-A", "-q", "-c", sql],
    { encoding: "utf8" },
  );
  if (result.status !== 0) {
    throw new Error(`Failed to set role=${role} for ${userId}: ${result.stderr || result.stdout}`);
  }
  const line = (result.stdout || "").trim();
  if (!line.includes("|")) {
    throw new Error(`Profile missing for ${userId}; trigger handle_new_user may have failed.`);
  }
  const [id, assigned] = line.split("|");
  return { id, role: assigned };
}

async function signInAndCheckCatalog(baseUrl, anonKey, email, password) {
  const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json();
  if (!res.ok || !body.access_token) {
    return { ok: false, canManage: false, reason: `login_failed_${res.status}` };
  }
  const rpc = await fetch(`${baseUrl}/rest/v1/rpc/can_manage_catalog`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${body.access_token}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  const canManage = await rpc.json();
  return { ok: true, canManage: canManage === true };
}

function requirePassword(name) {
  const value = process.env[name];
  if (!value || value.length < 8) {
    throw new Error(`${name} must be set (min 8 characters) for local auth setup.`);
  }
  return value;
}

async function main() {
  loadDotEnvLocal();
  const baseUrl = assertLocalOnly();
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || readStatusValue("SERVICE_ROLE_KEY");
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY_LOCAL ||
    readStatusValue("ANON_KEY");

  const editorPassword = process.env.TEST_EDITOR_PASSWORD
    ? requirePassword("TEST_EDITOR_PASSWORD")
    : requirePassword("TEST_ADMIN_PASSWORD");

  const accounts = [
    {
      label: "admin",
      email: process.env.TEST_ADMIN_EMAIL || "demo@exemplo.local",
      password: requirePassword("TEST_ADMIN_PASSWORD"),
      role: "admin",
    },
    {
      label: "editor",
      email: process.env.TEST_EDITOR_EMAIL || "editor@piaui.local",
      password: editorPassword,
      role: "editor",
    },
    {
      label: "user",
      email: process.env.TEST_USER_EMAIL || "user@piaui.local",
      password: requirePassword("TEST_USER_PASSWORD"),
      role: "user",
    },
  ];

  console.log(`Target: ${baseUrl}`);
  for (const account of accounts) {
    const user = await ensureUser(baseUrl, serviceKey, account.email, account.password);
    const id = user.id || user.user?.id;
    if (!id) throw new Error(`No id returned for ${account.email}`);
    const profile = await setRole(id, account.role);
    const check = await signInAndCheckCatalog(
      baseUrl,
      anonKey,
      account.email,
      account.password,
    );
    console.log(
      [
        account.label,
        account.email,
        `role=${profile.role}`,
        `ids_ok=true`,
        `login=${check.ok}`,
        `can_manage_catalog=${check.canManage}`,
      ].join(" | "),
    );
    if (!check.ok) throw new Error(`Login validation failed for ${account.label}`);
    if (account.role === "user" && check.canManage) {
      throw new Error("Common user unexpectedly can_manage_catalog");
    }
    if (account.role !== "user" && !check.canManage) {
      throw new Error(`${account.label} should can_manage_catalog`);
    }
  }
  console.log("Local auth users ready.");
}

main().catch((error) => {
  fail(error instanceof Error ? error.message : String(error));
});
