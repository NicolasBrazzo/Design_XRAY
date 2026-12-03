import { round } from "./countLengths.ts";
import type { PageElement } from "./readElements.ts";

export type RadiusLevel = "sm" | "md" | "lg" | "full";

export type RadiusCount = {
  /** Radius in px, or "full" for circles and pills, whatever value made them round. */
  value: number | "full";
  count: number;
  /** sm, md, lg: the three most used values, by size. null: used, but not one of them. */
  level: RadiusLevel | null;
  /** The site's variables that hold this value (added by tokenNames.ts), most used first. */
  names?: string[];
};

const LEVEL_NAMES = ["sm", "md", "lg"] as const;

/**
 * Radius of one corner in px, as drawn: "8px" → 8, "50%" → half the width, "10px 20px"
 * (elliptical) → 10. "full" when the corner is at least half the shorter side: the browser
 * draws a full round end, and 9999px, 50% and 20px on a 40px pill all look the same.
 */
export function cornerRadius(value: string, width: number, height: number): number | "full" | null {
  const first = value.trim().split(/\s+/)[0] ?? "";
  let px: number;
  if (first.endsWith("%")) px = (parseFloat(first) / 100) * width;
  else if (first.endsWith("px")) px = parseFloat(first);
  else return null;

  if (!Number.isFinite(px) || px <= 0) return null;
  if (px >= Math.min(width, height) / 2) return "full";
  return round(px);
}

// Rule: a corner counts if its radius is > 0; an element counts once per distinct radius
// (a uniformly rounded card is one 8px, not four).
export function radiiOf(elements: PageElement[]): RadiusCount[] {
  const counts = new Map<number | "full", number>();

  for (const el of elements) {
    const distinct = new Set<number | "full">();
    for (const corner of el.radii) {
      const radius = cornerRadius(corner, el.width, el.height);
      if (radius !== null) distinct.add(radius);
    }
    for (const radius of distinct) counts.set(radius, (counts.get(radius) ?? 0) + 1);
  }

  // Most used first; on equal counts, smallest first, "full" last.
  const entries = [...counts]
    .map(([value, count]) => ({ value, count, level: null as RadiusLevel | null }))
    .sort((a, b) => b.count - a.count || sizeOf(a.value) - sizeOf(b.value));

  // Levels: the three most used px values, renamed by size (smallest is sm).
  entries
    .filter((entry) => entry.value !== "full")
    .slice(0, LEVEL_NAMES.length)
    .sort((a, b) => sizeOf(a.value) - sizeOf(b.value))
    .forEach((entry, i) => (entry.level = LEVEL_NAMES[i]));

  for (const entry of entries) if (entry.value === "full") entry.level = "full";

  return entries;
}

function sizeOf(value: number | "full") {
  return value === "full" ? Infinity : value;
}
