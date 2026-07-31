/**
 * App gate smoke (unauthenticated HTTP only — no passwords in process args).
 * Requires: npm run build && npm run start (or next already on PORT).
 */
const base = (process.env.APP_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

async function check(id, fn) {
  try {
    const r = await fn();
    console.log(`[${r.ok ? "PASS" : "FAIL"}] ${id} — ${r.detail}`);
    return r.ok;
  } catch (e) {
    console.log(`[FAIL] ${id} — ${e instanceof Error ? e.message : e}`);
    return false;
  }
}

let pass = 0;
let fail = 0;

async function run() {
  const a = await check("app.admin_unauth_redirects_login", async () => {
    const res = await fetch(`${base}/admin`, { redirect: "manual" });
    const loc = res.headers.get("location") || "";
    const ok =
      (res.status === 307 || res.status === 302 || res.status === 303) &&
      loc.includes("/login");
    return { ok, detail: `status=${res.status} loc_has_login=${loc.includes("/login")}` };
  });
  a ? pass++ : fail++;

  const b = await check("app.login_page_ok", async () => {
    const res = await fetch(`${base}/login`);
    const text = await res.text();
    const ok = res.status === 200 && text.includes("Entrar");
    return { ok, detail: `status=${res.status}` };
  });
  b ? pass++ : fail++;

  const c = await check("app.home_ok", async () => {
    const res = await fetch(`${base}/`);
    return { ok: res.status === 200, detail: `status=${res.status}` };
  });
  c ? pass++ : fail++;

  console.log(`SUMMARY pass=${pass} fail=${fail}`);
  process.exit(fail ? 2 : 0);
}

run();
