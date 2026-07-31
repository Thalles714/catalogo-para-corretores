/**
 * Manages development admins through the Supabase Auth Admin API. This script
 * is terminal-only and must never be imported by application code.
 *
 * Required server-side environment:
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * Optional environment:
 *   PIAUI_SUPABASE_URL (falls back to NEXT_PUBLIC_SUPABASE_URL)
 *   PIAUI_ADMIN_EMAIL
 *   PIAUI_ADMIN_PASSWORD (prefer the hidden prompt instead)
 *   PIAUI_ADMIN_CONFIRM=LOCAL or REMOTE
 *
 * Usage:
 *   npm run admin:create
 *   npm run admin:promote -- --email admin@example.local
 *   npm run admin:password -- --email admin@example.local
 *   npm run admin:revoke -- --email admin@example.local
 */
import { createInterface } from "node:readline";

function fail(message) {
  console.error(`Admin creation failed: ${message}`);
  process.exitCode = 1;
}

function argument(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function hasFlag(name) {
  return process.argv.includes(name);
}

function action() {
  const value = argument("--action") ?? "create";
  if (!["create", "promote", "password", "revoke"].includes(value)) {
    throw new Error("Unknown action. Use create, promote, password, or revoke.");
  }
  return value;
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function prompt(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function promptHidden(question) {
  if (!process.stdin.isTTY || !process.stdout.isTTY || !process.stdin.setRawMode) {
    throw new Error(
      "PIAUI_ADMIN_PASSWORD is required when a hidden terminal prompt is unavailable.",
    );
  }

  process.stdout.write(question);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding("utf8");

  return new Promise((resolve, reject) => {
    let value = "";
    const finish = () => {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.removeListener("data", onData);
      process.stdout.write("\n");
    };
    const onData = (char) => {
      if (char === "\r" || char === "\n") {
        finish();
        resolve(value);
        return;
      }
      if (char === "\u0003") {
        finish();
        reject(new Error("Cancelled."));
        return;
      }
      if (char === "\u007f" || char === "\b") {
        value = value.slice(0, -1);
        return;
      }
      value += char;
    };

    process.stdin.on("data", onData);
  });
}

function getBaseUrl() {
  const raw =
    process.env.PIAUI_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  try {
    return new URL(raw);
  } catch {
    throw new Error(
      "Set PIAUI_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL to a valid Supabase URL.",
    );
  }
}

function assertTarget(baseUrl) {
  const isLocal = ["localhost", "127.0.0.1", "::1"].includes(baseUrl.hostname);

  if (isLocal) {
    if (process.env.PIAUI_ADMIN_CONFIRM !== "LOCAL") {
      throw new Error("Set PIAUI_ADMIN_CONFIRM=LOCAL before creating a local admin.");
    }
    return;
  }

  if (!hasFlag("--allow-remote") || process.env.PIAUI_ADMIN_CONFIRM !== "REMOTE") {
    throw new Error(
      "Remote targets are blocked. Use --allow-remote and set PIAUI_ADMIN_CONFIRM=REMOTE only after verifying the target is the intended development project.",
    );
  }
}

async function request(url, serviceRoleKey, options) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch {
    throw new Error("Could not reach Supabase. Verify the URL and network connection.");
  }

  if (!response.ok) {
    throw new Error(`Supabase rejected the ${options.method ?? "GET"} request (HTTP ${response.status}).`);
  }

  return response;
}

async function getUserByEmail(base, serviceRoleKey, email) {
  const response = await request(
    `${base}/auth/v1/admin/users?page=1&per_page=1000`,
    serviceRoleKey,
    { method: "GET" },
  );
  const body = await response.json();
  const users = Array.isArray(body?.users) ? body.users : [];
  const match = users.find(
    (user) => typeof user?.email === "string" && user.email.toLowerCase() === email,
  );

  if (!match) {
    throw new Error(
      "No Auth user matched that e-mail in the first 1000 users. Verify the account in Supabase Dashboard before making changes.",
    );
  }
  if (!match.id || typeof match.id !== "string") {
    throw new Error("The matching Auth user has no usable identifier.");
  }
  return match;
}

async function setProfileRole(base, serviceRoleKey, userId, role) {
  const response = await request(
    `${base}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`,
    serviceRoleKey,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ role }),
    },
  );
  const profiles = await response.json();
  const profile = Array.isArray(profiles) ? profiles[0] : null;
  if (profile?.id !== userId || profile.role !== role) {
    throw new Error(
      `Profile role could not be verified as ${role}. Do not rely on this account until public.profiles is checked.`,
    );
  }
}

async function getPassword() {
  let password = process.env.PIAUI_ADMIN_PASSWORD;
  if (!password) {
    password = await promptHidden("New admin password (hidden): ");
  }
  if (password.length < 12) {
    throw new Error("Use a password with at least 12 characters (14+ recommended).");
  }
  return password;
}

async function main() {
  if (hasFlag("--help")) {
    console.log(
      "Usage: npm run admin:create -- [--email email] [--dry-run] [--allow-remote]",
    );
    return;
  }

  const requestedAction = action();
  const baseUrl = getBaseUrl();
  assertTarget(baseUrl);

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY (server/terminal only).");
  }

  const email = (
    argument("--email") ??
    process.env.PIAUI_ADMIN_EMAIL ??
    (await prompt("Admin e-mail: "))
  )
    .trim()
    .toLowerCase();
  if (!isValidEmail(email)) {
    throw new Error("Provide a valid admin e-mail.");
  }

  if (hasFlag("--dry-run")) {
    console.log(`Dry run passed for ${requestedAction}. No user, password, or role was changed.`);
    return;
  }

  const base = baseUrl.toString().replace(/\/$/, "");
  if (requestedAction === "create") {
    try {
      await getUserByEmail(base, serviceRoleKey, email);
      throw new Error(
        "An Auth user already exists for this e-mail. Use admin:promote or admin:password explicitly.",
      );
    } catch (error) {
      if (!(error instanceof Error) || !error.message.startsWith("No Auth user matched")) {
        throw error;
      }
    }

    let password = await getPassword();
    const createResponse = await request(`${base}/auth/v1/admin/users`, serviceRoleKey, {
      method: "POST",
      body: JSON.stringify({ email, password, email_confirm: true }),
    });
    password = "";
    const user = await createResponse.json();
    if (!user?.id || typeof user.id !== "string") {
      throw new Error("Supabase created no usable user identifier; no promotion was attempted.");
    }
    await setProfileRole(base, serviceRoleKey, user.id, "admin");
    console.log(`Admin account created and role verified for ${email}.`);
    return;
  }

  const user = await getUserByEmail(base, serviceRoleKey, email);
  if (requestedAction === "promote") {
    await setProfileRole(base, serviceRoleKey, user.id, "admin");
    console.log(`Existing account role verified as admin for ${email}.`);
    return;
  }

  if (requestedAction === "revoke") {
    await setProfileRole(base, serviceRoleKey, user.id, "user");
    console.log(`Existing account role verified as user for ${email}.`);
    return;
  }

  let password = await getPassword();
  await request(`${base}/auth/v1/admin/users/${encodeURIComponent(user.id)}`, serviceRoleKey, {
    method: "PUT",
    body: JSON.stringify({ password }),
  });
  password = "";
  console.log(`Password updated for the existing account ${email}.`);
}

main().catch((error) => {
  fail(error instanceof Error ? error.message : "Unexpected error.");
});
