import type { Page } from "playwright";

/**
 * One visible element, as the browser computes it. Values are strings exactly as
 * getComputedStyle gives them: parsing happens in Node, in the function of each property.
 */
export interface PageElement {
  width: number;
  height: number;
  /** The element has a text node of its own (not only inside its children). */
  hasOwnText: boolean;
  display: string;
  color: string;
  backgroundColor: string;
  /** Sides in order: top, right, bottom, left. */
  borderColors: string[];
  borderWidths: string[];
  /** Corners in order: top-left, top-right, bottom-right, bottom-left. */
  radii: string[];
  boxShadow: string;
  /** Sides in order: top, right, bottom, left. */
  paddings: string[];
  margins: string[];
  rowGap: string;
  columnGap: string;
}

/**
 * The single read of the page: every property (colors, shape, depth, space) is computed from
 * this list, without going back to the browser. Only visible elements (width and height > 0).
 */
export async function readElements(page: Page): Promise<PageElement[]> {
  const elements = await page.evaluate(() => {
    const sides = ["top", "right", "bottom", "left"];
    const corners = ["top-left", "top-right", "bottom-right", "bottom-left"];

    return [...document.querySelectorAll("*")].map((el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      const get = (name: string) => style.getPropertyValue(name);
      return {
        width: rect.width,
        height: rect.height,
        hasOwnText: [...el.childNodes].some(
          (n) =>
            n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "",
        ),
        display: style.display,
        color: style.color,
        backgroundColor: style.backgroundColor,
        borderColors: sides.map((s) => get(`border-${s}-color`)),
        borderWidths: sides.map((s) => get(`border-${s}-width`)),
        radii: corners.map((c) => get(`border-${c}-radius`)),
        boxShadow: style.boxShadow,
        paddings: sides.map((s) => get(`padding-${s}`)),
        margins: sides.map((s) => get(`margin-${s}`)),
        rowGap: style.rowGap,
        columnGap: style.columnGap,
      };
    });
  });

  // Rule shared by every property: the element must be visible.
  return elements.filter((el) => el.width > 0 && el.height > 0);
}
