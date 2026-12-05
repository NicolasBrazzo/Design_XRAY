import { colorToHex } from "./color.ts";
import { parsePx, type LengthCount } from "./countLengths.ts";
import { layerCss, parseBoxShadow, type ShadowCount } from "./shadows.ts";
import type { RadiusCount } from "./radii.ts";
import type { AnalyzeResult } from "./report.ts";

/** A variable's value as the browser computes it, for each kind of property it is valid for. */
export type ResolvedVariable = {
  name: string;
  /** "rgb(99, 91, 255)" */
  color: string | null;
  /** "16px" */
  length: string | null;
  /** Same format as the box-shadow of readElements. */
  shadow: string | null;
};

export type VariableIndex = {
  /** hex → names */
  colors: Map<string, string[]>;
  /** px → names */
  lengths: Map<number, string[]>;
  /** box-shadow css (visible layers, as in the shadows report) → names */
  shadows: Map<string, string[]>;
};

/** At least this many px: a radius variable that makes corners round ("--radius-full: 9999px"). */
const FULL_RADIUS = 999;

// A length is only a length: 4px can be a spacing step, a radius or a border. The name has to
// say which, or a 4px radius would be called --spacing-1.
const LENGTH_HINTS = {
  radius: (name: string) => /radius|rounded|corner/i.test(name),
  spacing: (name: string) =>
    /spac|gap|gutter|pad|margin|inset|size/i.test(name) && !/font|text|line|leading|tracking|icon|radius/i.test(name),
  borderWidth: (name: string) => /border|stroke|outline|hairline/i.test(name) && !/radius|color/i.test(name),
  // --font-size-lg, --text-xl (Tailwind v4), --fs-2; not --text-xl--line-height.
  fontSize: (name: string) =>
    /font-?size|(^--|-)(text|fs)(-|$)/i.test(name) && !/line-height|leading|tracking|letter|weight|color|shadow/i.test(name),
};

function push<K>(map: Map<K, string[]>, key: K, name: string) {
  const names = map.get(key);
  if (names) names.push(name);
  else map.set(key, [name]);
}

/**
 * Value → names of the variables that hold it. When several variables share a value, the one
 * read most often with var() in the rules comes first: semantic names (--primary) beat the
 * palette they point to (--blue-500). Ties by name, so the order is always the same.
 */
export function variableIndex(
  variables: ResolvedVariable[],
  references: Map<string, number>,
): VariableIndex {
  const uses = (name: string) => references.get(name) ?? 0;
  // --tw-*: Tailwind's internal plumbing (--tw-ring-offset-color, --tw-shadow...), not tokens.
  const ranked = variables.filter(({ name }) => !name.startsWith("--tw-")).sort(
    (a, b) => uses(b.name) - uses(a.name) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
  );
  const index: VariableIndex = { colors: new Map(), lengths: new Map(), shadows: new Map() };

  for (const { name, color, length, shadow } of ranked) {
    const hex = color === null ? null : colorToHex(color);
    if (hex !== null) push(index.colors, hex, name);

    const px = length === null ? null : parsePx(length);
    if (px !== null && px > 0) push(index.lengths, px, name);

    const layers = shadow === null ? [] : parseBoxShadow(shadow);
    if (layers.length > 0) push(index.shadows, layers.map(layerCss).join(", "), name);
  }

  return index;
}

/** Colors are not here: paletteOf names them while grouping. */
export type NamedReport = Pick<AnalyzeResult, "typography" | "radii" | "borderWidths" | "shadows" | "spacing">;

/** A copy of the report where every value carries the names of the site's variables that hold it. */
export function nameTokens<T extends NamedReport>(result: T, index: VariableIndex): T {
  const lengthNames = (px: number, hint: (name: string) => boolean) =>
    (index.lengths.get(px) ?? []).filter(hint);
  const length = (hint: (name: string) => boolean) => (l: LengthCount): LengthCount => ({
    ...l,
    names: lengthNames(l.px, hint),
  });
  const radius = (r: RadiusCount): RadiusCount => ({
    ...r,
    names:
      r.value === "full"
        ? [...index.lengths]
            .filter(([px]) => px >= FULL_RADIUS)
            .sort(([a], [b]) => a - b)
            .flatMap(([, names]) => names.filter(LENGTH_HINTS.radius))
        : lengthNames(r.value, LENGTH_HINTS.radius),
  });
  const shadow = (s: ShadowCount): ShadowCount => ({ ...s, names: index.shadows.get(s.css) ?? [] });
  const spacing = length(LENGTH_HINTS.spacing);

  return {
    ...result,
    typography: {
      ...result.typography,
      sizes: result.typography.sizes.map((size) => ({ ...size, names: lengthNames(size.px, LENGTH_HINTS.fontSize) })),
    },
    radii: result.radii.map(radius),
    borderWidths: result.borderWidths.map(length(LENGTH_HINTS.borderWidth)),
    shadows: {
      levels: result.shadows.levels.map((level) => ({ ...level, shadows: level.shadows.map(shadow) })),
      other: result.shadows.other.map(shadow),
    },
    spacing: {
      ...result.spacing,
      scale: result.spacing.scale.map(spacing),
      offScale: result.spacing.offScale.map(spacing),
    },
  };
}
