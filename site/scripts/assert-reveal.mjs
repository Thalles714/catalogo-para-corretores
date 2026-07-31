/**
 * Part 2.3C — Reveal visibility contract (no browser required).
 * Run: node scripts/assert-reveal.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");

function read(...parts) {
  return fs.readFileSync(path.join(src, ...parts), "utf8");
}

const reveal = read("components/motion/reveal.tsx");
assert.ok(reveal.includes("motion-ready"));
assert.ok(reveal.includes('dataset.state = "hidden"'));
assert.ok(reveal.includes('dataset.state = "visible"'));
assert.ok(reveal.includes("prefers-reduced-motion"));
assert.ok(reveal.includes("IntersectionObserver"));
assert.ok(reveal.includes('addEventListener("scroll"'));
assert.ok(reveal.includes("shouldReveal"));
assert.ok(!reveal.includes(":not(.is-visible)"));
console.log("PASS Reveal uses motion-ready + data-state + scroll fallback");

const css = read("app/globals.css");
assert.ok(css.includes("html.motion-ready"));
assert.ok(css.includes('[data-state="hidden"]'));
assert.ok(css.includes('[data-state="visible"]'));
assert.ok(!css.includes(".reveal[data-reveal]:not(.is-visible)"));
// Default visible before motion-ready
const revealBlock = css.slice(css.indexOf("/* Scroll reveal"), css.indexOf("/* Graphic compositions"));
assert.ok(revealBlock.includes("opacity: 1"));
console.log("PASS reveal CSS gated by motion-ready");

console.log("assert-reveal: all passed");
