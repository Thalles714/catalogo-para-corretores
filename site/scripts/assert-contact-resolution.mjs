/**
 * Block 5 — contact resolution precedence (no network).
 * Invoked by: npm run test:contact
 *
 * Tests pure helpers in whatsapp-digits.ts (no @/ imports) and asserts
 * wa.me encoding contract inline to avoid Next path-alias loading.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = path.join(root, "src");

const digitsMod = await import(
  pathToFileURL(path.join(srcRoot, "lib/contact/whatsapp-digits.ts")).href
);

const {
  normalizeWhatsAppDigits,
  isValidWhatsAppDigits,
  formatWhatsAppDisplay,
  resolveEffectiveWhatsAppDigits,
  formatWhatsAppTelephoneE164,
} = digitsMod;

assert.equal(normalizeWhatsAppDigits("(11) 99999-0000"), "11999990000");
assert.equal(normalizeWhatsAppDigits("+55 11 99999-0000"), "5511999990000");
assert.equal(normalizeWhatsAppDigits(null), "");
assert.ok(isValidWhatsAppDigits("5500000000000"));
assert.ok(isValidWhatsAppDigits("11999990000"));
assert.equal(isValidWhatsAppDigits("123"), false);
assert.equal(isValidWhatsAppDigits(""), false);
assert.equal(isValidWhatsAppDigits("abc"), false);

assert.match(formatWhatsAppDisplay("5500000000000"), /\+55/);
assert.match(formatWhatsAppDisplay("11999990000"), /^\(11\)/);
assert.equal(formatWhatsAppTelephoneE164("5500000000000"), "+5500000000000");
assert.equal(formatWhatsAppTelephoneE164("bad"), null);

const company = "5500000000000";
const custom = "5511999887766";

assert.equal(
  resolveEffectiveWhatsAppDigits({
    override: custom,
    companyDefault: company,
  }),
  custom,
  "valid custom wins",
);

assert.equal(
  resolveEffectiveWhatsAppDigits({
    override: null,
    companyDefault: company,
  }),
  company,
  "null override inherits company",
);

assert.equal(
  resolveEffectiveWhatsAppDigits({
    override: "",
    companyDefault: company,
  }),
  company,
  "empty override inherits company — must not erase default",
);

assert.equal(
  resolveEffectiveWhatsAppDigits({
    override: "12345",
    companyDefault: company,
  }),
  company,
  "invalid override does not replace valid default",
);

assert.equal(
  resolveEffectiveWhatsAppDigits({
    override: "12345",
    companyDefault: "xx",
    fallback: company,
  }),
  company,
  "fallback used when override and company invalid",
);

assert.equal(
  resolveEffectiveWhatsAppDigits({
    override: null,
    companyDefault: null,
    fallback: null,
  }),
  null,
  "safe absence when nothing valid",
);

/** Mirrors buildWhatsAppUrl digit + encode contract without loading @/ modules. */
function buildUrl(digits, message) {
  const number = resolveEffectiveWhatsAppDigits({ override: digits });
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

const withCustom = buildUrl(custom, 'Olá! Interesse na máquina "Trator X".');
assert.ok(withCustom);
assert.match(withCustom, new RegExp(`^https://wa\\.me/${custom}\\?text=`));
assert.ok(decodeURIComponent(withCustom.split("text=")[1]).includes("Trator X"));

const withCompany = buildUrl(company, "Olá teste");
assert.ok(withCompany);
assert.equal(decodeURIComponent(withCompany.split("text=")[1]), "Olá teste");

assert.equal(buildUrl("", "x"), null);
assert.equal(buildUrl("12", "x"), null);

const whatsappSrc = fs.readFileSync(path.join(srcRoot, "lib/whatsapp.ts"), "utf8");
assert.ok(whatsappSrc.includes("resolveEffectiveWhatsAppDigits"));
assert.ok(whatsappSrc.includes("encodeURIComponent"));
assert.ok(whatsappSrc.includes("return null"));

const buttonSrc = fs.readFileSync(
  path.join(srcRoot, "components/ui/whatsapp-button.tsx"),
  "utf8",
);
assert.ok(buttonSrc.includes("if (!realHref)"));
assert.ok(buttonSrc.includes("return null"));
assert.ok(buttonSrc.includes("DEMO_PORTFOLIO"));

console.log("PASS contact resolution precedence");
console.log("PASS invalid/empty override does not erase default");
console.log("PASS WhatsApp URL encode + safe absence (no broken href)");
console.log("assert-contact-resolution: all passed");
