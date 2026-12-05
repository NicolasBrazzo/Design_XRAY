import { countLengths, parsePx, round, type LengthCount } from "./countLengths.ts";
import { fontsOf, type FontUsage } from "./fonts.ts";
import type { RawDocument } from "./types/raw.ts";

export type SizeCount = LengthCount & {
  /** The same size in rem, relative to the site's root font size. */
  rem: number;
  /** Exponent on the scale (size = base × ratioⁿ); null without a ratio or off the scale. */
  step: number | null;
};

export type TypeScale = {
  /** The body size: the scale starts from it. null without text. */
  base: number | null;
  /** The largest classic ratio that explains at least 80% of the sizes; null if none does. */
  ratio: number | null;
  /** Share of the distinct sizes (0-1) on the scale; 0 without a ratio. */
  share: number;
};

export type TextRole = "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "body" | "caption";

export type TextStyle = {
  /** What the style is used for. Empty for the other styles. One style can be h3 and h4 at once. */
  roles: TextRole[];
  /** The family of the font, as in FontUsage. */
  family: string;
  size: number;
  weight: number;
  /** px; null for "normal". */
  lineHeight: number | null;
  /** px; "normal" is 0. */
  letterSpacing: number;
  /** Elements with text of their own. */
  count: number;
  characters: number;
};

export type TypographyReport = {
  /** px of the root font size: 1rem. */
  rootFontSize: number;
  fonts: FontUsage[];
  /** Family of the headings, of the body text and of the code (the same name when one font does more). */
  headings: string | null;
  body: string | null;
  code: string | null;
  /** Every font size of the text, smallest first. */
  sizes: SizeCount[];
  scale: TypeScale;
  /** Styles with a role first (h1…h6, body, caption), then the others, most used first. */
  styles: TextStyle[];
};

/** Classic ratios, largest first: small ratios fit almost any size, so on their own they say nothing. */
const RATIOS = [1.618, 1.5, 1.414, 1.333, 1.25, 1.2, 1.125];
/** Off by at most 2% from base × ratioⁿ: absorbs rem values rounded in the CSS (1.563rem). */
const TOLERANCE = 0.02;
const MIN_SHARE = 0.8;
/** A ratio needs at least three sizes on different steps to be a scale. */
const MIN_STEPS = 3;

export function stepOf(px: number, base: number, ratio: number): number | null {
  const n = Math.round(Math.log(px / base) / Math.log(ratio));
  const expected = base * ratio ** n;
  return Math.abs(px / expected - 1) <= TOLERANCE ? n : null;
}

/**
 * Distinct sizes count once each: a scale is the set of sizes, and weighting by elements would
 * let the body size (the most used, always step 0) explain everything alone.
 */
export function findRatio(sizes: number[], base: number | null): TypeScale {
  if (base === null || sizes.length === 0) return { base, ratio: null, share: 0 };
  for (const ratio of RATIOS) {
    const steps = sizes.map((px) => stepOf(px, base, ratio)).filter((n) => n !== null);
    const share = steps.length / sizes.length;
    if (share >= MIN_SHARE && new Set(steps).size >= MIN_STEPS) {
      return { base, ratio, share: round(share) };
    }
  }
  return { base, ratio: null, share: 0 };
}

const ROLE_ORDER: TextRole[] = ["h1", "h2", "h3", "h4", "h5", "h6", "body", "caption"];

type StyleEntry = TextStyle & { key: string; headings: number[]; bodyCount: number; bodyCharacters: number };

// Rule: only elements with text of their own, as for text colors and fonts.
export function typographyOf(raw: RawDocument): TypographyReport {
  const text = raw.elements.filter((el) => el.hasOwnText);
  const { fonts, headings, body, code, resolved } = fontsOf(raw.elements, raw.renderedFonts, raw.fontFaces, raw.meta.finalUrl);
  const rootFontSize = parsePx(raw.rootFontSize) ?? 16;

  // Styles: one per combination of font, size, weight, line height and letter spacing.
  const styles = new Map<string, StyleEntry>();
  for (const el of text) {
    const size = parsePx(el.fontSize);
    if (size === null) continue;
    const style = {
      family: resolved.get(el.fontFamily)!.family,
      size,
      weight: Number(el.fontWeight) || 400,
      lineHeight: parsePx(el.lineHeight),
      letterSpacing: parsePx(el.letterSpacing) ?? 0,
    };
    const key = `${style.family}|${style.size}|${style.weight}|${style.lineHeight}|${style.letterSpacing}`;
    let entry = styles.get(key);
    if (!entry) {
      entry = { ...style, roles: [], count: 0, characters: 0, key, headings: [0, 0, 0, 0, 0, 0], bodyCount: 0, bodyCharacters: 0 };
      styles.set(key, entry);
    }
    entry.count++;
    entry.characters += el.textLength;
    if (el.heading !== null) entry.headings[el.heading - 1]++;
    // Code is not prose: it takes no part in body and caption.
    else if (!el.code) {
      entry.bodyCount++;
      entry.bodyCharacters += el.textLength;
    }
  }

  const all = [...styles.values()];
  const best = (list: StyleEntry[], score: (s: StyleEntry) => number) =>
    list
      .filter((s) => score(s) > 0)
      .sort((a, b) => score(b) - score(a) || b.size - a.size || compareText(a.key, b.key))[0];

  // h1-h6: the style most used inside headings of that level.
  for (let level = 1; level <= 6; level++) {
    best(all, (s) => s.headings[level - 1])?.roles.push(`h${level}` as TextRole);
  }
  // body: the most characters outside headings and code. caption: the most used smaller than the body.
  const bodyStyle = best(all, (s) => s.bodyCharacters);
  if (bodyStyle) {
    bodyStyle.roles.push("body");
    // Not in the code font: monospaced labels outside <code> are code-like, not captions.
    const captions = all.filter((s) => s.size < bodyStyle.size && (s.family !== code || code === body));
    best(captions, (s) => s.bodyCount)?.roles.push("caption");
  }

  // Sizes and their scale, from the body size.
  const sizes = countLengths(text.map((el) => [parsePx(el.fontSize)].filter((px) => px !== null)));
  const base = bodyStyle?.size ?? sizes[0]?.px ?? null;
  const scale = findRatio(sizes.map((s) => s.px), base);

  const firstRole = (s: TextStyle) => (s.roles.length === 0 ? ROLE_ORDER.length : ROLE_ORDER.indexOf(s.roles[0]));

  return {
    rootFontSize,
    fonts,
    headings,
    body,
    code,
    sizes: sizes
      .map((s) => ({
        ...s,
        rem: round(s.px / rootFontSize),
        step: scale.ratio === null || scale.base === null ? null : stepOf(s.px, scale.base, scale.ratio),
      }))
      .sort((a, b) => a.px - b.px),
    scale,
    styles: all
      .sort(
        (a, b) =>
          firstRole(a) - firstRole(b) ||
          b.count - a.count ||
          b.characters - a.characters ||
          compareText(a.key, b.key),
      )
      .map(({ key, headings, bodyCount, bodyCharacters, ...style }) => style),
  };
}

function compareText(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}
