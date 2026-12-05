import { layersOf, type Layers } from "./backdrops.ts";
import { composite, parseRgba, solidOn, type Rgba } from "./color.ts";
import type { PageElement, PseudoElement } from "./readElements.ts";
import { backgroundsOf } from "./backgrounds.ts";
import { textColorsOf } from "./textColors.ts";
import { borderColorsOf } from "./borderColors.ts";
import { iconColorsOf } from "./iconColors.ts";

export type ColorSource = "background" | "text" | "border" | "icon";

/** One color drawn by one element (with its ::before and ::after) for one source. */
export type ColorUse = {
  hex: string;
  source: ColorSource;
  /** Index in the element list. */
  element: number;
  /** The element's example selector; "::before" is added when only the pseudo-element draws it. */
  selector: string;
  /** It came from a semi-transparent color, composed on the background behind it. */
  translucent: boolean;
  /** Backgrounds: px² left visible. 0 for the other sources. */
  area: number;
  /** Text: characters drawn in this color. 0 for the other sources. */
  characters: number;
};

/** A color found on an element, before the rule "one use per element per color". */
export type Found = {
  hex: string;
  translucent: boolean;
  area?: number;
  characters?: number;
  pseudo?: PseudoElement["which"];
};

/** Every color of the page, from the four sources, with semi-transparent ones composed. Pure. */
export function colorUsesOf(elements: PageElement[]): ColorUse[] {
  const layers = layersOf(elements);
  return [
    ...backgroundsOf(elements, layers),
    ...textColorsOf(elements, layers),
    ...borderColorsOf(elements, layers),
    ...iconColorsOf(elements, layers),
  ];
}

/**
 * One use per distinct color: a uniform border is one border color, not four, and a color
 * both on the element and on its ::before counts once. Areas and characters add up.
 */
export function usesOf(element: number, el: PageElement, source: ColorSource, found: Found[]): ColorUse[] {
  const byHex = new Map<string, ColorUse>();
  for (const { hex, translucent, area = 0, characters = 0, pseudo } of found) {
    const use = byHex.get(hex);
    if (use === undefined) {
      const selector = pseudo === undefined ? el.selector : `${el.selector}::${pseudo}`;
      byHex.set(hex, { hex, source, element, selector, translucent, area, characters });
    } else {
      if (pseudo === undefined) use.selector = el.selector;
      use.translucent ||= translucent;
      use.area += area;
      use.characters += characters;
    }
  }
  return [...byHex.values()];
}

/** The colors of a value, as they appear on the backdrop, ready for usesOf. */
export function found(colors: string[], backdrop: Rgba, extra: Omit<Found, "hex" | "translucent"> = {}): Found[] {
  return colors.flatMap((color) => {
    const solid = solidOn(color, backdrop);
    return solid === null ? [] : [{ ...solid, ...extra }];
  });
}

/** What shows behind the content of a ::before or ::after: its own background on the host's backdrop. */
export function pseudoBackdrop(pseudo: PseudoElement, hostBackdrop: Rgba): Rgba {
  const own = parseRgba(pseudo.backgroundColor);
  return own !== null && own.alpha > 0 ? composite(own, hostBackdrop) : hostBackdrop;
}

/** Sides with a thickness > 0 (border-style none gives 0). */
export function drawnSides(colors: string[], widths: string[]): string[] {
  return colors.filter((_, side) => parseFloat(widths[side]) > 0);
}

export type { Layers };
