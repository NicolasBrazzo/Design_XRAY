import { colorToHex } from "./color.ts";

/** names: the site's variables that hold this value (added by tokenNames.ts), most used first. */
export type ColorCount = { color: string; hex: string; count: number; names?: string[] };

// Shared by backgrounds, text colors and border colors.
//
// Input: one list of colors per element, already filtered by the rules of each
// property (visible, has text, side drawn...). Pure function: no browser.
//
// - Colors are normalized to hex, so "rgb(...)", "rgba(..., 1)" and "oklch(...)" share a key.
// - Semi-transparent colors (alpha < 1) and values that are not colors are skipped.
// - An element counts once per distinct color (a uniform border is not 4 colors).
export function countColors(colorsPerElement: string[][]): ColorCount[] {
  const counts = new Map<string, ColorCount>();

  for (const colors of colorsPerElement) {
    const distinct = new Map<string, string>(); // hex -> original color

    for (const color of colors) {
      const hex = colorToHex(color);
      if (hex === null) continue;
      if (!distinct.has(hex)) distinct.set(hex, color);
    }

    for (const [hex, color] of distinct) {
      const entry = counts.get(hex);
      if (entry) {
        entry.count++;
      } else {
        counts.set(hex, { color, hex, count: 1 });
      }
    }
  }

  // Most used first; on equal counts, by hex, so the order is always the same.
  return [...counts.values()].sort(
    (a, b) => b.count - a.count || a.hex.localeCompare(b.hex),
  );
}
