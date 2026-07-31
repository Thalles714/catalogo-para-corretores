/**
 * Auth diagnose — prints error codes only, never emails/passwords/tokens.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function stripQuotes(v) {
  const s = String(v ?? "").trim();
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    return s.slice(1, -1);
  }
  return s;
}

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const map = Object.fromEntries(
  fs
    .readFileSync(path.join(root, ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), stripQuotes(l.slice(i + 1))];
    }),
);

const base = map.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "");
const key = map.NEXT_PUBLIC_SUPABASE_ANON_KEY;

async function tryLogin(label, email, password) {
  const attempts = [
    {
      name: "json",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    },
    {
      name: "form",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ email, password }).toString(),
    },
  ];
  for (const a of attempts) {
    const res = await fetch(`${base}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: a.headers,
      body: a.body,
    });
    const j = await res.json().catch(() => ({}));
    const code = j.error_code || j.error || j.code || "n/a";
    const msg = String(j.error_description || j.msg || j.message || "");
    // Classify message without printing raw text that might echo email
    let classif = "other";
    const lower = msg.toLowerCase();
    if (lower.includes("invalid login")) classif = "invalid_login";
    else if (lower.includes("email not confirmed")) classif = "email_not_confirmed";
    else if (lower.includes("signup")) classif = "signup_disabled_or_related";
    else if (msg) classif = "has_message";
    console.log(
      `${label}.${a.name} STATUS=${res.status} CODE=${code} CLASS=${classif} HAS_ACCESS=${Boolean(j.access_token)}`,
    );
  }
}

const settings = await fetch(`${base}/auth/v1/settings`, {
  headers: { apikey: key },
}).then((r) => r.json());
console.log("disable_signup=" + settings.disable_signup);
console.log("mailer_autoconfirm=" + settings.mailer_autoconfirm);
console.log("external_email=" + (settings.external && settings.external.email));

for (const k of ["TEST_USER_EMAIL", "TEST_ADMIN_EMAIL"]) {
  const e = map[k] || "";
  console.log(
    `${k}_META len=${e.length} has_at=${e.includes("@")} trim_ok=${e === e.trim()} quoted=${e.startsWith('"') || e.startsWith("'")}`,
  );
}
for (const k of ["TEST_USER_PASSWORD", "TEST_ADMIN_PASSWORD"]) {
  const p = map[k] || "";
  console.log(
    `${k}_META len=${p.length} trim_ok=${p === p.trim()} quoted=${p.startsWith('"') || p.startsWith("'")}`,
  );
}

await tryLogin("user", map.TEST_USER_EMAIL, map.TEST_USER_PASSWORD);
await tryLogin("admin", map.TEST_ADMIN_EMAIL, map.TEST_ADMIN_PASSWORD);
