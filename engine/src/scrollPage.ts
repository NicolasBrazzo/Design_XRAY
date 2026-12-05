import type { Page } from "playwright";

export interface ScrollOptions {
  /** Stop after this long, for pages that keep growing (infinite scroll). */
  maxMs?: number;
  maxScreens?: number;
  /** Wait after every step, so lazy content has time to appear. */
  pauseMs?: number;
}

/**
 * Scrolls the page to the bottom one screen at a time, then back to the top. Content that
 * appears only when it comes into view (lazy sections, images, "on scroll" animations) is
 * then in the DOM when readElements reads it.
 */
export async function scrollThrough(
  page: Page,
  { maxMs = 5_000, maxScreens = 30, pauseMs = 150 }: ScrollOptions = {},
): Promise<void> {
  await page.evaluate(
    async ({ maxMs, maxScreens, pauseMs }) => {
      const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      const scroller = document.scrollingElement ?? document.documentElement;
      const start = performance.now();
      // "instant": a site with scroll-behavior: smooth would otherwise animate every step.
      const scrollTo = (top: number) => window.scrollTo({ top, behavior: "instant" });

      for (let screen = 0; screen < maxScreens; screen++) {
        if (performance.now() - start > maxMs) break;
        const before = window.scrollY;
        // scrollHeight is read again every time: the page can grow while we scroll.
        if (before + window.innerHeight >= scroller.scrollHeight - 1) break;
        scrollTo(before + window.innerHeight);
        await wait(pauseMs);
        // The page does not scroll (overflow: hidden on the root, for example).
        if (window.scrollY === before) break;
      }

      scrollTo(0);
      await wait(pauseMs);
    },
    { maxMs, maxScreens, pauseMs },
  );
}
