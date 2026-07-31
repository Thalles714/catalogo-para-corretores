/**
 * Assert mobile menu focus-restore policy.
 * Run: node --experimental-strip-types scripts/assert-menu-focus.mjs
 */
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const mod = await import(
  pathToFileURL(path.join(root, "src/lib/a11y/menu-focus.ts")).href,
);

const { shouldRestoreFocusOnClose, restoreFocusToOpener } = mod;

assert.equal(shouldRestoreFocusOnClose("escape"), true);
assert.equal(shouldRestoreFocusOnClose("toggle"), true);
assert.equal(shouldRestoreFocusOnClose("dismiss"), true);
assert.equal(
  shouldRestoreFocusOnClose("navigate"),
  false,
  "navigation must not steal focus back to opener",
);
console.log("PASS shouldRestoreFocusOnClose reasons");

{
  let focused = false;
  const opener = { focus: () => { focused = true; } };
  assert.equal(restoreFocusToOpener(opener, true), true);
  assert.equal(focused, true);
  focused = false;
  assert.equal(restoreFocusToOpener(opener, false), false);
  assert.equal(focused, false);
  assert.equal(restoreFocusToOpener(null, true), false);
  console.log("PASS restoreFocusToOpener");
}

console.log("assert-menu-focus: OK");
