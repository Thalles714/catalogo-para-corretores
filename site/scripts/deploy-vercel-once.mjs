/**
 * Production deploy for site/ → Vercel project piaui-catalogo.
 * Loads remote env from .env.vercel. Secrets go via stdin to `vercel env add`, never argv.
 *
 * Usage: node scripts/deploy-vercel-once.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envCandidates = [
  resolve(siteRoot, ".env.vercel"),
  resolve(siteRoot, ".env.production.local"),
];

/** @param {string} path */
function loadEnvFile(path) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

/**
 * @param {string[]} args  // never include secret values
 * @param {{ input?: string, inherit?: boolean }} [opts]
 */
function vercel(args, opts = {}) {
  return spawnSync("npx", ["--yes", "vercel@latest", ...args], {
    cwd: siteRoot,
    shell: true,
    encoding: "utf8",
    input: opts.input,
    stdio: opts.inherit
      ? "inherit"
      : opts.input !== undefined
        ? ["pipe", "pipe", "pipe"]
        : ["ignore", "pipe", "pipe"],
  });
}

const envPath = envCandidates.find((p) => existsSync(p));
if (!envPath) {
  console.error(
    "Missing env file. Create site/.env.vercel with remote NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
  );
  process.exit(1);
}

const local = loadEnvFile(envPath);
const rel = envPath.slice(siteRoot.length).replaceAll("\\", "/");
console.log(`Using env file: site${rel.startsWith("/") ? rel : `/${rel}`}`);

for (const key of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"]) {
  if (!local[key]?.trim()) {
    console.error(`Missing ${key}`);
    process.exit(1);
  }
}
if (/127\.0\.0\.1|localhost/i.test(local.NEXT_PUBLIC_SUPABASE_URL)) {
  console.error("Refusing deploy: NEXT_PUBLIC_SUPABASE_URL is local.");
  process.exit(1);
}

/** @type {Record<string, string>} */
const inject = {
  NEXT_PUBLIC_SUPABASE_URL: local.NEXT_PUBLIC_SUPABASE_URL.trim(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: local.NEXT_PUBLIC_SUPABASE_ANON_KEY.trim(),
  NEXT_PUBLIC_WHATSAPP_NUMBER:
    local.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim() || "5500000000000",
};
if (local.NEXT_PUBLIC_APP_URL?.trim()) {
  inject.NEXT_PUBLIC_APP_URL = local.NEXT_PUBLIC_APP_URL.trim();
}

const targets = ["production", "preview", "development"];
console.log("Upserting project env keys:", Object.keys(inject).join(", "));

for (const [key, value] of Object.entries(inject)) {
  for (const target of targets) {
    vercel(["env", "rm", key, target, "--yes"]);
    const add = vercel(["env", "add", key, target], { input: `${value}\n` });
    if (add.status !== 0) {
      console.error(`Failed to set ${key} for ${target}`);
      const err = (add.stderr || add.stdout || "").trim();
      if (err) console.error(err);
      process.exit(add.status ?? 1);
    }
  }
}

console.log("Deploying production (piaui-catalogo)…");
const deploy = vercel(["deploy", "--prod", "--yes"], { inherit: true });
process.exit(deploy.status ?? 1);
