/**
 * Part 2.3D — public Home must not load interactive hero media;
 * Design System may still demo the stage.
 * Requires BASE_URL + playwright.
 * Run: npm run test:hero-media
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.BASE_URL || "http://localhost:3000";

async function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const candidates = [
    process.env.PLAYWRIGHT_MODULE,
    path.join(root, "node_modules", "playwright"),
    path.join(
      root,
      "..",
      "docs",
      "part-2-3-review-evidence",
      "node_modules",
      "playwright",
    ),
  ].filter(Boolean);

  let lastErr;
  for (const candidate of candidates) {
    try {
      const mod = require(candidate);
      if (mod?.chromium) return mod;
    } catch (err) {
      lastErr = err;
    }
  }
  try {
    const mod = await import("playwright");
    if (mod?.chromium) return mod;
    if (mod?.default?.chromium) return mod.default;
  } catch (err) {
    lastErr = err;
  }
  throw new Error(`playwright not found. ${lastErr}`);
}

async function main() {
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(BASE, { waitUntil: "networkidle", timeout: 60000 });

    const homeAudit = await page.evaluate(() => {
      const hero = document.querySelector("[data-hero-theme], .hero-editorial");
      const stage = document.querySelector('[data-testid="hero-media-stage"]');
      const h1 = document.querySelector("#home-hero-title");
      const cs = hero ? getComputedStyle(hero) : null;
      return {
        hasStage: !!stage,
        h1Text: h1?.textContent?.replace(/\s+/g, " ").trim() ?? "",
        bg: cs?.backgroundColor ?? "",
        theme: hero?.getAttribute("data-hero-theme") ?? "",
      };
    });

    assert.equal(homeAudit.hasStage, false, "Home must not mount hero-media-stage");
    assert.ok(homeAudit.h1Text.includes("Imóveis rurais"));
    assert.ok(homeAudit.h1Text.includes("oportunidades"));
    assert.ok(
      homeAudit.theme === "light" || homeAudit.bg.includes("245") || homeAudit.bg.includes("255"),
      `expected light hero bg, got ${homeAudit.bg}`,
    );
    console.log("PASS Home: no media stage; light typographic hero");

    await page.goto(`${BASE}/design-system`, { waitUntil: "networkidle", timeout: 60000 });
    const dsStage = await page.locator('[data-testid="hero-media-stage"]').count();
    assert.ok(dsStage >= 1, "Design System should still demo the media stage");
    console.log("PASS Design System retains isolated media demo");

    console.log("assert-hero-media: all passed");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
