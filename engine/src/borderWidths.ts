import { countLengths, parsePx } from "./countLengths.ts";
import type { PageElement } from "./readElements.ts";

// Same rule as border colors: a side counts only if it is drawn (thickness > 0).
export function borderWidthsOf(elements: PageElement[]) {
  return countLengths(
    elements.map((el) =>
      el.borderWidths
        .map(parsePx)
        .filter((px): px is number => px !== null && px > 0),
    ),
  );
}
