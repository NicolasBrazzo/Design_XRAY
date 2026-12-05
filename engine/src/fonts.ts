import { unquote, type FontFace } from "./cssSource.ts";
import type { PageElement } from "./readElements.ts";
import type { RenderedFont } from "./readFonts.ts";

/**
 * - web: a web font (@font-face) that was loaded and drawn
 * - system: no @font-face: the font comes from the visitor's device, so it changes with it
 * - fallback: the first font of the stack has a @font-face, but another font drew the text
 */
export type FontSource = "web" | "system" | "fallback";

export type FontUsage = {
  /** The name to show: the family inside the font file for web fonts ("Inter", also when the CSS calls it "__Inter_d65c78"), the declared one otherwise. */
  family: string;
  /** The name the CSS uses for it: the one to write in font-family. */
  cssFamily: string;
  source: FontSource;
  /** The font Chromium drew on the server. For system fonts only an example: another device draws another one. */
  rendered: string | null;
  /** "Google Fonts", "Adobe Fonts", "Bunny Fonts", "Self-hosted", or the host of the files. null for system fonts. */
  provider: string | null;
  /** Where the font is declared: the provider's stylesheet, or the first font file. Never a copy. */
  url: string | null;
  /** The declared font-family stacks that end up in this font. */
  stacks: string[];
  roles: ("headings" | "body" | "code")[];
  /** font-weight values used with it, lightest first. */
  weights: number[];
  /** Elements with text of their own. */
  count: number;
  /** Characters of their text. */
  characters: number;
};

export type FontReport = {
  /** Most characters first. */
  fonts: FontUsage[];
  /** family of the font most used by text inside h1-h6. */
  headings: string | null;
  /** family of the font with the most characters outside headings and code. */
  body: string | null;
  /** family of the font with the most characters inside pre, code, kbd and samp. */
  code: string | null;
};

const SYSTEM_UI = new Set(["system-ui", "-apple-system", "blinkmacsystemfont"]);
const GENERIC = new Set([
  "serif", "sans-serif", "monospace", "cursive", "fantasy", "math", "emoji", "fangsong",
  "ui-serif", "ui-sans-serif", "ui-monospace", "ui-rounded",
  ...SYSTEM_UI,
]);

const SERVICES: [RegExp, string][] = [
  [/(^|\.)fonts\.(googleapis|gstatic)\.com$/, "Google Fonts"],
  [/(^|\.)typekit\.net$/, "Adobe Fonts"],
  [/(^|\.)fonts\.bunny\.net$/, "Bunny Fonts"],
];

/** '"Open Sans", Arial, sans-serif' → ["Open Sans", "Arial", "sans-serif"]. */
export function familiesOf(stack: string): string[] {
  return stack.split(",").map(unquote).filter((family) => family !== "");
}

const lower = (value: string) => value.toLowerCase();

/** How a font-family stack resolves: the font it ends up in and where that font comes from. */
type Resolved = Pick<FontUsage, "family" | "cssFamily" | "source" | "rendered" | "provider" | "url">;

/** For each stack: which font drew the text, compared with what the CSS asked for. */
export function resolveStacks(
  stacks: string[],
  rendered: RenderedFont[],
  fontFaces: FontFace[],
  pageUrl: string,
): Map<string, Resolved> {
  const drawn = new Map(rendered.map(({ stack, fonts }) => [stack, fonts[0] ?? null]));
  const declaredFaces = new Set(fontFaces.map((face) => lower(face.family)));
  const result = new Map<string, Resolved>();

  for (const stack of stacks) {
    const families = familiesOf(stack);
    const font = drawn.get(stack) ?? null;
    const withFace = families.filter((family) => declaredFaces.has(lower(family)));

    if (font?.isCustomFont) {
      // The family whose name matches the file, else the first one with a @font-face.
      const cssFamily =
        withFace.find((family) => lower(family) === lower(font.familyName)) ?? withFace[0] ?? families[0] ?? font.familyName;
      // Some font files have no family name: the CSS name is all there is.
      const family = font.familyName || cssFamily;
      result.set(stack, {
        family,
        cssFamily,
        source: "web",
        rendered: family,
        ...whereFrom(cssFamily, fontFaces, pageUrl),
      });
    } else if (withFace.length > 0) {
      result.set(stack, {
        family: withFace[0],
        cssFamily: withFace[0],
        source: "fallback",
        rendered: font?.familyName ?? null,
        ...whereFrom(withFace[0], fontFaces, pageUrl),
      });
    } else {
      const named = families.find((family) => !GENERIC.has(lower(family)));
      const first = families[0] ?? "";
      // -apple-system, BlinkMacSystemFont, "Segoe UI"...: the operating system's font.
      const family = SYSTEM_UI.has(lower(first)) ? "system-ui" : (named ?? first);
      result.set(stack, {
        family,
        cssFamily: family,
        source: "system",
        rendered: font?.familyName ?? null,
        provider: null,
        url: null,
      });
    }
  }
  return result;
}

/** Provider and address of a web font, from its @font-face rules. */
function whereFrom(cssFamily: string, fontFaces: FontFace[], pageUrl: string): Pick<FontUsage, "provider" | "url"> {
  const faces = fontFaces.filter((face) => lower(face.family) === lower(cssFamily));
  for (const face of faces) {
    for (const address of [face.stylesheet, ...face.src]) {
      const service = serviceOf(address);
      if (service) return { provider: service, url: face.stylesheet ?? face.src[0] ?? null };
    }
  }
  const files = faces.flatMap((f) => f.src);
  // The modern format when there are several (old src lists start with .eot).
  const url =
    files.find((src) => /\.woff2(\?|#|$)/i.test(src)) ??
    files.find((src) => /\.woff(\?|#|$)/i.test(src)) ??
    files[0] ??
    faces[0]?.stylesheet ??
    null;
  if (url === null) return { provider: null, url: null };
  const host = hostOf(url);
  return { provider: host === null || sameSite(host, hostOf(pageUrl)) ? "Self-hosted" : host, url };
}

export function serviceOf(url: string | null): string | null {
  const host = url === null ? null : hostOf(url);
  if (host === null) return null;
  return SERVICES.find(([pattern]) => pattern.test(host))?.[1] ?? null;
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname || null;
  } catch {
    return null;
  }
}

/** cdn.example.com and www.example.com are the same site: the last two labels match. */
function sameSite(a: string, b: string | null) {
  if (b === null) return false;
  const site = (host: string) => host.split(".").slice(-2).join(".");
  return site(a) === site(b);
}

function compareText(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** The key that groups stacks into one font: two stacks that draw the same web font are one font. */
export function fontKey({ family, source }: Pick<FontUsage, "family" | "source">) {
  return `${source}:${lower(family)}`;
}

// Rule: only elements with text of their own (as for text colors), so inheritance does not count
// a wrapper again. Headings: the font most used inside h1-h6. Code: the font with the most
// characters inside pre/code/kbd/samp. Body: the font with the most characters elsewhere (by
// characters, so a long paragraph weighs more than ten menu links).
export function fontsOf(
  elements: PageElement[],
  rendered: RenderedFont[],
  fontFaces: FontFace[],
  pageUrl: string,
): FontReport & { resolved: Map<string, Resolved> } {
  const text = elements.filter((el) => el.hasOwnText);
  const resolved = resolveStacks([...new Set(text.map((el) => el.fontFamily))], rendered, fontFaces, pageUrl);

  const fonts = new Map<
    string,
    FontUsage & { headingCount: number; bodyCharacters: number; codeCharacters: number; weightSet: Set<number> }
  >();
  for (const el of text) {
    const font = resolved.get(el.fontFamily)!;
    const key = fontKey(font);
    let entry = fonts.get(key);
    if (!entry) {
      entry = {
        ...font, stacks: [], roles: [], weights: [], count: 0, characters: 0,
        headingCount: 0, bodyCharacters: 0, codeCharacters: 0, weightSet: new Set(),
      };
      fonts.set(key, entry);
    }
    if (!entry.stacks.includes(el.fontFamily)) entry.stacks.push(el.fontFamily);
    entry.count++;
    entry.characters += el.textLength;
    entry.weightSet.add(Number(el.fontWeight) || 400);
    if (el.heading !== null) entry.headingCount++;
    else if (el.code) entry.codeCharacters += el.textLength;
    else entry.bodyCharacters += el.textLength;
  }

  const all = [...fonts.values()];
  const byKey = (a: FontUsage, b: FontUsage) => compareText(fontKey(a), fontKey(b));
  const headings = [...all].filter((f) => f.headingCount > 0).sort((a, b) => b.headingCount - a.headingCount || byKey(a, b))[0];
  const body = [...all].filter((f) => f.bodyCharacters > 0).sort((a, b) => b.bodyCharacters - a.bodyCharacters || byKey(a, b))[0];
  const code = [...all].filter((f) => f.codeCharacters > 0).sort((a, b) => b.codeCharacters - a.codeCharacters || byKey(a, b))[0];

  return {
    fonts: all
      .map((entry) => {
        const { headingCount, bodyCharacters, codeCharacters, weightSet, ...font } = entry;
        const roles: FontUsage["roles"] = [];
        if (entry === headings) roles.push("headings");
        if (entry === body) roles.push("body");
        if (entry === code) roles.push("code");
        return {
          ...font,
          stacks: [...font.stacks].sort(compareText),
          roles,
          weights: [...weightSet].sort((a, b) => a - b),
        };
      })
      .sort((a, b) => b.characters - a.characters || b.count - a.count || byKey(a, b)),
    headings: headings?.family ?? null,
    body: body?.family ?? null,
    code: code?.family ?? null,
    resolved,
  };
}
