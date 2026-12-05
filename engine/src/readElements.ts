import type { Page } from "playwright";

/**
 * One visible element, as the browser computes it. Values are strings exactly as
 * getComputedStyle gives them: parsing happens in Node, in the function of each property.
 */
export interface PageElement {
  width: number;
  height: number;
  /** Lowercase tag name: "p", "h1", "span". */
  tag: string;
  /** Index in this list of the closest visible ancestor; null for the root. Ancestors come first. */
  parent: number | null;
  /** A short example selector: "button#buy", "a.nav-link.active", "p". Names only, never text. */
  selector: string;
  /** Inside a link, a button or another control: where a brand color usually shows. */
  interactive: boolean;
  /** Level (1-6) of the closest h1-h6 among the element and its ancestors: a <span> inside an <h2> is 2. */
  heading: number | null;
  /** Inside pre, code, kbd or samp: code, not prose. */
  code: boolean;
  /** The element has a text node of its own (not only inside its children). */
  hasOwnText: boolean;
  /** Characters of the element's own text, trimmed. Only the number: the text itself is not kept. */
  textLength: number;
  display: string;
  color: string;
  backgroundColor: string;
  /** The computed background-image when it has a gradient, otherwise "none" (images are not read). */
  backgroundImage: string;
  /** Sides in order: top, right, bottom, left. */
  borderColors: string[];
  borderWidths: string[];
  /** fill and stroke of SVG shapes, text and <use>; "" for every other element. */
  fill: string;
  stroke: string;
  /** ::before and ::after that the page draws. */
  pseudos: PseudoElement[];
  /** Corners in order: top-left, top-right, bottom-right, bottom-left. */
  radii: string[];
  boxShadow: string;
  /** Sides in order: top, right, bottom, left. */
  paddings: string[];
  margins: string[];
  rowGap: string;
  columnGap: string;
  /** The declared stack, as computed: "Inter, sans-serif". */
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  /** "24px" or "normal". */
  lineHeight: string;
  /** "-0.5px" or "normal". */
  letterSpacing: string;
}

/** The colors of a ::before or ::after (content not none, display not none). */
export interface PseudoElement {
  which: "before" | "after";
  /** content is a non-empty string (also an icon font glyph): its color is drawn. */
  hasText: boolean;
  /** Characters of that string. */
  textLength: number;
  /** "12px", or "auto" when the browser does not give a size. */
  width: string;
  height: string;
  color: string;
  backgroundColor: string;
  backgroundImage: string;
  borderColors: string[];
  borderWidths: string[];
}

/**
 * The single read of the page: every property (colors, shape, depth, space) is computed from
 * this list, without going back to the browser. Only visible elements (width and height > 0).
 */
export async function readElements(page: Page): Promise<PageElement[]> {
  return page.evaluate(() => {
    const sides = ["top", "right", "bottom", "left"];
    const corners = ["top-left", "top-right", "bottom-right", "bottom-left"];
    const INTERACTIVE =
      'a[href], button, [role="button"], [role="link"], input[type="submit"], input[type="button"], summary';
    const NAME = /^[A-Za-z_-][\w-]*$/;

    // Rule shared by every property: the element must be visible.
    const visible = [...document.querySelectorAll("*")]
      .map((el) => ({ el, rect: el.getBoundingClientRect() }))
      .filter(({ rect }) => rect.width > 0 && rect.height > 0);
    const indexOf = new Map(visible.map(({ el }, i) => [el, i]));

    const gradientOf = (value: string) => (value.includes("gradient") ? value : "none");

    function selectorOf(el: Element): string {
      const tag = el.tagName.toLowerCase();
      if (el.id && NAME.test(el.id)) return `${tag}#${el.id}`.slice(0, 60);
      // Utility classes with ":" or "/" (hover:bg-x, w-1/2) are skipped: they would need escaping.
      const classes = [...el.classList].filter((c) => NAME.test(c)).slice(0, 2);
      return (tag + classes.map((c) => `.${c}`).join("")).slice(0, 60);
    }

    function pseudosOf(el: Element) {
      return (["before", "after"] as const).flatMap((which) => {
        const style = getComputedStyle(el, `::${which}`);
        const content = style.content;
        if (content === "none" || content === "normal" || style.display === "none") return [];
        const get = (name: string) => style.getPropertyValue(name);
        // A string is serialized with quotes: '"→"'. counter(), url(), attr() are not text we can measure.
        const text = /^".*"$/.test(content) ? content.slice(1, -1) : "";
        return [{
          which,
          hasText: text.trim() !== "",
          textLength: text.trim().length,
          width: style.width,
          height: style.height,
          color: style.color,
          backgroundColor: style.backgroundColor,
          backgroundImage: gradientOf(style.backgroundImage),
          borderColors: sides.map((s) => get(`border-${s}-color`)),
          borderWidths: sides.map((s) => get(`border-${s}-width`)),
        }];
      });
    }

    return visible.map(({ el, rect }) => {
      const style = getComputedStyle(el);
      const get = (name: string) => style.getPropertyValue(name);
      const ownText = [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => (n.textContent ?? "").trim())
        .join("");
      const heading = el.closest("h1, h2, h3, h4, h5, h6");
      let ancestor = el.parentElement;
      while (ancestor !== null && !indexOf.has(ancestor)) ancestor = ancestor.parentElement;
      // Every element has fill: black by default; only these draw with it.
      const drawsSvg =
        el instanceof SVGGeometryElement || el instanceof SVGTextContentElement || el instanceof SVGUseElement;
      return {
        width: rect.width,
        height: rect.height,
        tag: el.tagName.toLowerCase(),
        parent: ancestor === null ? null : indexOf.get(ancestor)!,
        selector: selectorOf(el),
        interactive: el.closest(INTERACTIVE) !== null,
        heading: heading ? Number(heading.tagName[1]) : null,
        code: el.closest("pre, code, kbd, samp") !== null,
        hasOwnText: ownText !== "",
        textLength: ownText.length,
        display: style.display,
        color: style.color,
        backgroundColor: style.backgroundColor,
        backgroundImage: gradientOf(style.backgroundImage),
        borderColors: sides.map((s) => get(`border-${s}-color`)),
        borderWidths: sides.map((s) => get(`border-${s}-width`)),
        fill: drawsSvg ? style.fill : "",
        stroke: drawsSvg ? style.stroke : "",
        pseudos: pseudosOf(el),
        radii: corners.map((c) => get(`border-${c}-radius`)),
        boxShadow: style.boxShadow,
        paddings: sides.map((s) => get(`padding-${s}`)),
        margins: sides.map((s) => get(`margin-${s}`)),
        rowGap: style.rowGap,
        columnGap: style.columnGap,
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        lineHeight: style.lineHeight,
        letterSpacing: style.letterSpacing,
      };
    });
  });
}
