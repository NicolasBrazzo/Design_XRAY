import { countLengths, parsePx, round, type LengthCount } from "./countLengths.ts";
import type { PageElement } from "./readElements.ts";

export type SpacingReport = {
  /** The largest unit that explains at least 80% of the values; null if none does. */
  base: number | null;
  /** Share of the values (0-1) that are multiples of the base; 0 without a base. */
  baseShare: number;
  /** Multiples of the base, smallest first. Without a base: every value. */
  scale: LengthCount[];
  /** Values that are not multiples of the base, most used first. */
  offScale: LengthCount[];
};

/** Largest first: the smallest units always explain everything, so on their own they say nothing. */
const BASE_CANDIDATES = [8, 6, 5, 4, 2];
const MIN_SHARE = 0.8;
/** Values come rounded to 2 decimals: 0.1px absorbs rem and em values that are not whole. */
const TOLERANCE = 0.1;

export function isMultiple(px: number, base: number) {
  return Math.abs(px - Math.round(px / base) * base) <= TOLERANCE;
}

/** Shares are weighted by count: a value used 40 times weighs more than one used once. */
export function findBaseUnit(values: LengthCount[]): { base: number | null; share: number } {
  const total = values.reduce((sum, v) => sum + v.count, 0);
  if (total === 0) return { base: null, share: 0 };

  for (const base of BASE_CANDIDATES) {
    const explained = values
      .filter((v) => isMultiple(v.px, base))
      .reduce((sum, v) => sum + v.count, 0);
    const share = explained / total;
    if (share >= MIN_SHARE) return { base, share: round(share * 100) / 100 };
  }
  return { base: null, share: 0 };
}

// Rules: padding and margin of every side, gap only where it works (flex and grid); only values
// > 0 (negative margins pull elements, they are not space). An element counts once per value.
export function spacingOf(elements: PageElement[]): SpacingReport {
  const values = countLengths(
    elements.map((el) => {
      const lengths = [...el.paddings, ...el.margins];
      if (/flex|grid/.test(el.display)) lengths.push(el.rowGap, el.columnGap);
      return lengths
        .map(parsePx)
        .filter((px): px is number => px !== null && px > 0);
    }),
  );

  const { base, share } = findBaseUnit(values);
  const bySize = (a: LengthCount, b: LengthCount) => a.px - b.px;

  if (base === null) {
    return { base, baseShare: 0, scale: [...values].sort(bySize), offScale: [] };
  }
  return {
    base,
    baseShare: share,
    scale: values.filter((v) => isMultiple(v.px, base)).sort(bySize),
    offScale: values.filter((v) => !isMultiple(v.px, base)),
  };
}
