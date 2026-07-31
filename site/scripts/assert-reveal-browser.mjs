/**
 * Part 2.3C — browser smoke: Home Reveal sections become visible on scroll.
 * Requires BASE_URL (default http://localhost:3000) + playwright.
 * Run: node scripts/assert-reveal-browser.mjs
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
    path.join(root, "..", "docs", "part-2-3-review-evidence", "node_modules", "playwright"),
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

const VIEWPORTS = [
  { name: "375", width: 375, height: 812 },
  { name: "768", width: 768, height: 1024 },
  { name: "1024", width: 1024, height: 768 },
  { name: "1440", width: 1440, height: 900 },
];

async function auditReveals(page) {
  return page.evaluate(() => {
    const motionReady = document.documentElement.classList.contains("motion-ready");
    const nodes = [...document.querySelectorAll(".reveal[data-reveal]")];
    return {
      motionReady,
      count: nodes.length,
      items: nodes.map((el) => {
        const cs = getComputedStyle(el);
        const id =
          el.id ||
          el.getAttribute("aria-labelledby") ||
          el.querySelector("h2")?.textContent?.trim()?.slice(0, 40) ||
          el.className;
        return {
          id,
          state: el.dataset.state || "",
          opacity: cs.opacity,
          transform: cs.transform,
          height: Math.round(el.getBoundingClientRect().height),
          top: Math.round(el.getBoundingClientRect().top),
        };
      }),
    };
  });
}

async function scrollAllRevealsIntoView(page) {
  await page.evaluate(async () => {
    const nodes = [...document.querySelectorAll(".reveal[data-reveal]")];
    for (const el of nodes) {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      await new Promise((r) => requestAnimationFrame(r));
      await new Promise((r) => setTimeout(r, 80));
    }
    window.scrollTo(0, document.body.scrollHeight);
    await new Promise((r) => setTimeout(r, 120));
  });
}

async function main() {
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch({ headless: true });

  try {
    for (const vp of VIEWPORTS) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      await page.goto(BASE, { waitUntil: "networkidle", timeout: 60000 });
      await page.waitForTimeout(400);

      const before = await auditReveals(page);
      assert.ok(before.motionReady, `${vp.name}: html.motion-ready missing`);
      assert.ok(before.count >= 4, `${vp.name}: expected multiple Reveal sections, got ${before.count}`);

      // Important below-fold sections must exist with real height (not omitted)
      const withHeight = before.items.filter((i) => i.height > 40);
      assert.ok(withHeight.length >= 4, `${vp.name}: reveals lack height`);

      await scrollAllRevealsIntoView(page);
      await page.waitForTimeout(300);

      const after = await auditReveals(page);
      const invisible = after.items.filter(
        (i) => i.state === "hidden" || Number.parseFloat(i.opacity) < 0.5,
      );
      assert.equal(
        invisible.length,
        0,
        `${vp.name}: still invisible after scroll: ${JSON.stringify(invisible, null, 2)}`,
      );

      // Spot-check expected narrative headings appear in page text
      const body = await page.locator("body").innerText();
      for (const needle of ["Máquinas", "Sobre"]) {
        assert.ok(body.includes(needle), `${vp.name}: missing text "${needle}"`);
      }

      console.log(`PASS ${vp.name}: ${after.count} reveals visible after scroll`);
      await page.close();
    }

    // No-JS / CSS default: without motion-ready, opacity must be 1 even if data-state=hidden
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(BASE, { waitUntil: "domcontentloaded" });
    const cssDefault = await page.evaluate(() => {
      document.documentElement.classList.remove("motion-ready");
      const el = document.createElement("div");
      el.className = "reveal";
      el.setAttribute("data-reveal", "");
      el.dataset.state = "hidden";
      el.textContent = "probe";
      document.body.appendChild(el);
      const opacity = getComputedStyle(el).opacity;
      el.remove();
      return opacity;
    });
    assert.equal(cssDefault, "1", `without motion-ready, hidden state must still be visible, got ${cssDefault}`);
    console.log("PASS CSS: visible by default without motion-ready");
    await page.close();

    console.log("assert-reveal-browser: all passed");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
