import { found, pseudoBackdrop, usesOf, type ColorUse, type Layers } from "./colorUses.ts";
import type { PageElement } from "./readElements.ts";

// Rule: the element must have its own text (because of inheritance, a wrapper without text
// would count the color of its children again). The text of a ::before or ::after counts too
// (also icon fonts). Semi-transparent text is composed on the background behind it.
export function textColorsOf(elements: PageElement[], layers: Layers): ColorUse[] {
  return elements.flatMap((el, i) => {
    const colors = el.hasOwnText ? found([el.color], layers.backdrop[i], { characters: el.textLength }) : [];
    for (const pseudo of el.pseudos) {
      if (!pseudo.hasText) continue;
      const backdrop = pseudoBackdrop(pseudo, layers.backdrop[i]);
      colors.push(...found([pseudo.color], backdrop, { characters: pseudo.textLength, pseudo: pseudo.which }));
    }
    return usesOf(i, el, "text", colors);
  });
}
