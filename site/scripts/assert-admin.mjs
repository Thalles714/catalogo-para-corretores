/**
 * Part 5.1 admin foundation contracts.
 * Run: npm run test:admin
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");
const read = (...parts) => fs.readFileSync(path.join(src, ...parts), "utf8");

const auth = read("lib", "auth", "index.ts");
const layout = read("app", "admin", "layout.tsx");
const denied = read("components", "admin", "admin-access-denied.tsx");
assert.ok(auth.includes("getValidatedAuthUser"));
assert.ok(auth.includes('reason: "unauthenticated"'));
assert.ok(auth.includes('reason: "forbidden"'));
assert.ok(auth.includes('return { ok: true, user }'));
assert.ok(layout.includes("requireCatalogManager"));
assert.ok(layout.includes('redirect("/login?next=/admin")'));
assert.ok(layout.includes("AdminAccessDenied"));
assert.ok(denied.includes("Você não tem acesso ao painel"));
assert.ok(denied.includes("Esta conta não possui permissão administrativa."));
assert.ok(denied.includes("logoutAction"));
assert.ok(denied.includes("Sair e entrar com outra conta"));
assert.ok(denied.includes('href="/"'));
assert.ok(denied.includes("Voltar ao site"));
assert.ok(denied.includes("useFormStatus"));
assert.ok(denied.includes("disabled={pending}"));
console.log("PASS anon redirect, non-admin exit, admin gate");

const dashboard = read("app", "admin", "page.tsx");
assert.ok(dashboard.includes("fetchAdminDashboardStats"));
assert.ok(dashboard.includes("fetchAdminRecentListings"));
for (const label of ["Total de anúncios", "Publicados", "Rascunhos", "Pendências", "Pendências para revisar"]) {
  assert.ok(dashboard.includes(label), `dashboard missing ${label}`);
}
console.log("PASS dashboard renders real query data");

const rural = read("app", "admin", "imoveis", "page.tsx");
const machines = read("app", "admin", "maquinas", "page.tsx");
const pagination = read("components", "admin", "admin-empty-state.tsx");
assert.ok(rural.includes("searchParams") && machines.includes("searchParams"));
assert.ok(rural.includes("fetchAdminRuralList") && machines.includes("fetchAdminMachineList"));
assert.ok(pagination.includes("URLSearchParams") && pagination.includes('k !== "page"'));
assert.ok(pagination.includes('aria-label="Paginação"'));
console.log("PASS filters preserve URL and pagination");

const publicQueries = read("lib", "listings", "queries.ts");
assert.ok(publicQueries.includes("publication_status"));
assert.ok(publicQueries.includes("published"));
console.log("PASS public listing queries restrict drafts");

const clientFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.(ts|tsx)$/.test(entry.name)) clientFiles.push(file);
  }
}
walk(path.join(src, "components"));
walk(path.join(src, "app"));
for (const file of clientFiles) {
  const text = fs.readFileSync(file, "utf8");
  if (text.startsWith('"use client"') || text.startsWith("'use client'")) {
    assert.ok(!/service_role|SERVICE_ROLE/.test(text), `service role reference in client file ${file}`);
  }
}
console.log("PASS no service_role in client components");

const hero = read("components", "admin", "hero-selection-preview.tsx");
assert.ok(hero.includes("[0, 1].map") || hero.includes("Destaque {slot}"));
assert.ok(hero.includes("Trocar") && hero.includes("Remover"));
assert.ok(
  hero.includes("Trocar imagem") || hero.includes("Salvar destaque"),
  "admin destaques must expose banner image/save controls",
);
assert.ok(hero.includes("Remover imagem") || hero.includes("Remover anúncio"));
const shell = read("components", "admin", "admin-shell.tsx");
assert.ok(shell.includes('role="dialog"') && shell.includes('aria-modal="true"'));
assert.ok(shell.includes("Escape") && shell.includes("document.body.style.overflow"));
assert.ok(shell.includes("toggle.current?.focus()"));
assert.ok(shell.includes("canManageContact"));
assert.ok(shell.includes("/admin/contato") || read("lib", "admin", "types.ts").includes("/admin/contato"));
const adminTypes = read("lib", "admin", "types.ts");
assert.ok(adminTypes.includes("/admin/usuarios"));
assert.ok(adminTypes.includes('adminOnly: true'));
assert.match(adminTypes, /destaques[\s\S]*adminOnly:\s*true/);
const usersPage = read("app", "admin", "usuarios", "page.tsx");
assert.ok(usersPage.includes("requireAdmin"));
assert.ok(usersPage.includes("UsersManagement"));
const userActions = read("app", "admin", "user-actions.ts");
assert.ok(userActions.includes("admin_set_profile_role"));
assert.ok(userActions.includes("createServiceRoleClient"));
assert.ok(userActions.includes("requireAdmin"));
assert.ok(!userActions.includes('"use client"'));
console.log("PASS admin shell a11y + Block 5 contact nav gate + Block 7 users");
assert.ok(shell.includes("Catálogo Rural PI") && shell.includes("Novo anúncio"));
assert.ok(shell.includes("createPortal") && shell.includes("document.body"));
assert.ok(shell.includes("relative z-10"));
console.log("PASS maximum two hero slots and accessible mobile menu");

console.log("assert-admin: all passed");
