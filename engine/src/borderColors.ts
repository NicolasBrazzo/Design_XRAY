import { drawnSides, found, pseudoBackdrop, usesOf, type ColorUse, type Layers } from "./colorUses.ts";
import type { PageElement } from "./readElements.ts";

// Rule: a side counts only if it is drawn (thickness > 0; border-style none gives 0), also on
// ::before and ::after. Semi-transparent borders are composed on the element's background.
export function borderColorsOf(elements: PageElement[], layers: Layers): ColorUse[] {
  return elements.flatMap((el, i) => {
    const colors = found(drawnSides(el.borderColors, el.borderWidths), layers.backdrop[i]);
    for (const pseudo of el.pseudos) {
      const backdrop = pseudoBackdrop(pseudo, layers.backdrop[i]);
      colors.push(...found(drawnSides(pseudo.borderColors, pseudo.borderWidths), backdrop, { pseudo: pseudo.which }));
    }
    return usesOf(i, el, "border", colors);
  });
}
