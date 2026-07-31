/**
 * Assert isNavActive() page-current rules (no hash links as current page).
 * Run: npm run test:nav
 */
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const { isNavActive } = await import(
  pathToFileURL(path.join(root, "src/lib/nav/is-nav-active.ts")).href,
);

assert.equal(isNavActive("/", "/"), true);
assert.equal(isNavActive("/maquinas", "/"), false);
assert.equal(isNavActive("/maquinas", "/maquinas"), true);
assert.equal(isNavActive("/maquinas/item", "/maquinas"), true);
assert.equal(isNavActive("/fazendas-sitios", "/fazendas-sitios"), true);
assert.equal(isNavActive("/fazendas-sitios/x", "/fazendas-sitios"), true);
assert.equal(isNavActive("/", "/#sobre"), false);
assert.equal(isNavActive("/", "/#contato"), false);
assert.equal(isNavActive("/maquinas", "/#sobre"), false);
assert.equal(isNavActive("/other", "/maquinas"), false);

console.log("PASS isNavActive home / catalogs / subroutes");
console.log("PASS hash links never aria-current=page");
console.log("assert-nav-active: all passed");
