// Local test user bootstrap — run ONLY against local Supabase.
// Does NOT commit passwords. Does NOT run against production.
//
// Usage (PowerShell), after `npx supabase start` and `db reset`:
//
//   $env:NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321"
//   $env:SUPABASE_SERVICE_ROLE_KEY = "<from supabase status>"
//   $env:TEST_USER_EMAIL = "user@example.local"
//   $env:TEST_USER_PASSWORD = "<generate-a-strong-password>"
//   $env:TEST_ADMIN_EMAIL = "admin@example.local"
//   $env:TEST_ADMIN_PASSWORD = "<generate-a-strong-password>"
//   node scripts/create-local-test-users.mjs

async function createUser(email, password) {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const res = await fetch(`${baseUrl}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  const body = await res.json();
  if (!res.ok) {
    console.error("Failed to create user:", res.status);
    process.exit(1);
  }
  console.log(`Created user: ${email} id=${body.id}`);
  return body;
}

async function promoteAdmin(userId) {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const res = await fetch(`${baseUrl}/rest/v1/profiles?id=eq.${userId}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({ role: "admin" }),
  });
  if (!res.ok) {
    console.error("Failed to promote admin:", res.status);
    process.exit(1);
  }
  console.log(`Promoted admin id=${userId}`);
}

async function main() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  if (!base.includes("127.0.0.1") && !base.includes("localhost")) {
    console.error("Refusing to run: NEXT_PUBLIC_SUPABASE_URL is not local.");
    process.exit(1);
  }
  for (const key of [
    "SUPABASE_SERVICE_ROLE_KEY",
    "TEST_USER_EMAIL",
    "TEST_USER_PASSWORD",
    "TEST_ADMIN_EMAIL",
    "TEST_ADMIN_PASSWORD",
  ]) {
    if (!process.env[key]) {
      console.error(`Missing env: ${key}`);
      process.exit(1);
    }
  }

  const common = await createUser(
    process.env.TEST_USER_EMAIL,
    process.env.TEST_USER_PASSWORD,
  );
  const admin = await createUser(
    process.env.TEST_ADMIN_EMAIL,
    process.env.TEST_ADMIN_PASSWORD,
  );
  await promoteAdmin(admin.id);
  console.log("Done. Common:", common.id, "Admin:", admin.id);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
