import { round } from "./countLengths.ts";
import type { PageElement } from "./readElements.ts";

export type ShadowLayer = {
  /** As the browser gives it: "rgba(0, 0, 0, 0.1)", "lab(0 0 0 / 0.2)". */
  color: string;
  x: number;
  y: number;
  blur: number;
  spread: number;
  inset: boolean;
};

/**
 * - drop: a shadow below the element (gives depth)
 * - inset: drawn inside the element (a hollow), with blur or offset
 * - ring: no blur and no offset, only spread, inside or outside: a border drawn with box-shadow
 */
export type ShadowKind = "drop" | "inset" | "ring";

export type ShadowCount = {
  /** The visible layers, joined: usable as a box-shadow value. */
  css: string;
  layers: ShadowLayer[];
  kind: ShadowKind;
  /** How far the shadow reaches from the element, in px: blur + offset of the largest outer layer. 0 for inset and ring. */
  depth: number;
  count: number;
  /** The site's variables that hold this value (added by tokenNames.ts), most used first. */
  names?: string[];
};

export type ShadowLevel = {
  /** 1 is the lowest. */
  level: number;
  /** Elements with any shadow of this level. */
  count: number;
  /** Most used first: the first one represents the level. */
  shadows: ShadowCount[];
};

export type ShadowReport = {
  /** Drop shadows grouped by depth, lowest first. */
  levels: ShadowLevel[];
  /** Inset and ring shadows: they do not lift the element, so they are not depth levels. */
  other: ShadowCount[];
};

/** Splits at the commas that are not inside parentheses: "rgba(0, 0, 0, .1) 0px 1px, red 0px 2px". */
function splitTopLevel(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (char === "(") depth++;
    else if (char === ")") depth--;
    else if (char === "," && depth === 0) {
      parts.push(value.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(value.slice(start));
  return parts.map((part) => part.trim()).filter((part) => part !== "");
}

/** Alpha of a computed color: 4th argument of rgba(), the part after "/" in lab() and similar. */
function alphaOf(color: string): number {
  if (color === "transparent") return 0;
  const args = color.match(/\((.*)\)/)?.[1];
  if (args === undefined) return 1;
  const slash = args.split("/");
  const raw = slash.length > 1 ? slash[1] : args.split(",")[3];
  if (raw === undefined) return 1;
  const alpha = parseFloat(raw);
  return raw.trim().endsWith("%") ? alpha / 100 : alpha;
}

/**
 * The visible layers of a computed box-shadow. Layers with a fully transparent color, or with
 * every length at 0, draw nothing: Tailwind v3 puts "rgba(0, 0, 0, 0) 0px 0px 0px 0px" on
 * every element, and they would hide the real shadows.
 */
export function parseBoxShadow(value: string): ShadowLayer[] {
  if (value === "none" || value === "") return [];
  const layers: ShadowLayer[] = [];

  for (const part of splitTopLevel(value)) {
    const tokens = part.match(/[a-z-]+\([^)]*\)|\S+/gi) ?? [];
    let color = "currentcolor";
    let inset = false;
    const lengths: number[] = [];
    for (const token of tokens) {
      if (token === "inset") inset = true;
      else if (/^-?[\d.]/.test(token)) lengths.push(parseFloat(token));
      else color = token;
    }
    const [x = 0, y = 0, blur = 0, spread = 0] = lengths.map(round);
    const layer = { color, x, y, blur, spread, inset };
    if (alphaOf(color) === 0) continue;
    if (x === 0 && y === 0 && blur === 0 && spread === 0) continue;
    layers.push(layer);
  }

  return layers;
}

export function layerCss({ color, x, y, blur, spread, inset }: ShadowLayer) {
  return `${color} ${x}px ${y}px ${blur}px ${spread}px${inset ? " inset" : ""}`;
}

function describe(layers: ShadowLayer[]): Pick<ShadowCount, "kind" | "depth"> {
  const reach = (l: ShadowLayer) => l.blur + Math.hypot(l.x, l.y);
  // Only spread, inside or outside (Tailwind's ring and inset-ring): an outline, not a shadow.
  if (layers.every((l) => reach(l) === 0)) return { kind: "ring", depth: 0 };
  const outer = layers.filter((l) => !l.inset);
  if (outer.length === 0) return { kind: "inset", depth: 0 };
  const depth = Math.max(...outer.map(reach));
  // Outer layers that only spread, next to inner shadows: the element still does not lift.
  if (depth === 0) return { kind: "inset", depth: 0 };
  return { kind: "drop", depth: round(depth) };
}

// Rule: an element counts once with its whole shadow (all visible layers together): a design
// system's "shadow-md" is often two layers, and they make one elevation.
export function shadowsOf(elements: PageElement[]): ShadowReport {
  const counts = new Map<string, ShadowCount>();

  for (const el of elements) {
    const layers = parseBoxShadow(el.boxShadow);
    if (layers.length === 0) continue;
    const css = layers.map(layerCss).join(", ");
    const entry = counts.get(css);
    if (entry) entry.count++;
    else counts.set(css, { css, layers, ...describe(layers), count: 1 });
  }

  const byUse = (a: ShadowCount, b: ShadowCount) =>
    b.count - a.count || a.depth - b.depth || compareText(a.css, b.css);
  const all = [...counts.values()];

  return {
    levels: groupByDepth(all.filter((s) => s.kind === "drop")).map((shadows, i) => ({
      level: i + 1,
      count: shadows.reduce((sum, s) => sum + s.count, 0),
      shadows: shadows.sort(byUse),
    })),
    other: all.filter((s) => s.kind !== "drop").sort(byUse),
  };
}

/**
 * Similar depths form one level. Going up from the lowest, a shadow starts a new level when its
 * depth is more than 1.5 times the depth that started the current level (and at least 2px more:
 * 1px and 2px blur look the same).
 */
export function groupByDepth(shadows: ShadowCount[]): ShadowCount[][] {
  const sorted = [...shadows].sort((a, b) => a.depth - b.depth || compareText(a.css, b.css));
  const levels: { start: number; shadows: ShadowCount[] }[] = [];

  for (const shadow of sorted) {
    const current = levels.at(-1);
    if (current && shadow.depth <= Math.max(current.start * 1.5, current.start + 2)) {
      current.shadows.push(shadow);
    } else {
      levels.push({ start: shadow.depth, shadows: [shadow] });
    }
  }

  return levels.map((level) => level.shadows);
}

/** By code point: unlike localeCompare, the order does not depend on the machine's language. */
function compareText(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}
