import { countColors } from "./calculateColors.ts";
import type { PageElement } from "./readElements.ts";

// Every visible element counts with its background color.
export function backgroundsOf(elements: PageElement[]) {
  return countColors(elements.map((el) => [el.backgroundColor]));
}
