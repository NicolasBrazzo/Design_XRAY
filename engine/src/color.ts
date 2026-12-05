import { clampChroma, converter, differenceCiede2000, displayable, formatHex, oklch, parse, toGamut, wcagContrast } from "culori";

// Any color the browser can compute → "#rrggbb", or null.
//
// rgb(47, 108, 229)          → #2f6ce5
// oklch(0.628 0.2577 29.23)  → #ff0000 (also oklab, lab, lch, hsl, color(srgb | display-p3 …))
// rgba(8, 15, 29, 0.92)      → null here: semi-transparent colors are composed on the background
//                              behind them with solidOn (the palette does), not read on their own
// "", "none", "not a color"  → null

// Colors outside sRGB (display-p3, a wide oklch) are brought inside by lowering the chroma in
// OKLCH, as CSS Color 4 does: hue and lightness stay, which a plain clamp of the channels would not keep.
// Colors already inside are converted directly: the round trip through OKLCH would move 255 to 254.99.
const mapToSrgb = toGamut("rgb", "oklch");
const toRgb = converter("rgb");

/** sRGB channels 0-1, already inside the gamut, and alpha 0-1. */
export type Rgba = { r: number; g: number; b: number; alpha: number };

/** The canvas of a page that sets no background: the browser paints it white. */
export const WHITE: Rgba = { r: 1, g: 1, b: 1, alpha: 1 };

export function parseRgba(color: string): Rgba | null {
  const parsed = parse(color);
  if (parsed === undefined) return null;
  const { r, g, b } = displayable(parsed) ? toRgb(parsed) : mapToSrgb(parsed);
  return { r, g, b, alpha: parsed.alpha ?? 1 };
}

export function colorToHex(color: string): string | null {
  const rgba = parseRgba(color);
  if (rgba === null || rgba.alpha < 1) return null;
  return rgbaToHex(rgba);
}

export function rgbaToHex({ r, g, b }: Rgba): string {
  return formatHex({ mode: "rgb", r, g, b });
}

/** `top` painted over an opaque `backdrop`, in sRGB as the browser does. The result is opaque. */
export function composite(top: Rgba, backdrop: Rgba): Rgba {
  const a = top.alpha;
  return {
    r: top.r * a + backdrop.r * (1 - a),
    g: top.g * a + backdrop.g * (1 - a),
    b: top.b * a + backdrop.b * (1 - a),
    alpha: 1,
  };
}

/**
 * The color as it appears on its backdrop: opaque colors as they are, semi-transparent ones
 * composed on it. null for values that are not colors and for fully transparent colors.
 */
export function solidOn(color: string, backdrop: Rgba): { hex: string; translucent: boolean } | null {
  const rgba = parseRgba(color);
  if (rgba === null || rgba.alpha <= 0) return null;
  if (rgba.alpha >= 1) return { hex: rgbaToHex(rgba), translucent: false };
  return { hex: rgbaToHex(composite(rgba, backdrop)), translucent: true };
}

const ciede2000 = differenceCiede2000();

/** How different two colors look (CIEDE2000): below ~2.3 most people cannot tell them apart. */
export function deltaE(a: string, b: string): number {
  return ciede2000(a, b);
}

/** Lightness 0-1, chroma, hue in degrees (0 for neutrals, whose hue is undefined). */
export function oklchOf(hex: string): { l: number; c: number; h: number } {
  const { l, c, h } = oklch(parse(hex)!);
  return { l, c, h: h ?? 0 };
}

/**
 * Chroma as a share (0-1) of the highest chroma sRGB allows at that lightness and hue. Near
 * white and black every color has little chroma: #eff6ff (0.014) is as blue as it can be there.
 */
export function relativeChroma(hex: string): number {
  const { l, c, h } = oklchOf(hex);
  const max = clampChroma({ mode: "oklch", l, c: 0.5, h }, "oklch").c;
  return max > 0 ? Math.min(1, c / max) : 0;
}

/** WCAG 2 contrast ratio, 1-21. */
export function contrast(a: string, b: string): number {
  return wcagContrast(a, b);
}

/** Every color function in a computed value, in order: the stops of "linear-gradient(rgb(…) 0%, …)". */
export function colorsIn(value: string): string[] {
  return value.match(/(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)/gi) ?? [];
}
