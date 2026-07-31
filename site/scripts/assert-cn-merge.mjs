/**
 * Assert cn() / twMerge keep cross-category classes and resolve same-category conflicts.
 * Run: npm run test:cn
 */
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const { twMerge } = await import(
  pathToFileURL(path.join(root, "src/lib/tw-merge.ts")).href,
);

function cn(...inputs) {
  const flat = [];
  const walk = (v) => {
    if (!v) return;
    if (Array.isArray(v)) v.forEach(walk);
    else flat.push(v);
  };
  inputs.forEach(walk);
  return twMerge(flat.join(" "));
}

function hasAll(result, parts) {
  const set = new Set(result.split(/\s+/));
  for (const p of parts) {
    assert.ok(set.has(p), `expected "${p}" in "${result}"`);
  }
}

{
  const r = cn("bg-brand-green", "text-white");
  hasAll(r, ["bg-brand-green", "text-white"]);
  console.log("PASS preserve bg + text-color");
}

{
  const r = cn("rounded-xl", "border");
  hasAll(r, ["rounded-xl", "border"]);
  console.log("PASS preserve rounded + border");
}

{
  const r = cn("bg-danger", "text-white", "focus-visible:ring-focus");
  hasAll(r, ["bg-danger", "text-white", "focus-visible:ring-focus"]);
  console.log("PASS preserve bg + text + focus ring");
}

{
  const r = cn("bg-brand-green", "bg-danger");
  assert.equal(r, "bg-danger");
  assert.ok(!r.split(/\s+/).includes("bg-brand-green"));
  console.log("PASS last bg wins");
}

{
  const r = cn(
    "bg-brand-green text-white",
    "text-sm",
    "hover:bg-brand-green-hover",
  );
  hasAll(r, [
    "bg-brand-green",
    "text-white",
    "text-sm",
    "hover:bg-brand-green-hover",
  ]);
  console.log("PASS text-color + text-size + hover:bg coexist");
}

{
  const r = cn(
    "focus-visible:outline",
    "focus-visible:outline-2",
    "focus-visible:outline-offset-2",
    "focus-visible:outline-brand-green",
  );
  hasAll(r, [
    "focus-visible:outline",
    "focus-visible:outline-2",
    "focus-visible:outline-offset-2",
    "focus-visible:outline-brand-green",
  ]);
  console.log("PASS focus outline style/width/offset/color coexist");
}

{
  const r = cn("h-11", "min-h-11", "px-4");
  hasAll(r, ["h-11", "min-h-11", "px-4"]);
  console.log("PASS h + min-h coexist");
}

{
  const r = cn("hidden", "md:flex");
  assert.equal(r, "hidden md:flex");
  console.log("PASS hidden + md:flex keep both breakpoints");
}

{
  const r = cn("flex", "md:hidden");
  assert.equal(r, "flex md:hidden");
  console.log("PASS flex + md:hidden keep both breakpoints");
}

{
  const r = cn("hidden", "block");
  assert.equal(r, "block");
  assert.ok(!r.split(/\s+/).includes("hidden"));
  console.log("PASS same-breakpoint display: last wins (block)");
}

{
  const r = cn("md:hidden", "md:flex");
  assert.equal(r, "md:flex");
  assert.ok(!r.split(/\s+/).includes("md:hidden"));
  console.log("PASS same md: display: last wins (md:flex)");
}

{
  // Button base inline-flex must yield to hidden when toggling visibility
  const r = cn("inline-flex items-center", "hidden sm:inline-flex");
  hasAll(r, ["hidden", "sm:inline-flex", "items-center"]);
  assert.ok(!r.split(/\s+/).includes("inline-flex") || r.includes("sm:inline-flex"));
  const tokens = r.split(/\s+/);
  assert.ok(tokens.includes("hidden"));
  assert.ok(tokens.includes("sm:inline-flex"));
  assert.ok(!tokens.includes("inline-flex"));
  console.log("PASS Button-like: inline-flex loses to hidden; sm:inline-flex kept");
}

{
  const r = cn("inline-flex items-center", "sm:hidden");
  hasAll(r, ["inline-flex", "items-center", "sm:hidden"]);
  console.log("PASS Button-like mobile: inline-flex + sm:hidden");
}

console.log("assert-cn-merge: all passed");
