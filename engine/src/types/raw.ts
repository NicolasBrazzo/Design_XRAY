// Shape of raw.json: what the browser gave, saved so the report can be computed again offline
// (reportFromRaw in report.ts), without opening the site. Saved files are also test cases.
//
// Rules that apply to the whole file:
// - Values are stored as the browser gives them (strings from getComputedStyle, conditions as
//   written in the CSS). Parsing, conversion and counting belong to the report.
// - Nothing is copied from the site beyond what the report needs: no text of the page, no font
//   or image files, no stylesheet text (only what was read from it: variables and @media).
// - Only fields that a part of the report uses. A new property adds its fields when it reaches
//   the report. (The first full draft of this schema, with fonts, pseudo-elements, screenshots
//   and overlays, is in git history.)

import type { PageElement } from "../readElements.ts";
import type { ResolvedVariable } from "../tokenNames.ts";
import type { FontFace } from "../cssSource.ts";
import type { RenderedFont } from "../readFonts.ts";

/** Version of this shape. Bump it on every change, so saved files can be recognized as outdated. */
export const RAW_FORMAT_VERSION = 3;

export interface RawDocument {
  meta: RawMeta;
  /** Visible elements (width and height > 0) in document order, read after scrolling to the bottom.
   *  Each points to its closest visible ancestor (parent), with its ::before and ::after. */
  elements: PageElement[];
  /** Stylesheets that were read: files by URL, then <style> and constructed sheets (url null). */
  stylesheets: RawStylesheet[];
  /** Every variable declared in the stylesheets, sorted by name. */
  customProperties: RawCustomProperty[];
  /** Conditions of every @media rule, as written, in source order (repeated as often as they appear). */
  mediaQueries: string[];
  /** Computed font-size of <html>: rem values of the report are relative to it ("16px"). */
  rootFontSize: string;
  /** Every @font-face rule: family, weight, style and the addresses of the files (never the files). */
  fontFaces: FontFace[];
  /** For each font-family stack of the visible text, the fonts Chromium really drew it with. Sorted by stack. */
  renderedFonts: RenderedFont[];
}

export interface RawMeta {
  formatVersion: number;
  requestedUrl: string;
  /** URL after redirects. */
  finalUrl: string;
  /** ISO 8601. The only value that changes between two runs on the same page. */
  capturedAt: string;
  viewport: { width: number; height: number };
}

export interface RawStylesheet {
  url: string | null;
  /** Characters of CSS text. */
  length: number;
}

/** A variable's value on the page, as the browser computes it, and how often the CSS reads it. */
export interface RawCustomProperty extends ResolvedVariable {
  /** How many normal declarations read it with var(): semantic names beat the palette they point to. */
  references: number;
}
