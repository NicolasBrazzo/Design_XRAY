import type { Page } from "playwright";
import { scrollThrough } from "./scrollPage.ts";
import { readElements } from "./readElements.ts";
import { readRenderedFonts, waitForFonts } from "./readFonts.ts";
import { resolveVariables, type StylesheetCollector } from "./readStylesheets.ts";
import { parseStylesheets } from "./cssSource.ts";
import { RAW_FORMAT_VERSION, type RawDocument } from "./types/raw.ts";

/**
 * Everything the report needs from a loaded page, as raw.json. After this the browser is not
 * needed any more: reportFromRaw computes the report from the result.
 *
 * Works on any page (also page.setContent, for test fixtures). `stylesheets` must have been
 * started before the page loaded, so it saw the CSS files arrive.
 */
export async function capturePage(
  page: Page,
  stylesheets: StylesheetCollector,
  requestedUrl: string,
): Promise<RawDocument> {
  await scrollThrough(page);
  await waitForFonts(page);

  // One read of the page; every property is computed from it.
  const elements = await readElements(page);
  // The fonts really drawn (the CSS only says which ones were asked for).
  const renderedFonts = await readRenderedFonts(page);
  const rootFontSize = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize);

  // The stylesheets give what computed styles lose: variable names and breakpoints.
  const sources = await stylesheets.finish();
  const css = parseStylesheets(sources, page.url());
  const variables = await resolveVariables(page, css.variables);

  return {
    meta: {
      formatVersion: RAW_FORMAT_VERSION,
      requestedUrl,
      finalUrl: page.url(),
      capturedAt: new Date().toISOString(),
      viewport: page.viewportSize() ?? { width: 0, height: 0 },
    },
    elements,
    stylesheets: sources.map(({ url, text }) => ({ url, length: text.length })),
    customProperties: variables.map((variable) => ({
      ...variable,
      references: css.references.get(variable.name) ?? 0,
    })),
    mediaQueries: css.mediaQueries,
    rootFontSize,
    fontFaces: css.fontFaces,
    renderedFonts,
  };
}
