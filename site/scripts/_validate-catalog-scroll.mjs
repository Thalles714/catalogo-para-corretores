/**
 * Validate #catalogo scroll-margin vs sticky header.
 * Run: node scripts/_validate-catalog-scroll.mjs
 */
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.BASE_URL || "http://localhost:3000";

async function loadPlaywright() {
  const require = createRequire(import.meta.url);
  for (const c of [
    process.env.PLAYWRIGHT_MODULE,
    path.join(root, "node_modules", "playwright"),
    path.join(root, "..", "docs", "part-2-3-review-evidence", "node_modules", "playwright"),
  ].filter(Boolean)) {
    try {
      const mod = require(c);
      if (mod?.chromium) return mod;
    } catch {
      /* next */
    }
  }
  const mod = await import("playwright");
  return mod.chromium ? mod : mod.default;
}

function audit(label, data) {
  const ok =
    data.titleVisible &&
    data.gap !== null &&
    data.gap >= 12 &&
    data.gap <= 48 &&
    !data.overflowX;
  console.log(
    `${ok ? "PASS" : "FAIL"} ${label}: titleTop=${data.titleTop} gap=${data.gap} headerBottom=${data.headerBottom} overflowX=${data.overflowX}`,
  );
  return ok;
}

async function measureAfterHash(page) {
  return page.evaluate(() => {
    const title = document.querySelector("#catalog-index-title");
    const catalog = document.querySelector("#catalogo");
    const header = document.querySelector("header");
    const tr = title?.getBoundingClientRect();
    const cr = catalog?.getBoundingClientRect();
    const hr = header?.getBoundingClientRect();
    const headerBottom = hr?.bottom ?? 0;
    return {
      titleTop: tr ? Math.round(tr.top) : null,
      titleVisible: tr ? tr.top >= headerBottom - 1 : false,
      catalogTop: cr ? Math.round(cr.top) : null,
      headerBottom: Math.round(headerBottom),
      gap: cr ? Math.round(cr.top - headerBottom) : null,
      overflowX:
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
      scrollMargin: catalog ? getComputedStyle(catalog).scrollMarginTop : null,
      headerMax: getComputedStyle(document.documentElement)
        .getPropertyValue("--header-height-max")
        .trim(),
    };
  });
}

async function main() {
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch({ headless: true });
  let failed = 0;

  for (const vp of [
    { w: 375, h: 812, name: "375" },
    { w: 768, h: 1024, name: "768" },
    { w: 1440, h: 900, name: "1440" },
  ]) {
    const page = await browser.newPage({
      viewport: { width: vp.w, height: vp.h },
    });
    await page.goto(BASE, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(500);

    // Initial header (top of page)
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
    await page.locator('a[href="#catalogo"]').first().click();
    await page.waitForTimeout(550);
    const initial = await measureAfterHash(page);
    if (!audit(`${vp.name} initial-header`, initial)) failed += 1;

    // Compact header then re-trigger hash
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForTimeout(350);
    await page.evaluate(() => {
      history.replaceState(null, "", window.location.pathname);
    });
    await page.waitForTimeout(100);
    await page.evaluate(() => {
      location.hash = "catalogo";
    });
    await page.waitForTimeout(550);
    const compact = await measureAfterHash(page);
    if (!audit(`${vp.name} compact-header`, compact)) failed += 1;

    await page.close();
  }

  await browser.close();
  if (failed) {
    console.error(`FAILED=${failed}`);
    process.exit(1);
  }
  console.log("catalog-scroll validation: all passed");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
