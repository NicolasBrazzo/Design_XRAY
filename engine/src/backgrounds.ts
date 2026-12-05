import { colorsIn, composite, rgbaToHex, WHITE } from "./color.ts";
import { found, usesOf, type ColorUse, type Found, type Layers } from "./colorUses.ts";
import type { PageElement } from "./readElements.ts";

// Every visible element counts with the background it paints: background-color, the color stops
// of a gradient, and the backgrounds of its ::before and ::after.
//
// - Semi-transparent colors are composed on what is behind them (layers): rgba(0, 0, 0, 0.1)
//   on white is a light gray.
// - Area: the element's visible background goes to its background-color, or to the stops of
//   its gradient (equal parts), which paints over it. Pseudo-elements have no area.
export function backgroundsOf(elements: PageElement[], layers: Layers): ColorUse[] {
  return elements.flatMap((el, i) => {
    const below = el.parent === null ? WHITE : layers.backdrop[el.parent];
    const stops = found(colorsIn(el.backgroundImage), layers.backdrop[i]);
    const stopArea = layers.exposed[i] / Math.max(1, stops.length);
    const colors: Found[] = stops.map((stop) => ({ ...stop, area: stopArea }));

    const paint = layers.paint[i];
    if (paint !== null) {
      colors.unshift({
        hex: rgbaToHex(composite(paint, below)),
        translucent: paint.alpha < 1,
        area: stops.length > 0 ? 0 : layers.exposed[i],
      });
    }

    for (const pseudo of el.pseudos) {
      // A pseudo-element with no size and no text draws nothing ("content: ''" left inline).
      const drawn = pseudo.hasText || (parseFloat(pseudo.width) > 0 && parseFloat(pseudo.height) > 0);
      if (!drawn) continue;
      const extra = { pseudo: pseudo.which };
      colors.push(...found([pseudo.backgroundColor], layers.backdrop[i], extra));
      colors.push(...found(colorsIn(pseudo.backgroundImage), layers.backdrop[i], extra));
    }

    return usesOf(i, el, "background", colors);
  });
}
