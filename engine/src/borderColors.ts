import { countColors } from "./calculateColors.ts";
import type { PageElement } from "./readElements.ts";

// Rule: a side counts only if it is drawn (thickness > 0; border-style none gives 0).
export function borderColorsOf(elements: PageElement[]) {
  return countColors(
    elements.map((el) =>
      el.borderColors.filter((_, side) => parseFloat(el.borderWidths[side]) > 0),
    ),
  );
}
