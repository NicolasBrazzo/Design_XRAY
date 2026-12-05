import { formatHex, parse, toGamut } from "culori";

// Any color the browser can compute → "#rrggbb", or null.
//
// rgb(47, 108, 229)          → #2f6ce5
// oklch(0.628 0.2577 29.23)  → #ff0000 (also oklab, lab, lch, hsl, color(srgb | display-p3 …))
// rgba(8, 15, 29, 0.92)      → null: semi-transparent colors need the background behind
//                              them to be composed first, which is a later step
// "", "none", "not a color"  → null

// Colors outside sRGB (display-p3, a wide oklch) are brought inside by lowering the chroma in
// OKLCH, as CSS Color 4 does: hue and lightness stay, which a plain clamp of the channels would not keep.
const toSrgb = toGamut("rgb", "oklch");

export function colorToHex(color: string): string | null {
  const parsed = parse(color);
  if (parsed === undefined) return null;
  if (parsed.alpha !== undefined && parsed.alpha < 1) return null;
  return formatHex(toSrgb(parsed));
}
