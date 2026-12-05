import { layersOf } from '../../src/backdrops.ts'
import type { ColorUse, Layers } from '../../src/colorUses.ts'
import type { PageElement } from '../../src/readElements.ts'

/**
 * Runs the rule of one source on a synthetic page and counts its uses per color, most used
 * first, ties by hex: the shape the old per-source counts had, easy to compare.
 * The canvas (<html>, white when the page sets nothing) is left out: every page has it.
 */
export function counted(rule: (elements: PageElement[], layers: Layers) => ColorUse[]) {
  return (elements: PageElement[]) => {
    const counts = new Map<string, number>()
    for (const use of rule(elements, layersOf(elements))) {
      if (use.selector === 'html') continue
      counts.set(use.hex, (counts.get(use.hex) ?? 0) + 1)
    }
    return [...counts]
      .map(([hex, count]) => ({ hex, count }))
      .sort((a, b) => b.count - a.count || a.hex.localeCompare(b.hex))
  }
}

/** The uses themselves, without the canvas. */
export function usesWith(rule: (elements: PageElement[], layers: Layers) => ColorUse[]) {
  return (elements: PageElement[]) => rule(elements, layersOf(elements)).filter((use) => use.selector !== 'html')
}
