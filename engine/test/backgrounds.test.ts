import { test } from 'node:test'
import assert from 'node:assert/strict'
import { backgroundsOf } from '../src/backgrounds.ts'
import { layersOf } from '../src/backdrops.ts'
import { counted, usesWith } from './helpers/colors.ts'
import { useElements } from './helpers/elements.ts'

// Synthetic pages with known colors: no internet, same answer every time.

const elementsOf = useElements()
const count = async (body: string) => counted(backgroundsOf)(await elementsOf(body))
const uses = async (body: string) => usesWith(backgroundsOf)(await elementsOf(body))

// A visible 10x10 box with the given background.
function box(background: string, extra = '') {
  return `<div style="width: 10px; height: 10px; background: ${background}; ${extra}"></div>`
}

test('counts visible colors, skipping transparent and display:none', async () => {
  const result = await count(
    box('rgb(255, 0, 0)') +
      box('rgb(255, 0, 0)') +
      box('rgb(255, 0, 0)') +
      box('rgb(0, 0, 255)') +
      box('rgb(0, 0, 255)') +
      box('transparent') +
      box('rgb(0, 128, 0)', 'display: none'),
  )
  assert.deepEqual(result, [
    { hex: '#ff0000', count: 3 },
    { hex: '#0000ff', count: 2 },
  ])
})

test('skips elements with zero width or height', async () => {
  const result = await count(
    box('rgb(255, 0, 0)') +
      '<div style="width: 0; height: 10px; background: rgb(0, 128, 0)"></div>' +
      '<div style="width: 10px; height: 0; background: rgb(0, 128, 0)"></div>',
  )
  assert.deepEqual(result, [{ hex: '#ff0000', count: 1 }])
})

test('a semi-transparent background is composed on the one behind it', async () => {
  // Black at 50% on the white canvas, and on a red box.
  const result = await count(
    box('rgba(0, 0, 0, 0.5)') +
      `<div style="width: 20px; height: 20px; background: rgb(255, 0, 0)">${box('rgba(0, 0, 0, 0.5)')}</div>`,
  )
  assert.deepEqual(result, [
    { hex: '#800000', count: 1 },
    { hex: '#808080', count: 1 },
    { hex: '#ff0000', count: 1 },
  ])
  assert.ok((await uses(box('rgba(0, 0, 0, 0.5)')))[0].translucent)
})

test('the stops of a gradient are backgrounds, and share its area', async () => {
  const result = await uses(box('linear-gradient(rgb(255, 0, 0), rgb(0, 0, 255))'))
  assert.deepEqual(
    result.map(({ hex, area }) => [hex, area]),
    [['#ff0000', 50], ['#0000ff', 50]],
  )
})

test('area: what a child with its own background covers is not the parent\'s', async () => {
  const result = await uses(
    '<div style="width: 100px; height: 10px; background: rgb(255, 0, 0)">' +
      '<div style="width: 40px; height: 10px; background: rgb(0, 0, 255)"></div></div>',
  )
  assert.deepEqual(
    result.map(({ hex, area }) => [hex, area]),
    [['#ff0000', 600], ['#0000ff', 400]],
  )
})

test('the canvas is white when the page sets no background, or takes the body\'s', async () => {
  const canvas = async (body: string) => {
    const elements = await elementsOf(body)
    return backgroundsOf(elements, layersOf(elements)).find((use) => use.selector === 'html')?.hex
  }
  assert.equal(await canvas('<p>hello</p>'), '#ffffff')
  assert.equal(await canvas('<style>body { background: rgb(0, 0, 255) }</style><p>hello</p>'), '#0000ff')
})

test('backgrounds of ::before and ::after count when they are drawn', async () => {
  const result = await uses(
    '<style>.a::after { content: ""; display: block; width: 5px; height: 5px; background: rgb(0, 128, 0) }' +
      '.b::before { content: ""; background: rgb(255, 0, 0) }</style>' +
      '<div class="a">x</div><span class="b">y</span>',
  )
  assert.deepEqual(
    result.map(({ hex, selector }) => [hex, selector]),
    [['#008000', 'div.a::after']],
  )
})

test('a page with no colored elements gives an empty list', async () => {
  assert.deepEqual(await count('<p>hello</p>'), [])
})
