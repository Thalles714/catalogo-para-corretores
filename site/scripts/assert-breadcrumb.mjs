/**
 * Assert CatalogBreadcrumb stays a pure server component with stable props.
 * Run: npm run test:breadcrumb
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(
  path.join(root, "src/components/listings/catalog-breadcrumb.tsx"),
  "utf8",
);

assert.ok(!/"use client"/.test(src), "breadcrumb must remain a Server Component");
assert.ok(!/\bwindow\b/.test(src), "no window");
assert.ok(!/\bdocument\b/.test(src), "no document");
assert.ok(!/\blocation\b/.test(src), "no location");
assert.ok(!/\bDate\b/.test(src), "no Date");
assert.ok(!/\bMath\.random\b/.test(src), "no Math.random");
assert.ok(!/\busePathname\b/.test(src), "no usePathname");
assert.ok(!/\buseEffect\b/.test(src), "no useEffect");
assert.ok(!/\bsuppressHydrationWarning\b/.test(src), "no suppressHydrationWarning");
assert.ok(/aria-label="Breadcrumb"/.test(src), "nav Breadcrumb label");
assert.ok(/aria-current=\{isCurrent \? "page" : undefined\}/.test(src), "aria-current on current");
assert.ok(/aria-hidden="true"/.test(src), "separators aria-hidden");
assert.ok(/current\?:/.test(src), "explicit current prop on items");

console.log("PASS CatalogBreadcrumb is server-stable (no browser APIs)");
console.log("PASS a11y markers present (Breadcrumb, aria-current, aria-hidden)");
console.log("assert-breadcrumb: all passed");
