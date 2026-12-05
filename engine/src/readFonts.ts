import type { Page } from "playwright";

/** A font Chromium drew the text with, as the CDP reports it. */
export type PlatformFont = {
  /** The family name inside the font file: "Inter", "Arial" (not the name in the CSS). */
  familyName: string;
  /** true for a web font (@font-face), false for a font installed on the machine. */
  isCustomFont: boolean;
  /** How many characters it drew. */
  glyphCount: number;
};

/** For one font-family stack, the fonts that really drew its text: most glyphs first. */
export type RenderedFont = { stack: string; fonts: PlatformFont[] };

/** Web fonts load late: wait for them (at most `timeout` ms), so the read sees the final text. */
export async function waitForFonts(page: Page, timeout = 3_000): Promise<void> {
  await page.evaluate(
    (timeout) =>
      Promise.race([
        document.fonts.ready.then(() => undefined),
        new Promise<void>((resolve) => setTimeout(resolve, timeout)),
      ]),
    timeout,
  );
}

const MARK = "data-xray-font";

/**
 * Which font was really drawn, not only declared: in "Inter, sans-serif" Inter may never load.
 * For every font-family stack of the visible text, the element with the most text of its own is
 * asked to Chromium through the DevTools protocol (CSS.getPlatformFontsForNode). One question
 * per stack, not per element: a page has few stacks and many elements.
 */
export async function readRenderedFonts(page: Page): Promise<RenderedFont[]> {
  // Mark one element per stack (a temporary attribute, removed below) so the CDP can find it.
  const stacks = await page.evaluate((mark) => {
    const best = new Map<string, { el: Element; length: number }>();
    for (const el of document.querySelectorAll("*")) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const length = [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => (n.textContent ?? "").trim())
        .join("").length;
      if (length === 0) continue;
      const stack = getComputedStyle(el).fontFamily;
      const current = best.get(stack);
      if (!current || length > current.length) best.set(stack, { el, length });
    }
    return [...best].map(([stack, { el }], i) => {
      el.setAttribute(mark, String(i));
      return stack;
    });
  }, MARK);

  if (stacks.length === 0) return [];

  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument", { depth: 0 });

    const result: RenderedFont[] = [];
    for (const [i, stack] of stacks.entries()) {
      const { nodeId } = await cdp.send("DOM.querySelector", {
        nodeId: root.nodeId,
        selector: `[${MARK}="${i}"]`,
      });
      if (!nodeId) continue;
      const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
      result.push({
        stack,
        fonts: fonts
          .map(({ familyName, isCustomFont, glyphCount }) => ({ familyName, isCustomFont, glyphCount }))
          .sort((a, b) => b.glyphCount - a.glyphCount || compareText(a.familyName, b.familyName)),
      });
    }
    return result.sort((a, b) => compareText(a.stack, b.stack));
  } finally {
    await cdp.detach().catch(() => {});
    await page.evaluate((mark) => {
      for (const el of document.querySelectorAll(`[${mark}]`)) el.removeAttribute(mark);
    }, MARK);
  }
}

function compareText(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}
