import { countColors } from "./calculateColors.ts";
import type { PageElement } from "./readElements.ts";

// Rule: the element must have its own text (because of inheritance, a wrapper without text
// would count the color of its children again).
export function textColorsOf(elements: PageElement[]) {
  return countColors(
    elements.filter((el) => el.hasOwnText).map((el) => [el.color]),
  );
}
