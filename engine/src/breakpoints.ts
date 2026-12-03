import { round } from "./countLengths.ts";

export type Breakpoint = {
  /** Viewport width in px. */
  px: number;
  /** min: from this width up; max: up to this width. Both when the site uses it both ways. */
  queries: ("min" | "max")[];
  /** How many @media rules use it. */
  count: number;
};

// em and rem inside a media query are not relative to the root font-size of the site: the
// spec says they use the initial value, which is 16px in every browser.
const MEDIA_EM = 16;

const LENGTH = String.raw`(-?\d*\.?\d+)(px|r?em)`;
// (min-width: 768px)
const MIN_MAX = new RegExp(String.raw`(min|max)-width\s*:\s*${LENGTH}`, "gi");
// Range syntax: (width >= 768px), (width < 1024px). Not device-width.
const WIDTH_FIRST = new RegExp(String.raw`(?<![\w-])width\s*(>=|<=|>|<)\s*${LENGTH}`, "gi");
// Range syntax the other way round: (768px <= width).
const VALUE_FIRST = new RegExp(String.raw`${LENGTH}\s*(>=|<=|>|<)\s*width(?![\w-])`, "gi");

function toPx(value: string, unit: string) {
  const n = Number(value);
  return round(unit.toLowerCase() === "px" ? n : n * MEDIA_EM);
}

/** The width conditions of one media query. */
export function widthsOf(query: string): { px: number; kind: "min" | "max" }[] {
  const found: { px: number; kind: "min" | "max" }[] = [];
  for (const [, kind, value, unit] of query.matchAll(MIN_MAX)) {
    found.push({ px: toPx(value, unit), kind: kind.toLowerCase() as "min" | "max" });
  }
  for (const [, op, value, unit] of query.matchAll(WIDTH_FIRST)) {
    found.push({ px: toPx(value, unit), kind: op.startsWith(">") ? "min" : "max" });
  }
  for (const [, value, unit, op] of query.matchAll(VALUE_FIRST)) {
    found.push({ px: toPx(value, unit), kind: op.startsWith("<") ? "min" : "max" });
  }
  return found.filter((w) => w.px > 0);
}

/**
 * The breakpoints of the site, without duplicates, smallest first. A max-width at most 1px below
 * a min-width is the same breakpoint seen from the other side: Bootstrap writes
 * (max-width: 767.98px) next to (min-width: 768px).
 */
export function breakpointsOf(mediaQueries: string[]): Breakpoint[] {
  const byPx = new Map<number, { kinds: Set<"min" | "max">; count: number }>();

  for (const query of mediaQueries) {
    const widths = widthsOf(query);
    for (const px of new Set(widths.map((w) => w.px))) {
      const entry = byPx.get(px) ?? { kinds: new Set(), count: 0 };
      entry.count++;
      for (const w of widths) if (w.px === px) entry.kinds.add(w.kind);
      byPx.set(px, entry);
    }
  }

  const sorted = [...byPx].sort(([a], [b]) => a - b);
  const result: Breakpoint[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const [px, { kinds, count }] = sorted[i];
    const next = sorted[i + 1];
    if (next && kinds.has("max") && next[1].kinds.has("min") && next[0] - px <= 1) {
      for (const kind of kinds) next[1].kinds.add(kind);
      next[1].count += count;
      continue;
    }
    result.push({ px, queries: (["min", "max"] as const).filter((k) => kinds.has(k)), count });
  }
  return result;
}
