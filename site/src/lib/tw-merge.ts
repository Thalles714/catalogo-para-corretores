/**
 * Minimal class merger: conflict only within the same category + variant.
 * Categories (bg, text-color, text-size, border-*, rounded, shadow, ring, …)
 * must NEVER share a single conflict key.
 */

function splitToken(token: string): { variants: string; util: string } {
  const parts = token.split(":");
  const util = parts.pop() ?? token;
  return { variants: parts.join(":"), util };
}

const TEXT_SIZE =
  /^(text)-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl)$|^text-\[/;

/** Tailwind display utilities — conflict only within the same variant prefix. */
const DISPLAY = new Set([
  "hidden",
  "block",
  "inline-block",
  "inline",
  "flex",
  "inline-flex",
  "table",
  "inline-table",
  "table-caption",
  "table-cell",
  "table-column",
  "table-column-group",
  "table-footer-group",
  "table-header-group",
  "table-row-group",
  "table-row",
  "flow-root",
  "grid",
  "inline-grid",
  "contents",
  "list-item",
]);

function conflictKey(token: string): string {
  const { variants, util } = splitToken(token);
  const v = variants ? `${variants}|` : "";

  // `hidden` vs `flex` / `inline-flex` / `md:flex` must resolve per-breakpoint.
  // Do NOT collide `hidden` with `md:flex` — different variant keys.
  if (DISPLAY.has(util)) return `${v}display`;

  if (/^bg-/.test(util)) return `${v}bg`;

  if (TEXT_SIZE.test(util)) return `${v}text-size`;
  if (/^text-/.test(util)) return `${v}text-color`;

  if (util === "border" || util === "border-x" || util === "border-y") {
    return `${v}border-presence`;
  }
  if (/^border-(t|r|b|l|s|e)$/.test(util)) return `${v}border-side-${util}`;
  if (/^border-(solid|dashed|dotted|double|none|hidden)$/.test(util)) {
    return `${v}border-style`;
  }
  if (/^border-(0|2|4|8)$/.test(util) || /^border-\[/.test(util)) {
    return `${v}border-width`;
  }
  if (/^border-/.test(util)) return `${v}border-color`;

  if (/^rounded/.test(util)) return `${v}rounded`;
  if (/^shadow/.test(util)) return `${v}shadow`;

  // ring: width / inset / offset / color must stay independent
  if (util === "ring" || /^ring-(0|1|2|4|8)$/.test(util) || /^ring-\[/.test(util)) {
    return `${v}ring-width`;
  }
  if (util === "ring-inset") return `${v}ring-inset`;
  if (/^ring-offset-(0|1|2|4|8)$/.test(util) || /^ring-offset-\[/.test(util)) {
    return `${v}ring-offset-width`;
  }
  if (/^ring-offset-/.test(util)) return `${v}ring-offset-color`;
  if (/^ring-/.test(util)) return `${v}ring-color`;

  // outline: style / width / offset / color must stay independent
  if (
    util === "outline" ||
    util === "outline-none" ||
    util === "outline-hidden" ||
    /^outline-(solid|dashed|dotted|double)$/.test(util)
  ) {
    return `${v}outline-style`;
  }
  if (/^outline-(0|1|2|4|8)$/.test(util) || /^outline-\[/.test(util)) {
    return `${v}outline-width`;
  }
  if (/^outline-offset-/.test(util)) return `${v}outline-offset`;
  if (/^outline-/.test(util)) return `${v}outline-color`;

  if (/^font-/.test(util)) return `${v}font`;
  if (/^leading-/.test(util)) return `${v}leading`;
  if (/^tracking-/.test(util)) return `${v}tracking`;

  if (/^(p|px|py|pt|pr|pb|pl)-/.test(util)) {
    return `${v}pad-${util.match(/^(p|px|py|pt|pr|pb|pl)/)?.[1]}`;
  }
  if (/^(m|mx|my|mt|mr|mb|ml)-/.test(util)) {
    return `${v}mar-${util.match(/^(m|mx|my|mt|mr|mb|ml)/)?.[1]}`;
  }
  if (/^gap-/.test(util)) return `${v}gap`;

  // w / min-w / max-w and h / min-h / max-h are different utilities
  if (/^min-w-/.test(util)) return `${v}min-width`;
  if (/^max-w-/.test(util)) return `${v}max-width`;
  if (/^w-/.test(util) || util === "w-full") return `${v}width`;
  if (/^min-h-/.test(util)) return `${v}min-height`;
  if (/^max-h-/.test(util)) return `${v}max-height`;
  if (/^h-/.test(util) || util === "h-full") return `${v}height`;

  if (/^opacity-/.test(util)) return `${v}opacity`;

  return `unique:${token}`;
}

export function twMerge(classNames: string): string {
  const tokens = classNames.split(/\s+/).filter(Boolean);
  const map = new Map<string, string>();
  const order: string[] = [];

  for (const token of tokens) {
    const key = conflictKey(token);
    if (!map.has(key)) order.push(key);
    map.set(key, token);
  }

  return order.map((k) => map.get(k)!).join(" ");
}
