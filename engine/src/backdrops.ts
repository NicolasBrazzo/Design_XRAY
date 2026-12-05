import { composite, parseRgba, WHITE, type Rgba } from "./color.ts";
import type { PageElement } from "./readElements.ts";

export type Layers = {
  /** The background color each element paints (null: none), as declared: alpha kept. */
  paint: (Rgba | null)[];
  /** What shows behind the element's content: its background composed on everything below. Opaque. */
  backdrop: Rgba[];
  /** px² of the element's background left visible by the descendants that paint their own. */
  exposed: number[];
};

/**
 * The stack of backgrounds, from the page's elements alone (pure). Approximation: an element
 * sits on its DOM ancestors, as in normal flow; positioned elements that move away from them,
 * opacity and background images are not considered.
 *
 * - The root follows CSS: without a background of its own, <html> takes the one of <body>,
 *   and without that the browser paints the canvas white. So every page has a background.
 * - Elements come in document order, ancestors first: one pass is enough.
 */
export function layersOf(elements: PageElement[]): Layers {
  const paint = elements.map((el, i) => {
    const own = parseRgba(el.backgroundColor);
    const painted = own !== null && own.alpha > 0 ? own : null;
    if (el.parent !== null || el.tag !== "html") return painted;
    if (painted !== null) return composite(painted, WHITE);
    const body = elements.find((child) => child.parent === i && child.tag === "body");
    const bodyColor = body === undefined ? null : parseRgba(body.backgroundColor);
    return bodyColor !== null && bodyColor.alpha > 0 ? composite(bodyColor, WHITE) : WHITE;
  });

  const backdrop: Rgba[] = [];
  elements.forEach((el, i) => {
    const below = el.parent === null ? WHITE : backdrop[el.parent];
    const color = paint[i];
    backdrop.push(color === null ? below : composite(color, below));
  });

  // Each painting element hides its area of the closest painting ancestor.
  const paints = elements.map((el, i) => paint[i] !== null || el.backgroundImage !== "none");
  const exposed = elements.map((el, i) => (paints[i] ? el.width * el.height : 0));
  elements.forEach((el, i) => {
    if (!paints[i]) return;
    let ancestor = el.parent;
    while (ancestor !== null && !paints[ancestor]) ancestor = elements[ancestor].parent;
    if (ancestor !== null) exposed[ancestor] -= el.width * el.height;
  });

  return { paint, backdrop, exposed: exposed.map((area) => Math.max(0, area)) };
}
