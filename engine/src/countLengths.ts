/** names: the site's variables that hold this value (added by tokenNames.ts), most used first. */
export type LengthCount = { px: number; count: number; names?: string[] };

/** "16px" → 16, rounded to 2 decimals. null for anything that is not a length in px ("normal", "auto", "50%"). */
export function parsePx(value: string): number | null {
  if (!value.endsWith("px")) return null;
  const px = Number(value.slice(0, -2));
  return Number.isFinite(px) ? round(px) : null;
}

export function round(value: number) {
  return Math.round(value * 100) / 100;
}

// The lengths counterpart of countColors, shared by border widths and spacing.
//
// Input: one list of lengths (px) per element, already filtered by the rules of each property.
// An element counts once per distinct value (padding: 16px on four sides is one 16px).
// Most used first; on equal counts, smallest first, so the order is always the same.
export function countLengths(lengthsPerElement: number[][]): LengthCount[] {
  const counts = new Map<number, number>();

  for (const lengths of lengthsPerElement) {
    for (const px of new Set(lengths.map(round))) {
      counts.set(px, (counts.get(px) ?? 0) + 1);
    }
  }

  return [...counts]
    .map(([px, count]) => ({ px, count }))
    .sort((a, b) => b.count - a.count || a.px - b.px);
}
