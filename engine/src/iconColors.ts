import { found, usesOf, type ColorUse, type Layers } from "./colorUses.ts";
import type { PageElement } from "./readElements.ts";

// SVG shapes, text and <use>: fill and stroke. "none" and gradients (url(#id)) are not colors
// and are skipped; semi-transparent ones are composed on the background behind the icon.
export function iconColorsOf(elements: PageElement[], layers: Layers): ColorUse[] {
  return elements.flatMap((el, i) =>
    el.fill === "" && el.stroke === ""
      ? []
      : usesOf(i, el, "icon", found([el.fill, el.stroke], layers.backdrop[i])),
  );
}
