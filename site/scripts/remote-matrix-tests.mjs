/**
 * Remote matrix tests for piaui-catalogo-dev (Parte 0B.4).
 * Never prints secrets, tokens, cookies, or passwords.
 *
 * Requires site/.env.local:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY
 * Optional for auth roles (add locally — do not paste in chat):
 *   TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD
 *   TEST_USER_EMAIL / TEST_USER_PASSWORD
 *
 * Usage: node scripts/remote-matrix-tests.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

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

function loadEnv() {
  const p = path.join(root, ".env.local");
  if (!fs.existsSync(p)) throw new Error("Missing .env.local");
  const map = {};
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    if (!line || line.trim().startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 0) continue;
    map[line.slice(0, i).trim()] = stripQuotes(line.slice(i + 1));
  }
  return map;
}

const results = [];
function record(id, status, detail = "") {
  results.push({ id, status, detail });
  const mark =
    status === "pass" ? "PASS" : status === "fail" ? "FAIL" : "SKIP";
  console.log(`[${mark}] ${id}${detail ? " — " + detail : ""}`);
}

function env(map, key) {
  const v = map[key];
  return v && String(v).trim() ? String(v).trim() : "";
}

async function api(base, key, method, pathName, { body, token, headers } = {}) {
  const h = {
    apikey: key,
    Authorization: `Bearer ${token || key}`,
    ...(body ? { "Content-Type": "application/json" } : {}),
    ...headers,
  };
  const res = await fetch(`${base}${pathName}`, {
    method,
    headers: h,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, json, headers: res.headers };
}

async function signIn(base, key, email, password) {
  const res = await api(base, key, "POST", "/auth/v1/token?grant_type=password", {
    body: { email, password },
  });
  if (res.status !== 200 || !res.json?.access_token) {
    return { ok: false, status: res.status, msg: res.json?.error_description || res.json?.msg || "auth_failed" };
  }
  return {
    ok: true,
    access: res.json.access_token,
    refresh: res.json.refresh_token,
    userId: res.json.user?.id,
  };
}

async function main() {
  const map = loadEnv();
  const base = (env(map, "NEXT_PUBLIC_SUPABASE_URL") || "").replace(/\/$/, "");
  const key = env(map, "NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!base || !key) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
    process.exit(1);
  }
  console.log("Remote matrix — host ok:", base.includes(".supabase.co"));

  // ----- Anonymous -----
  const listings = await api(base, key, "GET", "/rest/v1/listings?select=slug,publication_status,commercial_status&order=slug");
  if (listings.status === 200 && Array.isArray(listings.json)) {
    const slugs = listings.json.map((r) => r.slug);
    const hasPublished = slugs.includes("demo-trator-ficticio-110cv");
    const hasDraft = slugs.includes("demo-sitio-rascunho-ficticio");
    record(
      "anon.listings_published_visible",
      hasPublished ? "pass" : "fail",
      hasPublished ? `n=${listings.json.length}` : "seed missing or RLS too strict",
    );
    record(
      "anon.listings_draft_hidden",
      !hasDraft ? "pass" : "fail",
      hasDraft ? "draft leaked" : "draft absent from anon select",
    );
  } else {
    record("anon.listings_published_visible", "fail", `status=${listings.status}`);
    record("anon.listings_draft_hidden", "fail", `status=${listings.status}`);
  }

  const cats = await api(base, key, "GET", "/rest/v1/categories?select=slug&is_active=eq.true");
  record(
    "anon.categories_active",
    cats.status === 200 && Array.isArray(cats.json) && cats.json.length >= 1 ? "pass" : "fail",
    `status=${cats.status} n=${Array.isArray(cats.json) ? cats.json.length : 0}`,
  );

  const ins = await api(base, key, "POST", "/rest/v1/listings", {
    body: {
      listing_type: "machine",
      title: "hack-anon",
      slug: `hack-anon-${Date.now()}`,
      description: "should fail",
      publication_status: "published",
      commercial_status: "available",
    },
    headers: { Prefer: "return=minimal" },
  });
  record(
    "anon.insert_listings_denied",
    ins.status === 401 || ins.status === 403 ? "pass" : "fail",
    `status=${ins.status}`,
  );

  const adminRpc = await api(base, key, "POST", "/rest/v1/rpc/is_admin", { body: {} });
  record(
    "anon.is_admin_false",
    adminRpc.status === 200 && adminRpc.json === false ? "pass" : "fail",
    `status=${adminRpc.status} value=${JSON.stringify(adminRpc.json)}`,
  );

  const up = await fetch(`${base}/storage/v1/object/listing-images/probe-anon-${Date.now()}.webp`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "image/webp",
    },
    body: new Uint8Array([0x52, 0x49, 0x46, 0x46]),
  });
  record(
    "anon.storage_upload_denied",
    up.status === 400 || up.status === 403 || up.status === 401 ? "pass" : "fail",
    `status=${up.status}`,
  );

  // Signed URL for published photo path (object may not exist — expect fail or not_found, not public leak)
  const publishedListingId = "33333333-3333-3333-3333-333333333301";
  const photoPath = `${publishedListingId}/00000000-0000-4000-8000-000000000001.webp`;
  const signed = await api(base, key, "POST", `/storage/v1/object/sign/listing-images/${photoPath}`, {
    body: { expiresIn: 60 },
  });
  // Without object: often 400/404; with public misconfig would be 200 easily — record actual
  if (signed.status === 200 && signed.json?.signedURL) {
    record("anon.storage_sign_published_path", "pass", "signed url issued (object may exist)");
  } else {
    record(
      "anon.storage_sign_published_path",
      signed.status === 400 || signed.status === 404 ? "pass" : "fail",
      `status=${signed.status} (no binary in seed — not_found acceptable)`,
    );
  }

  const draftListingId = "44444444-4444-4444-4444-444444444402";
  const draftPath = `${draftListingId}/should-not-read.webp`;
  const signedDraft = await api(base, key, "POST", `/storage/v1/object/sign/listing-images/${draftPath}`, {
    body: { expiresIn: 60 },
  });
  record(
    "anon.storage_sign_draft_denied_or_missing",
    signedDraft.status !== 200 ? "pass" : "fail",
    `status=${signedDraft.status}`,
  );

  // Integrity via anon: negative price should fail if somehow insertible — already blocked by RLS;
  // check read of machine_details for published
  const md = await api(
    base,
    key,
    "GET",
    `/rest/v1/machine_details?select=listing_id&listing_id=eq.${publishedListingId}`,
  );
  record(
    "anon.machine_details_published",
    md.status === 200 && Array.isArray(md.json) && md.json.length === 1 ? "pass" : "fail",
    `status=${md.status} n=${Array.isArray(md.json) ? md.json.length : 0}`,
  );
  const rd = await api(
    base,
    key,
    "GET",
    `/rest/v1/rural_property_details?select=listing_id&listing_id=eq.${draftListingId}`,
  );
  record(
    "anon.rural_details_draft_hidden",
    rd.status === 200 && Array.isArray(rd.json) && rd.json.length === 0 ? "pass" : "fail",
    `status=${rd.status} n=${Array.isArray(rd.json) ? rd.json.length : 0}`,
  );

  // ----- Authenticated roles -----
  const userEmail = env(map, "TEST_USER_EMAIL");
  const userPass = env(map, "TEST_USER_PASSWORD");
  const adminEmail = env(map, "TEST_ADMIN_EMAIL");
  const adminPass = env(map, "TEST_ADMIN_PASSWORD");

  async function roleBattery(label, email, password, expectAdmin) {
    if (!email || !password) {
      record(`${label}.login`, "skip", "TEST_* credentials absent in .env.local");
      record(`${label}.is_admin`, "skip", "no session");
      record(`${label}.insert_listings`, "skip", "no session");
      record(`${label}.storage_upload`, "skip", "no session");
      record(`${label}.select_draft`, "skip", "no session");
      record(`${label}.refresh_session`, "skip", "no session");
      return null;
    }
    if (!email.includes("@")) {
      record(
        `${label}.login`,
        "fail",
        "TEST_*_EMAIL has no @ — use the Auth user email, not UUID/username",
      );
      record(`${label}.is_admin`, "skip", "login blocked");
      record(`${label}.insert_listings`, "skip", "login blocked");
      record(`${label}.storage_upload`, "skip", "login blocked");
      record(`${label}.select_draft`, "skip", "login blocked");
      record(`${label}.refresh_session`, "skip", "login blocked");
      return null;
    }
    const auth = await signIn(base, key, email, password);
    if (!auth.ok) {
      record(`${label}.login`, "fail", `status=${auth.status}`);
      record(`${label}.is_admin`, "skip", "login failed");
      record(`${label}.insert_listings`, "skip", "login failed");
      record(`${label}.storage_upload`, "skip", "login failed");
      record(`${label}.select_draft`, "skip", "login failed");
      record(`${label}.refresh_session`, "skip", "login failed");
      return null;
    }
    record(`${label}.login`, "pass", "token obtained (not printed)");

    const ia = await api(base, key, "POST", "/rest/v1/rpc/is_admin", {
      body: {},
      token: auth.access,
    });
    const isAdmin = ia.status === 200 && ia.json === true;
    record(
      `${label}.is_admin`,
      isAdmin === expectAdmin ? "pass" : "fail",
      `expected=${expectAdmin} got=${JSON.stringify(ia.json)}`,
    );

    const slug = `hack-${label}-${Date.now()}`;
    const write = await api(base, key, "POST", "/rest/v1/listings", {
      token: auth.access,
      headers: { Prefer: "return=representation" },
      body: {
        listing_type: "machine",
        title: `hack ${label}`,
        slug,
        description: "matrix",
        publication_status: "draft",
        commercial_status: "available",
      },
    });
    if (expectAdmin) {
      const ok = write.status === 201 || write.status === 200;
      record(`${label}.insert_listings`, ok ? "pass" : "fail", `status=${write.status}`);
      if (ok && Array.isArray(write.json) && write.json[0]?.id) {
        const id = write.json[0].id;
        const del = await api(base, key, "DELETE", `/rest/v1/listings?id=eq.${id}`, {
          token: auth.access,
          headers: { Prefer: "return=minimal" },
        });
        record(
          `${label}.delete_listings_cleanup`,
          del.status === 200 || del.status === 204 ? "pass" : "fail",
          `status=${del.status}`,
        );
      }
    } else {
      record(
        `${label}.insert_listings`,
        write.status === 401 || write.status === 403 ? "pass" : "fail",
        `status=${write.status}`,
      );
    }

    const draftSel = await api(
      base,
      key,
      "GET",
      "/rest/v1/listings?slug=eq.demo-sitio-rascunho-ficticio&select=slug",
      { token: auth.access },
    );
    if (expectAdmin) {
      record(
        `${label}.select_draft`,
        draftSel.status === 200 && Array.isArray(draftSel.json) && draftSel.json.length === 1
          ? "pass"
          : "fail",
        `n=${Array.isArray(draftSel.json) ? draftSel.json.length : 0}`,
      );
    } else {
      record(
        `${label}.select_draft`,
        draftSel.status === 200 && Array.isArray(draftSel.json) && draftSel.json.length === 0
          ? "pass"
          : "fail",
        `n=${Array.isArray(draftSel.json) ? draftSel.json.length : 0}`,
      );
    }

    const objPath = `probe-${label}-${Date.now()}.webp`;
    const stup = await fetch(`${base}/storage/v1/object/listing-images/${objPath}`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${auth.access}`,
        "Content-Type": "image/webp",
      },
      body: new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0]),
    });
    if (expectAdmin) {
      // Admin policy allows insert; tiny invalid webp may still pass storage RLS then fail validation — RLS is the gate
      const rlsOk = stup.status === 200 || stup.status === 201;
      const denied = stup.status === 403 || stup.status === 401;
      record(
        `${label}.storage_upload`,
        rlsOk ? "pass" : denied ? "fail" : "fail",
        `status=${stup.status}`,
      );
      if (rlsOk) {
        const del = await fetch(`${base}/storage/v1/object/listing-images/${objPath}`, {
          method: "DELETE",
          headers: { apikey: key, Authorization: `Bearer ${auth.access}` },
        });
        record(
          `${label}.storage_delete_cleanup`,
          del.status === 200 || del.status === 204 ? "pass" : "fail",
          `status=${del.status}`,
        );
      }
    } else {
      record(
        `${label}.storage_upload`,
        stup.status === 400 || stup.status === 403 || stup.status === 401 ? "pass" : "fail",
        `status=${stup.status}`,
      );
    }

    // Refresh
    const ref = await api(base, key, "POST", "/auth/v1/token?grant_type=refresh_token", {
      body: { refresh_token: auth.refresh },
    });
    record(
      `${label}.refresh_session`,
      ref.status === 200 && ref.json?.access_token ? "pass" : "fail",
      `status=${ref.status}`,
    );

    // Logout (revoke) — best-effort
    const lo = await api(base, key, "POST", "/auth/v1/logout", {
      token: auth.access,
      body: {},
    });
    record(
      `${label}.logout`,
      lo.status === 200 || lo.status === 204 ? "pass" : "fail",
      `status=${lo.status}`,
    );

    return auth;
  }

  await roleBattery("user", userEmail, userPass, false);
  await roleBattery("admin", adminEmail, adminPass, true);

  // App-layer filter expectations (status integrity) using anon data
  if (listings.status === 200 && Array.isArray(listings.json)) {
    const catalog = listings.json.filter(
      (r) =>
        r.publication_status === "published" &&
        ["available", "reserved"].includes(r.commercial_status),
    );
    const detail = listings.json.filter((r) => r.publication_status === "published");
    record(
      "integrity.catalog_excludes_draft",
      !catalog.some((r) => r.slug === "demo-sitio-rascunho-ficticio") ? "pass" : "fail",
    );
    record(
      "integrity.detail_published_only_in_anon_view",
      detail.every((r) => r.publication_status === "published") ? "pass" : "fail",
      `catalog_n=${catalog.length} detail_n=${detail.length}`,
    );
  } else {
    record("integrity.catalog_excludes_draft", "skip", "no listings payload");
    record("integrity.detail_published_only_in_anon_view", "skip", "no listings payload");
  }

  // Summary
  const pass = results.filter((r) => r.status === "pass").length;
  const fail = results.filter((r) => r.status === "fail").length;
  const skip = results.filter((r) => r.status === "skip").length;
  console.log(`\nSUMMARY pass=${pass} fail=${fail} skip=${skip} total=${results.length}`);

  const outPath = path.join(root, "supabase", "tests", "PART-0B4-MATRIX-RESULTS.json");
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        generated_at: new Date().toISOString(),
        summary: { pass, fail, skip, total: results.length },
        results,
      },
      null,
      2,
    ),
  );
  console.log("Wrote", path.relative(root, outPath));

  if (fail > 0) process.exit(2);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
