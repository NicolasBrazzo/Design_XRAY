import { contrast, deltaE, oklchOf, relativeChroma } from "./color.ts";
import { colorUsesOf, type ColorSource, type ColorUse } from "./colorUses.ts";
import type { PageElement } from "./readElements.ts";
import type { VariableIndex } from "./tokenNames.ts";

export type ColorRole = "background" | "surface" | "text" | "text-muted" | "border" | "primary";
/** The roles in the order they are shown and assigned. */
export const COLOR_ROLES: ColorRole[] = ["background", "surface", "text", "text-muted", "border", "primary"];

export type Confidence = "high" | "medium" | "low";

export type ColorFamily = "gray" | "red" | "orange" | "yellow" | "green" | "teal" | "blue" | "purple" | "pink";

export type ColorToken = {
  /** The most used color of the group. */
  hex: string;
  /** Generated: the first role ("primary"), otherwise family and step ("gray-700"). */
  name: string;
  /** The site's variables that hold one of the colors of the group, most used first. */
  names: string[];
  /** What the color is used for; empty for most tokens. One color can have more roles. */
  roles: ColorRole[];
  family: ColorFamily;
  /** 50 (lightest) … 950 (darkest), unique inside the family: the family is a scale. */
  step: number;
  /** Uses: one per element, source and color. */
  count: number;
  usage: Record<ColorSource, number>;
  /** Elements inside links, buttons and other controls that use it. */
  interactive: number;
  /** px² of background left visible, and its share (0-1) of all the background area. */
  area: number;
  areaShare: number;
  /** Characters of text in this color, and their share (0-1) of all the text. */
  characters: number;
  characterShare: number;
  /** Uses that came from semi-transparent colors, composed on the background behind them. */
  translucent: number;
  /** Up to three example selectors, the most frequent first. */
  examples: string[];
  /** The colors grouped in this token (the hex first), with their uses. */
  variants: { hex: string; count: number }[];
  confidence: Confidence;
  /** Why the token has its roles and its confidence, in words for the report. */
  reasons: string[];
};

export type ColorReport = {
  /** Most used first. */
  tokens: ColorToken[];
  /** Distinct colors before grouping: the gap with tokens.length says how consistent the site is. */
  distinct: number;
};

/**
 * Below this CIEDE2000 distance two colors are the same token. Calibrated on python.org, whose
 * #2b5b84/#2d618c (2.15) and #3776ab/#3677a9/#3571a3 (up to 2.31) are one color each to the eye.
 */
export const MERGE_DELTA_E = 2.5;
/** Share of the background area from which a color is a region of the page, not a detail. */
const LARGE_AREA_SHARE = 0.05;
/** Below this OKLCH chroma a color is a gray (Tailwind's slate, 0.04, included)… */
const NEUTRAL_CHROMA = 0.05;
/** …if its chroma is also below this share of the most it could have: #eff6ff is a pale blue, not a gray. */
const NEUTRAL_RELATIVE_CHROMA = 0.3;
/** Below this chroma no tint can be seen, whatever the share. */
const INVISIBLE_CHROMA = 0.012;

export function isNeutral(hex: string): boolean {
  const { c } = oklchOf(hex);
  return c < INVISIBLE_CHROMA || (c < NEUTRAL_CHROMA && relativeChroma(hex) < NEUTRAL_RELATIVE_CHROMA);
}
/** At least this chroma for the primary color. */
const SATURATED_CHROMA = 0.08;
/** A surface is a neutral background at most this far in lightness from the page background. */
const SURFACE_LIGHTNESS = 0.12;
const SURFACE_MIN_SHARE = 0.01;
const MUTED_MIN_SHARE = 0.05;
/**
 * Muted text has at most this share of the main text's contrast: #6b7280 on white (4.8:1)
 * against #111827 (17.7:1) is muted, #171717 against black (18:1 against 21:1) is not.
 */
const MUTED_CONTRAST = 0.8;

// Lightness of Tailwind v4's neutral scale: the reference for the steps of every family.
const NEUTRAL_LIGHTNESS: [number, number][] = [
  [50, 0.985], [100, 0.97], [200, 0.922], [300, 0.87], [400, 0.708], [500, 0.556],
  [600, 0.439], [700, 0.371], [800, 0.269], [900, 0.205], [950, 0.145],
];
/** Steps of 50, the middle ones (150, 250…) interpolated: room for families with many colors. */
const STEPS: { step: number; l: number; penalty: number }[] = NEUTRAL_LIGHTNESS.flatMap(([step, l], i) => {
  const next = NEUTRAL_LIGHTNESS[i + 1];
  const own = { step, l, penalty: 0 };
  if (next === undefined || next[0] - step !== 100) return [own];
  // A small penalty: round steps (100, 200…) win when they fit as well.
  return [own, { step: step + 50, l: (l + next[1]) / 2, penalty: 0.02 }];
});

// Hue in degrees (OKLCH) → family. Tailwind's red is ~25°, orange ~47°, yellow ~86°, green ~150°,
// teal ~183°, blue ~259°, purple ~304°, pink ~354°.
const HUES: [number, ColorFamily][] = [
  [15, "pink"], [40, "red"], [65, "orange"], [105, "yellow"], [170, "green"],
  [220, "teal"], [280, "blue"], [330, "purple"], [360, "pink"],
];

/** Words in a variable's name that say the same as a role: the site agrees with the guess. */
const ROLE_NAMES: Record<ColorRole, RegExp> = {
  background: /bg|background|canvas/i,
  surface: /surface|card|panel|elevat|raised/i,
  text: /^(?!.*(muted|secondary|subtle|tertiary|light|placeholder)).*(text|fg|foreground|ink|body|content)/i,
  "text-muted": /muted|secondary|subtle|tertiary|placeholder/i,
  border: /border|divider|separator|outline|stroke|line/i,
  primary: /primary|brand|accent/i,
};

const LEVELS: Confidence[] = ["low", "medium", "high"];
const raise = (level: Confidence): Confidence => LEVELS[Math.min(2, LEVELS.indexOf(level) + 1)];
const pct = (share: number) => `${Math.round(share * 100)}%`;

type Stats = {
  count: number;
  usage: Record<ColorSource, number>;
  interactive: Set<number>;
  area: number;
  characters: number;
  translucent: number;
  selectors: Map<string, number>;
};

const emptyStats = (): Stats => ({
  count: 0,
  usage: { background: 0, text: 0, border: 0, icon: 0 },
  interactive: new Set(),
  area: 0,
  characters: 0,
  translucent: 0,
  selectors: new Map(),
});

function addUse(stats: Stats, use: ColorUse, elements: PageElement[]) {
  stats.count++;
  stats.usage[use.source]++;
  if (elements[use.element].interactive) stats.interactive.add(use.element);
  stats.area += use.area;
  stats.characters += use.characters;
  if (use.translucent) stats.translucent++;
  stats.selectors.set(use.selector, (stats.selectors.get(use.selector) ?? 0) + 1);
}

function mergeStats(all: Stats[]): Stats {
  const merged = emptyStats();
  for (const stats of all) {
    merged.count += stats.count;
    for (const source of Object.keys(stats.usage) as ColorSource[]) merged.usage[source] += stats.usage[source];
    for (const element of stats.interactive) merged.interactive.add(element);
    merged.area += stats.area;
    merged.characters += stats.characters;
    merged.translucent += stats.translucent;
    for (const [selector, n] of stats.selectors) merged.selectors.set(selector, (merged.selectors.get(selector) ?? 0) + n);
  }
  return merged;
}

/** The palette of a page, from its elements alone (pure): same elements → same palette. */
export function paletteOf(elements: PageElement[], index: VariableIndex): ColorReport {
  const byHex = new Map<string, Stats>();
  for (const use of colorUsesOf(elements)) {
    let stats = byHex.get(use.hex);
    if (stats === undefined) byHex.set(use.hex, (stats = emptyStats()));
    addUse(stats, use, elements);
  }
  const colors = [...byHex].sort(([a, x], [b, y]) => y.count - x.count || a.localeCompare(b));
  const namesOf = (hex: string) => index.colors.get(hex) ?? [];

  // Colors that stay apart however close they are:
  // - both have a variable of the site: it declared them as different tokens (gray-50 and
  //   gray-100 are only 1.3 apart);
  // - both cover a large part of the page: the eye tells two large areas side by side apart even
  //   at ΔE 1 (a #f9fafb card on white), while 2.5 is for colors seen apart.
  const pageArea = colors.reduce((sum, [, stats]) => sum + stats.area, 0);
  const large = (hex: string) => pageArea > 0 && byHex.get(hex)!.area / pageArea >= LARGE_AREA_SHARE;
  const named = (hex: string) => namesOf(hex).length > 0;
  const keepApart = (a: string, b: string) => (named(a) && named(b)) || (large(a) && large(b));

  const tokens = groupColors(colors, keepApart).map((members) => tokenOf(members, namesOf));
  const totalArea = tokens.reduce((sum, t) => sum + t.area, 0);
  const totalCharacters = tokens.reduce((sum, t) => sum + t.characters, 0);
  for (const token of tokens) {
    token.areaShare = totalArea > 0 ? token.area / totalArea : 0;
    token.characterShare = totalCharacters > 0 ? token.characters / totalCharacters : 0;
  }

  assignSteps(tokens);
  assignRoles(tokens);
  nameAll(tokens);
  return { tokens, distinct: colors.length };
}

/**
 * Most used first, each color joins the closest group whose first color is less than
 * MERGE_DELTA_E away, or starts a new one. Compared with the first color only, so a group
 * cannot drift by small steps from blue to purple. Two colors that `keepApart` never meet
 * the same group.
 */
export function groupColors<T>(colors: [string, T][], keepApart: (a: string, b: string) => boolean): [string, T][][] {
  const groups: [string, T][][] = [];
  for (const color of colors) {
    let best: [string, T][] | null = null;
    let bestDistance = MERGE_DELTA_E;
    for (const group of groups) {
      if (group.some(([hex]) => keepApart(hex, color[0]))) continue;
      const distance = deltaE(group[0][0], color[0]);
      if (distance < bestDistance) [best, bestDistance] = [group, distance];
    }
    if (best === null) groups.push([color]);
    else best.push(color);
  }
  return groups;
}

function tokenOf(members: [string, Stats][], namesOf: (hex: string) => string[]): ColorToken {
  const [hex] = members[0];
  const stats = mergeStats(members.map(([, s]) => s));
  const examples = [...stats.selectors]
    .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : a > b ? 1 : 0))
    .slice(0, 3)
    .map(([selector]) => selector);
  const { h } = oklchOf(hex);
  return {
    hex,
    name: "",
    names: [...new Set(members.flatMap(([member]) => namesOf(member)))],
    roles: [],
    family: isNeutral(hex) ? "gray" : HUES.find(([limit]) => h < limit)![1],
    step: 0, // assignSteps
    count: stats.count,
    usage: stats.usage,
    interactive: stats.interactive.size,
    area: Math.round(stats.area),
    areaShare: 0,
    characters: stats.characters,
    characterShare: 0,
    translucent: stats.translucent,
    examples,
    variants: members.map(([member, s]) => ({ hex: member, count: s.count })),
    confidence: "low",
    reasons: [],
  };
}

/**
 * Inside each family, from the lightest color to the darkest, the steps closest to the
 * reference lightness that keep the order (dynamic programming: the best order-keeping
 * assignment, not a greedy one). Families with more colors than steps: the most used get
 * the scale, the others the closest step.
 */
export function assignSteps(tokens: ColorToken[]) {
  const families = new Map<ColorFamily, ColorToken[]>();
  for (const token of tokens) families.set(token.family, [...(families.get(token.family) ?? []), token]);

  for (const members of families.values()) {
    const ranked = members.slice(0, STEPS.length); // tokens are already most used first
    const lightness = (t: ColorToken) => oklchOf(t.hex).l;
    const ordered = ranked
      .map((token) => ({ token, l: lightness(token) }))
      .sort((a, b) => b.l - a.l || a.token.hex.localeCompare(b.token.hex));

    // cost[i][s]: best total for the first i+1 colors with color i on step s.
    const cost = ordered.map(() => STEPS.map(() => Infinity));
    const from = ordered.map(() => STEPS.map(() => -1));
    ordered.forEach(({ l }, i) => {
      STEPS.forEach((step, s) => {
        const own = Math.abs(l - step.l) + step.penalty;
        if (i === 0) return void (cost[i][s] = own);
        for (let p = 0; p < s; p++) {
          if (cost[i - 1][p] + own < cost[i][s]) [cost[i][s], from[i][s]] = [cost[i - 1][p] + own, p];
        }
      });
    });
    let s = cost[ordered.length - 1].indexOf(Math.min(...cost[ordered.length - 1]));
    for (let i = ordered.length - 1; i >= 0; i--) {
      ordered[i].token.step = STEPS[s].step;
      s = from[i][s];
    }

    for (const token of members.slice(STEPS.length)) {
      const l = lightness(token);
      token.step = STEPS.reduce((a, b) => (Math.abs(b.l - l) < Math.abs(a.l - l) ? b : a)).step;
    }
  }
}

type Guess = { token: ColorToken; confidence: Confidence; reasons: string[] };

const byShare = (share: number, high: number, medium: number): Confidence =>
  share >= high ? "high" : share >= medium ? "medium" : "low";

/** The token with the highest score; ties go to the most used (tokens are already in that order). */
function best(tokens: ColorToken[], score: (t: ColorToken) => number): ColorToken | null {
  let top: ColorToken | null = null;
  for (const token of tokens) if (score(token) > 0 && (top === null || score(token) > score(top))) top = token;
  return top;
}

export function assignRoles(tokens: ColorToken[]) {
  const guesses = new Map<ColorRole, Guess>();
  const chroma = (t: ColorToken) => oklchOf(t.hex).c;
  const lightness = (t: ColorToken) => oklchOf(t.hex).l;

  const background = best(tokens, (t) => t.area);
  if (background) {
    guesses.set("background", {
      token: background,
      confidence: byShare(background.areaShare, 0.5, 0.25),
      reasons: [`Largest background area: ${pct(background.areaShare)} of the page`],
    });

    const surface = best(
      tokens.filter(
        (t) =>
          t !== background &&
          t.areaShare >= SURFACE_MIN_SHARE &&
          isNeutral(t.hex) &&
          Math.abs(lightness(t) - lightness(background)) <= SURFACE_LIGHTNESS,
      ),
      (t) => t.area,
    );
    if (surface) {
      guesses.set("surface", {
        token: surface,
        confidence: byShare(surface.areaShare, 0.15, 0.05),
        reasons: [`Neutral background close to the page background, on ${pct(surface.areaShare)} of the page`],
      });
    }
  }

  const text = best(tokens, (t) => t.characters);
  if (text) {
    guesses.set("text", {
      token: text,
      confidence: byShare(text.characterShare, 0.5, 0.3),
      reasons: [`Most of the text: ${pct(text.characterShare)} of the characters`],
    });

    const page = background?.hex ?? "#ffffff";
    const pageLightness = oklchOf(page).l;
    const side = Math.sign(lightness(text) - pageLightness);
    const muted = best(
      tokens.filter(
        (t) =>
          t !== text &&
          t.characterShare >= MUTED_MIN_SHARE &&
          isNeutral(t.hex) &&
          Math.sign(lightness(t) - pageLightness) === side &&
          contrast(t.hex, page) <= MUTED_CONTRAST * contrast(text.hex, page),
      ),
      (t) => t.characters,
    );
    if (muted) {
      guesses.set("text-muted", {
        token: muted,
        confidence: byShare(muted.characterShare, 0.15, 0),
        reasons: [`Second text color, with less contrast than the main one: ${pct(muted.characterShare)} of the characters`],
      });
    }
  }

  const borders = tokens.reduce((sum, t) => sum + t.usage.border, 0);
  const border = best(tokens, (t) => t.usage.border);
  if (border) {
    const share = border.usage.border / borders;
    guesses.set("border", {
      token: border,
      confidence: byShare(share, 0.4, 0.2),
      reasons: [`Most used border color: ${pct(share)} of the borders`],
    });
  }

  const saturated = tokens.filter((t) => chroma(t) >= SATURATED_CHROMA);
  const primary = best(saturated, (t) => t.interactive);
  if (primary) {
    const second = Math.max(0, ...saturated.filter((t) => t !== primary).map((t) => t.interactive));
    const clear = primary.interactive >= 5 && primary.interactive >= 2 * second;
    guesses.set("primary", {
      token: primary,
      confidence: clear ? "high" : "medium",
      reasons: [`Saturated color used most on links and buttons: ${primary.interactive} elements`],
    });
  } else if (saturated.length > 0) {
    guesses.set("primary", {
      token: saturated[0],
      confidence: "low",
      reasons: ["Most used saturated color, but not seen on links or buttons"],
    });
  }

  for (const role of COLOR_ROLES) {
    const guess = guesses.get(role);
    if (!guess) continue;
    const { token } = guess;
    let { confidence } = guess;
    const reasons = [...guess.reasons];
    const agreeing = token.names.find((name) => ROLE_NAMES[role].test(name));
    if (agreeing) {
      confidence = raise(confidence);
      reasons.push(`The site's own variable agrees: ${agreeing}`);
    }
    // A token with more roles keeps the highest confidence among them.
    if (token.roles.length === 0 || LEVELS.indexOf(confidence) > LEVELS.indexOf(token.confidence)) {
      token.confidence = confidence;
    }
    token.roles.push(role);
    token.reasons.push(...reasons);
  }

  for (const token of tokens) {
    if (token.roles.length === 0) {
      token.confidence = token.names.length > 0 || token.count >= 10 ? "high" : token.count >= 3 ? "medium" : "low";
    }
    const agreed = token.reasons.some((reason) => reason.endsWith(`: ${token.names[0]}`));
    if (token.names.length > 0 && !agreed) token.reasons.push(`Declared in the CSS as ${token.names[0]}`);
    else if (token.roles.length === 0) token.reasons.push(`No variable in the CSS: inferred from ${token.count} ${token.count === 1 ? "use" : "uses"}`);
    if (token.variants.length > 1) {
      token.reasons.push(`Groups ${token.variants.length} colors that look the same (ΔE < ${MERGE_DELTA_E})`);
    }
    if (token.translucent > 0) {
      token.reasons.push(`${token.translucent} of its uses are semi-transparent colors, composed on the background behind them`);
    }
  }
}

/** The first role, otherwise family and step; a number is added on the rare clash. */
function nameAll(tokens: ColorToken[]) {
  const taken = new Set<string>();
  for (const token of tokens) {
    const base: string = token.roles[0] ?? `${token.family}-${token.step}`;
    let name = base;
    for (let n = 2; taken.has(name); n++) name = `${base}-${n}`;
    taken.add(name);
    token.name = name;
  }
}
