/**
 * Authenticated /admin gate via real Next cookies.
 * Reads TEST_* from .env.local — never prints secrets.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServerClient } from "@supabase/ssr";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const appBase = (process.env.APP_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

function loadEnv() {
  const map = {};
  for (const line of fs.readFileSync(path.join(root, ".env.local"), "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 0) continue;
    let v = line.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    map[line.slice(0, i).trim()] = v;
  }
  return map;
}

function cookieHeader(jar) {
  return jar.map((c) => `${c.name}=${c.value}`).join("; ");
}

async function sessionCookies(email, password, url, anonKey) {
  const jar = [];
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => jar.map((c) => ({ name: c.name, value: c.value })),
      setAll: (list) => {
        for (const c of list) {
          const idx = jar.findIndex((x) => x.name === c.name);
          if (idx >= 0) jar[idx] = c;
          else jar.push(c);
        }
      },
    },
  });
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, status: "auth_error", jar };
  return { ok: jar.length > 0, status: "ok", jar };
}

async function getAdmin(jar) {
  const res = await fetch(`${appBase}/admin`, {
    redirect: "manual",
    headers: { Cookie: cookieHeader(jar) },
  });
  const text = res.status === 0 ? "" : await res.text().catch(() => "");
  // Follow one redirect manually if needed
  if ([301, 302, 303, 307, 308].includes(res.status)) {
    const loc = res.headers.get("location") || "";
    return {
      status: res.status,
      location: loc,
      bodyClass:
        loc.includes("/login") ? "redirect_login" : `redirect_other`,
    };
  }
  const bodyClass = text.includes("Acesso negado")
    ? "denied"
    : text.includes("Visão geral")
      ? "admin_ok"
      : text.includes("Entrar")
        ? "login_page"
        : "other";
  return { status: res.status, location: "", bodyClass };
}

async function logout(jar) {
  // Hit logout via form POST is hard; call Auth signOut through SSR client then /admin
  const map = loadEnv();
  const url = map.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = map.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => jar.map((c) => ({ name: c.name, value: c.value })),
      setAll: (list) => {
        for (const c of list) {
          const idx = jar.findIndex((x) => x.name === c.name);
          if (c.value === "") {
            if (idx >= 0) jar.splice(idx, 1);
          } else if (idx >= 0) jar[idx] = c;
          else jar.push(c);
        }
      },
    },
  });
  await supabase.auth.signOut();
  return jar;
}

function record(id, ok, detail) {
  console.log(`[${ok ? "PASS" : "FAIL"}] ${id} — ${detail}`);
  return ok;
}

const map = loadEnv();
const url = map.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = map.NEXT_PUBLIC_SUPABASE_ANON_KEY;
let pass = 0;
let fail = 0;

// User: expect denied
{
  const auth = await sessionCookies(
    map.TEST_USER_EMAIL,
    map.TEST_USER_PASSWORD,
    url,
    anonKey,
  );
  const okLogin = record("app.user_session_cookies", auth.ok, auth.status);
  okLogin ? pass++ : fail++;
  if (auth.ok) {
    const page = await getAdmin(auth.jar);
    const ok = record(
      "app.user_admin_denied",
      page.bodyClass === "denied" || page.bodyClass === "redirect_login",
      `status=${page.status} body=${page.bodyClass}`,
    );
    ok ? pass++ : fail++;
    await logout(auth.jar);
    const after = await getAdmin(auth.jar);
    const okLo = record(
      "app.user_logout_clears_admin",
      after.bodyClass === "redirect_login" ||
        [301, 302, 303, 307, 308].includes(after.status),
      `status=${after.status} body=${after.bodyClass}`,
    );
    okLo ? pass++ : fail++;
  } else {
    record("app.user_admin_denied", false, "skipped");
    fail++;
    record("app.user_logout_clears_admin", false, "skipped");
    fail++;
  }
}

// Admin: expect panel
{
  const auth = await sessionCookies(
    map.TEST_ADMIN_EMAIL,
    map.TEST_ADMIN_PASSWORD,
    url,
    anonKey,
  );
  const okLogin = record("app.admin_session_cookies", auth.ok, auth.status);
  okLogin ? pass++ : fail++;
  if (auth.ok) {
    const page = await getAdmin(auth.jar);
    const ok = record(
      "app.admin_panel_ok",
      page.bodyClass === "admin_ok",
      `status=${page.status} body=${page.bodyClass}`,
    );
    ok ? pass++ : fail++;
    await logout(auth.jar);
    const after = await getAdmin(auth.jar);
    const okLo = record(
      "app.admin_logout_redirects",
      after.bodyClass === "redirect_login" ||
        [301, 302, 303, 307, 308].includes(after.status),
      `status=${after.status} body=${after.bodyClass}`,
    );
    okLo ? pass++ : fail++;
  } else {
    record("app.admin_panel_ok", false, "skipped");
    fail++;
    record("app.admin_logout_redirects", false, "skipped");
    fail++;
  }
}

console.log(`SUMMARY pass=${pass} fail=${fail}`);
process.exit(fail ? 2 : 0);
