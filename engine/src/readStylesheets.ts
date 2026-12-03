import type { Page, Response } from "playwright";
import type { StylesheetSource } from "./cssSource.ts";
import type { ResolvedVariable } from "./tokenNames.ts";

const MAX_FILE = 2 * 1024 * 1024;
const MAX_TOTAL = 10 * 1024 * 1024;
/** A stylesheet still downloading this long after the page loaded is left out. */
const BODY_TIMEOUT = 5_000;

export interface StylesheetCollector {
  /** Stops listening and returns every stylesheet: downloaded files sorted by URL, then the sheets without a file. */
  finish(): Promise<StylesheetSource[]>;
}

/**
 * Call before page.goto. Keeps the CSS files the browser downloads: Chromium fetched them
 * through the SSRF proxy, and here we only read their bytes, so no new request leaves the
 * engine. Reading the response (not the CSSOM) also works for files of other domains, whose
 * rules the page itself is not allowed to read (CORS).
 */
export function collectStylesheets(page: Page): StylesheetCollector {
  const pending: Promise<StylesheetSource | null>[] = [];

  const onResponse = (response: Response) => {
    if (response.request().resourceType() !== "stylesheet" || !response.ok()) return;
    pending.push(
      response.text().then(
        (text) => ({ url: response.url(), text }),
        () => null,
      ),
    );
  };
  page.on("response", onResponse);

  return {
    async finish() {
      page.off("response", onResponse);

      let timer: NodeJS.Timeout | undefined;
      const timeout = new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), BODY_TIMEOUT);
      });
      const downloaded = await Promise.all(pending.map((p) => Promise.race([p, timeout])));
      clearTimeout(timer);

      // The same file can arrive twice (preload, then link): one copy per URL.
      const files = new Map<string, string>();
      for (const file of downloaded) if (file?.url) files.set(file.url, file.text);

      // <style> and constructed sheets: read from the CSSOM, so rules added by CSS-in-JS with
      // insertRule (which never appear in the <style> text) are included.
      const inline = await page.evaluate(() => {
        const sheets = [...document.styleSheets, ...(document.adoptedStyleSheets ?? [])];
        return sheets
          .filter((sheet) => !sheet.href)
          .map((sheet) => {
            try {
              return [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
            } catch {
              return "";
            }
          })
          .filter((text) => text !== "");
      });

      const sources: StylesheetSource[] = [
        ...[...files].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([url, text]) => ({ url, text })),
        ...inline.map((text) => ({ url: null, text })),
      ];

      let total = 0;
      return sources.filter(({ text }) => {
        if (text.length > MAX_FILE || total + text.length > MAX_TOTAL) return false;
        total += text.length;
        return true;
      });
    },
  };
}

/**
 * The value of each variable on the page, as the browser computes it, normalized like the
 * computed styles of readElements: set on a hidden probe as a color, a length and a box-shadow,
 * when the value is valid for that property. Variables declared only inside a theme or a
 * component (.dark, .button) have no value at the top of the page and stay empty.
 */
export async function resolveVariables(page: Page, names: string[]): Promise<ResolvedVariable[]> {
  if (names.length === 0) return [];
  return page.evaluate((names) => {
    const host = document.body ?? document.documentElement;
    const scope = getComputedStyle(host);
    const probe = document.createElement("div");
    probe.style.cssText = "position: absolute; visibility: hidden; pointer-events: none";
    host.append(probe);
    const computed = getComputedStyle(probe);
    const KEYWORDS = /^(inherit|initial|unset|revert|revert-layer|currentcolor|none)$/i;

    const resolved = names.map((name) => {
      const value = scope.getPropertyValue(name).trim();
      const result = { name, color: null as string | null, length: null as string | null, shadow: null as string | null };
      if (value === "" || KEYWORDS.test(value)) return result;
      if (CSS.supports("color", value)) {
        probe.style.color = value;
        result.color = computed.color;
      }
      if (CSS.supports("padding-left", value)) {
        probe.style.paddingLeft = value;
        result.length = computed.paddingLeft;
      }
      if (CSS.supports("box-shadow", value)) {
        probe.style.boxShadow = value;
        result.shadow = computed.boxShadow;
      }
      return result;
    });

    probe.remove();
    return resolved;
  }, names);
}
