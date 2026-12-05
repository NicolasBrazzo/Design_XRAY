import { test } from 'node:test'
import assert from 'node:assert/strict'
import { textColorsOf } from '../src/textColors.ts'
import { counted, usesWith } from './helpers/colors.ts'
import { useElements } from './helpers/elements.ts'

// Synthetic pages with known colors: no internet, same answer every time.

const elementsOf = useElements()
const count = async (body: string) => counted(textColorsOf)(await elementsOf(body))
const uses = async (body: string) => usesWith(textColorsOf)(await elementsOf(body))

// A visible block with its own text and the given text color.
function text(color: string, extra = '') {
  return `<div style="color: ${color}; ${extra}">hello</div>`
}

test('counts colors of elements with their own text', async () => {
  const result = await count(
    text('rgb(255, 0, 0)') +
      text('rgb(255, 0, 0)') +
      text('rgb(255, 0, 0)') +
      text('rgb(0, 0, 255)') +
      text('rgb(0, 0, 255)'),
  )
  assert.deepEqual(result, [
    { hex: '#ff0000', count: 3 },
    { hex: '#0000ff', count: 2 },
  ])
})

test('a container without its own text is not counted (inherited color)', async () => {
  // The outer div has a computed color (green) but shows no text itself.
  const result = await count(`<div style="color: rgb(0, 128, 0)">${text('rgb(255, 0, 0)')}</div>`)
  assert.deepEqual(result, [{ hex: '#ff0000', count: 1 }])
})

test('an element with text and a child element counts for its own text only', async () => {
  // "hello" belongs to the div (red); "inner" belongs to the span (blue).
  const result = await count(
    '<div style="color: rgb(255, 0, 0)">hello<span style="color: rgb(0, 0, 255)">inner</span></div>',
  )
  assert.deepEqual(
    result.map((entry) => entry.hex),
    ['#0000ff', '#ff0000'],
  )
})

test('skips text in display:none and in zero-size elements', async () => {
  const result = await count(
    text('rgb(255, 0, 0)') +
      text('rgb(0, 128, 0)', 'display: none') +
      text('rgb(0, 128, 0)', 'width: 0; overflow: hidden'),
  )
  assert.deepEqual(result, [{ hex: '#ff0000', count: 1 }])
})

test('semi-transparent text is composed on the background of its element', async () => {
  const result = await count(
    text('rgba(0, 0, 0, 0.5)') + text('rgba(0, 0, 0, 0.5)', 'background: rgb(0, 0, 255)'),
  )
  assert.deepEqual(result, [
    { hex: '#000080', count: 1 },
    { hex: '#808080', count: 1 },
  ])
})

test('characters are counted, also for the text of ::before', async () => {
  const result = await uses(
    '<style>.icon::before { content: "→"; color: rgb(255, 0, 0) }</style>' +
      '<p style="color: rgb(0, 0, 255)">hello</p><span class="icon"></span>',
  )
  assert.deepEqual(
    result.map(({ hex, characters, selector }) => [hex, characters, selector]),
    [['#0000ff', 5, 'p'], ['#ff0000', 1, 'span.icon::before']],
  )
})

test('a page with no text gives an empty list', async () => {
  assert.deepEqual(await count('<div style="width: 10px; height: 10px"></div>'), [])
})
