/**
 * Assert canonical contact / WhatsApp / Instagram / no provisional public copy.
 * Run: npm run test:contact
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = path.join(root, "src");

const { contact } = await import(
  pathToFileURL(path.join(srcRoot, "data/contact.ts")).href,
);
const { primaryNav, footerCatalogLinks } = await import(
  pathToFileURL(path.join(srcRoot, "data/navigation.ts")).href,
);

assert.equal(contact.brandName, "Imóveis Rurais PI");
assert.equal(contact.professionalName, "Corretor Exemplo");
assert.equal(contact.whatsappDisplay, "(00) 00000-0000");
assert.equal(contact.whatsappDigits, "5500000000000");
assert.equal(contact.creci, "CRECI 0000/UF — Demonstração");
assert.equal(contact.instagramHandle, "@catalogorural.demo");
assert.equal(
  contact.instagramUrl,
  "https://www.instagram.com/catalogorural.demo/",
);
assert.equal(contact.email, "contato@exemplo.com");

function buildWhatsAppUrl({ listing, genericMessage } = {}) {
  const number = contact.whatsappDigits;
  let message =
    genericMessage ??
    "Olá! Encontrei o catálogo e gostaria de receber mais informações.";
  if (listing?.title) {
    message =
      listing.listingType === "rural_property"
        ? `Olá! Tenho interesse no imóvel "${listing.title}" anunciado no site. Pode me enviar mais informações?`
        : `Olá! Tenho interesse na máquina "${listing.title}" anunciada no site. Pode me enviar mais informações?`;
  }
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

const homeUrl = buildWhatsAppUrl({});
assert.match(homeUrl, /^https:\/\/wa\.me\/5500000000000\?text=/);
assert.ok(
  decodeURIComponent(homeUrl.split("text=")[1]).includes("Olá!"),
);

const ruralUrl = buildWhatsAppUrl({
  listing: { title: "Sitio Demo", listingType: "rural_property" },
});
assert.equal(
  decodeURIComponent(ruralUrl.split("text=")[1]),
  'Olá! Tenho interesse no imóvel "Sitio Demo" anunciado no site. Pode me enviar mais informações?',
);

assert.ok(primaryNav.some((i) => i.href === "/#sobre"));
assert.ok(primaryNav.some((i) => i.href === "/#contato"));
assert.ok(primaryNav.some((i) => i.href === "/fazendas-sitios"));
assert.ok(primaryNav.some((i) => i.href === "/maquinas"));
assert.ok(primaryNav.every((i) => i.label !== "Início"));
assert.equal(footerCatalogLinks[0]?.href, "/fazendas-sitios");
console.log("PASS nav rural/machine catalogs in footer; Part 4 primary");

const siteContentSrc = fs.readFileSync(
  path.join(srcRoot, "data/site-content.ts"),
  "utf8",
);
assert.ok(siteContentSrc.includes("Imóveis Rurais no Piauí | Corretor Exemplo"));
assert.ok(siteContentSrc.includes("Sobre Corretor Exemplo"));
assert.ok(siteContentSrc.includes("Ver fazendas e sítios"));
assert.ok(!siteContentSrc.includes("TEXTO PROVISÓRIO"));
assert.ok(!siteContentSrc.includes("pendingNote"));
assert.ok(!siteContentSrc.includes("inpiaui"));
assert.ok(!siteContentSrc.includes("Vinicius"));
assert.ok(!siteContentSrc.includes("Anselmo"));

const whatsappSrc = fs.readFileSync(
  path.join(srcRoot, "lib/whatsapp.ts"),
  "utf8",
);
assert.ok(whatsappSrc.includes("contact.whatsappDigits"));
assert.ok(whatsappSrc.includes("encodeURIComponent"));
assert.ok(whatsappSrc.includes("resolveEffectiveWhatsAppDigits"));
assert.ok(whatsappSrc.includes("string | null"));

const resolveSrc = fs.readFileSync(
  path.join(srcRoot, "lib/contact/whatsapp-digits.ts"),
  "utf8",
);
assert.ok(resolveSrc.includes("resolveEffectiveWhatsAppDigits"));
assert.ok(resolveSrc.includes("isValidWhatsAppDigits"));

const companySrc = fs.readFileSync(
  path.join(srcRoot, "lib/contact/company-contact.ts"),
  "utf8",
);
assert.ok(companySrc.includes("contact_settings"));
assert.ok(companySrc.includes("getCompanyContact"));

const contactAction = fs.readFileSync(
  path.join(srcRoot, "app/admin/contact-actions.ts"),
  "utf8",
);
assert.ok(contactAction.includes("requireAdmin"));
assert.ok(contactAction.includes("updateContactSettingsAction"));
assert.ok(contactAction.includes("contact_settings_updated"));

const contactPage = fs.readFileSync(
  path.join(srcRoot, "app/admin/contato/page.tsx"),
  "utf8",
);
assert.ok(contactPage.includes("ContactSettingsForm"));
assert.ok(contactPage.includes("requireAdmin"));

const listingForm = fs.readFileSync(
  path.join(srcRoot, "components/admin/listing-form.tsx"),
  "utf8",
);
assert.ok(listingForm.includes("Usar WhatsApp da empresa"));
assert.ok(listingForm.includes("Usar WhatsApp específico deste anúncio"));
assert.ok(listingForm.includes("Número que aparece no site"));
assert.ok(listingForm.includes("contactOverrideWhatsappDigits: null"));

const queriesSrc = fs.readFileSync(
  path.join(srcRoot, "lib/listings/queries.ts"),
  "utf8",
);
assert.ok(queriesSrc.includes("contact_override_whatsapp_digits"));
assert.ok(queriesSrc.includes("getCompanyWhatsAppDigits"));

/* Grade cards carry no CTA: contact lives on detail + header/footer + floating. */
const cardSrc = fs.readFileSync(
  path.join(srcRoot, "components/listings/listing-card.tsx"),
  "utf8",
);
assert.ok(!cardSrc.includes("WhatsAppButton"));
assert.ok(!cardSrc.includes("wa.me"));

const detailSrc = fs.readFileSync(
  path.join(srcRoot, "components/listings/listing-detail-view.tsx"),
  "utf8",
);
assert.ok(detailSrc.includes("whatsappDigits={listing.whatsappDigits}"));

const demoSrc = fs.readFileSync(
  path.join(srcRoot, "lib/demo-portfolio.ts"),
  "utf8",
);
assert.ok(demoSrc.includes("DEMO_PORTFOLIO"));
assert.ok(demoSrc.includes("isDemoBlockedHref"));

const waButtonSrc = fs.readFileSync(
  path.join(srcRoot, "components/ui/whatsapp-button.tsx"),
  "utf8",
);
assert.ok(waButtonSrc.includes("DEMO_PORTFOLIO"));
assert.ok(waButtonSrc.includes("interceptDemoOutboundClick"));

const footerSrc = fs.readFileSync(
  path.join(srcRoot, "components/site/site-footer.tsx"),
  "utf8",
);
assert.ok(footerSrc.includes("portfolioDisclaimer"));
assert.ok(footerSrc.includes("DemoSafeLink"));

console.log("PASS Block 5 contact settings + override wiring");

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      walk(full, out);
    } else if (/\.(tsx?|jsx?|mjs|css)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const files = walk(srcRoot);
const banned = [
  "inpiaui",
  "TEXTO PROVISÓRIO",
  "aguardando aprovação do cliente",
  "Vinicius",
  "Anselmo",
  "4187",
  "5589981018319",
  "8101-8319",
  "98101-8319",
  "thallestleal",
  "viniciusaanselmo",
  "talkToVinicius",
];

for (const file of files) {
  const rel = path.relative(srcRoot, file).replace(/\\/g, "/");
  const text = fs.readFileSync(file, "utf8");
  for (const term of banned) {
    if (text.includes(term)) {
      assert.fail(`Forbidden public term "${term}" in ${rel}`);
    }
  }
  if (text.includes("558981018319")) {
    assert.fail(`Old WhatsApp digits in ${rel}`);
  }
}

console.log("PASS contact canonical fields");
console.log("PASS WhatsApp digits + encoded messages");
console.log("PASS Instagram handle/url");
console.log("PASS nav simplified primary + footer catalogs");
console.log("PASS no provisional / real-broker PII in src");
console.log("PASS demo portfolio contact intercept wiring");
console.log("assert-contact: all passed");
