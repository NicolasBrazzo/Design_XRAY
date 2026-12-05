import { test } from 'node:test'
import assert from 'node:assert/strict'
import { groupColors, isNeutral, paletteOf, type ColorToken } from '../src/palette.ts'
import { variableIndex, type ResolvedVariable } from '../src/tokenNames.ts'
import type { PageElement } from '../src/readElements.ts'

// Pure: elements built by hand, no browser.

const NONE = ['rgb(0, 0, 0)', 'rgb(0, 0, 0)', 'rgb(0, 0, 0)', 'rgb(0, 0, 0)']
const NO_WIDTH = ['0px', '0px', '0px', '0px']

function el(fields: Partial<PageElement>): PageElement {
  return {
    width: 100, height: 20, tag: 'div', parent: 1, selector: 'div', interactive: false, heading: null, code: false,
    hasOwnText: false, textLength: 0, display: 'block', color: 'rgb(0, 0, 0)', backgroundColor: 'rgba(0, 0, 0, 0)',
    backgroundImage: 'none', borderColors: NONE, borderWidths: NO_WIDTH, fill: '', stroke: '', pseudos: [], radii: [],
    boxShadow: 'none', paddings: [], margins: [], rowGap: 'normal', columnGap: 'normal',
    fontFamily: 'Arial', fontSize: '16px', fontWeight: '400', lineHeight: 'normal', letterSpacing: 'normal',
    ...fields,
  }
}

const text = (color: string, textLength: number, fields: Partial<PageElement> = {}) =>
  el({ tag: 'p', selector: 'p', hasOwnText: true, textLength, color, ...fields })

/**
 * A typical page: white body, two #f9fafb cards with a #e5e7eb border, dark text, gray small
 * text, blue links and a blue button, one red word that is not a link.
 */
function page(): PageElement[] {
  const border = { borderColors: Array(4).fill('rgb(229, 231, 235)'), borderWidths: Array(4).fill('1px') }
  return [
    el({ tag: 'html', selector: 'html', parent: null, width: 1000, height: 2000 }),
    el({ tag: 'body', selector: 'body', parent: 0, width: 1000, height: 2000, backgroundColor: 'rgb(255, 255, 255)' }),
    el({ selector: 'div.card', width: 400, height: 500, backgroundColor: 'rgb(249, 250, 251)', ...border }),
    el({ selector: 'div.card', width: 400, height: 500, backgroundColor: 'rgb(249, 250, 251)', ...border }),
    text('rgb(17, 24, 39)', 400, { parent: 2 }),
    text('rgb(17, 24, 39)', 400, { parent: 3 }),
    text('rgb(107, 114, 128)', 100, { parent: 2, tag: 'small', selector: 'small' }),
    ...Array.from({ length: 5 }, () => text('rgb(37, 99, 235)', 20, { tag: 'a', selector: 'a.link', interactive: true })),
    el({
      tag: 'button', selector: 'button.primary', interactive: true, hasOwnText: true, textLength: 6,
      color: 'rgb(255, 255, 255)', backgroundColor: 'rgb(37, 99, 235)',
    }),
    el({ tag: 'hr', selector: 'hr', borderColors: NONE.map(() => 'rgb(229, 231, 235)'), borderWidths: ['1px', '0px', '0px', '0px'] }),
    text('rgb(220, 38, 38)', 10, { tag: 'span', selector: 'span' }),
  ]
}

const noVariables = variableIndex([], new Map())
const byRole = (tokens: ColorToken[], role: string) => tokens.find((t) => t.roles.includes(role as never))

test('groupColors joins the near-identical blues of python.org, keeps different ones apart', () => {
  const groups = groupColors(
    ['#3776ab', '#3677a9', '#3571a3', '#2b5b84', '#2d618c', '#ffd343'].map((hex) => [hex, null] as [string, null]),
    () => false,
  )
  assert.deepEqual(
    groups.map((g) => g.map(([hex]) => hex)),
    [['#3776ab', '#3677a9', '#3571a3'], ['#2b5b84', '#2d618c'], ['#ffd343']],
  )
})

test('groupColors keeps apart the colors the rule says', () => {
  const colors = ['#f9fafb', '#f3f4f6'].map((hex) => [hex, null] as [string, null])
  assert.equal(groupColors(colors, () => false).length, 1)
  assert.equal(groupColors(colors, () => true).length, 2)
})

test('grays include tinted ones like slate; pale tints near white are not grays', () => {
  for (const gray of ['#ffffff', '#f9fafb', '#f8fafc', '#64748b', '#6b7280', '#111827']) assert.ok(isNeutral(gray), gray)
  for (const tint of ['#eff6ff', '#ecfdf5', '#fffbe9', '#2563eb']) assert.ok(!isNeutral(tint), tint)
})

test('roles of a typical page', () => {
  const { tokens } = paletteOf(page(), noVariables)
  const role = (name: string) => [byRole(tokens, name)?.hex, byRole(tokens, name)?.confidence]
  assert.deepEqual(role('background'), ['#ffffff', 'high'])
  assert.deepEqual(role('surface'), ['#f9fafb', 'high'])
  assert.deepEqual(role('text'), ['#111827', 'high'])
  assert.deepEqual(role('text-muted'), ['#6b7280', 'medium'])
  assert.deepEqual(role('border'), ['#e5e7eb', 'high'])
  assert.deepEqual(role('primary'), ['#2563eb', 'high'])
  assert.equal(byRole(tokens, 'primary')?.name, 'primary')
  assert.equal(byRole(tokens, 'primary')?.interactive, 6)
})

test('a white surface on white is kept as its own token because both cover large areas', () => {
  // #f9fafb is only 1.2 from white: without the area rule it would vanish into the background.
  const { tokens } = paletteOf(page(), noVariables)
  assert.ok(tokens.some((t) => t.hex === '#f9fafb'))
})

test('evidence: uses per source, area, characters, examples, variants', () => {
  const { tokens, distinct } = paletteOf(page(), noVariables)
  const blue = tokens.find((t) => t.hex === '#2563eb')!
  assert.deepEqual(blue.usage, { background: 1, text: 5, border: 0, icon: 0 })
  assert.deepEqual(blue.examples, ['a.link', 'button.primary'])
  assert.equal(blue.characters, 100)
  assert.deepEqual(blue.variants, [{ hex: '#2563eb', count: 6 }])
  const card = tokens.find((t) => t.hex === '#f9fafb')!
  assert.equal(card.area, 2 * 400 * 500)
  assert.equal(distinct, tokens.length)
})

test('near-identical colors become one token, with the variants as evidence', () => {
  const elements = [...page(), text('rgb(38, 100, 233)', 5, { tag: 'a', selector: 'a.other', interactive: true })]
  const { tokens, distinct } = paletteOf(elements, noVariables)
  const blue = tokens.find((t) => t.hex === '#2563eb')!
  assert.deepEqual(blue.variants.map((v) => v.hex), ['#2563eb', '#2664e9'])
  assert.equal(distinct, tokens.length + 1)
  assert.ok(blue.reasons.some((r) => r.startsWith('Groups 2 colors')))
})

test('grays form one scale: steps go from light to dark, never repeated', () => {
  const { tokens } = paletteOf(page(), noVariables)
  const grays = tokens.filter((t) => t.family === 'gray').sort((a, b) => a.step - b.step)
  assert.deepEqual(grays.map((t) => t.hex), ['#ffffff', '#f9fafb', '#e5e7eb', '#6b7280', '#111827'])
  assert.equal(new Set(grays.map((t) => t.step)).size, grays.length)
  assert.equal(tokens.find((t) => t.hex === '#dc2626')?.family, 'red')
  assert.match(tokens.find((t) => t.hex === '#dc2626')!.name, /^red-\d+$/)
})

test('without links or buttons, the most used saturated color is primary with low confidence', () => {
  const elements = page().map((e) => ({ ...e, interactive: false }))
  const primary = byRole(paletteOf(elements, noVariables).tokens, 'primary')!
  assert.deepEqual([primary.hex, primary.confidence], ['#2563eb', 'low'])
})

test('a variable whose name agrees with the role raises the confidence', () => {
  const variables: ResolvedVariable[] = [{ name: '--color-primary', color: 'rgb(37, 99, 235)', length: null, shadow: null }]
  const elements = page().map((e) => ({ ...e, interactive: false }))
  const primary = byRole(paletteOf(elements, variableIndex(variables, new Map())).tokens, 'primary')!
  assert.deepEqual(primary.names, ['--color-primary'])
  assert.equal(primary.confidence, 'medium')
  assert.ok(primary.reasons.includes("The site's own variable agrees: --color-primary"))
})

test('a semi-transparent text color is composed and counted as translucent', () => {
  const elements = [...page(), text('rgba(17, 24, 39, 0.5)', 50)]
  // #111827 at 50% on white.
  const token = paletteOf(elements, noVariables).tokens.find((t) => t.variants.some((v) => v.hex === '#888c93'))!
  assert.equal(token.translucent, 1)
})

test('same elements, same palette', () => {
  assert.deepEqual(paletteOf(page(), noVariables), paletteOf(page(), noVariables))
})
