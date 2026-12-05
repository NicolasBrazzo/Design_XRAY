import { test } from 'node:test'
import assert from 'node:assert/strict'
import { borderColorsOf as rule } from '../src/borderColors.ts'
import { counted } from './helpers/colors.ts'
import { useElements } from './helpers/elements.ts'

// Synthetic pages with known colors: no internet, same answer every time.

const elementsOf = useElements()

async function borderColorsOf(body: string) {
  return counted(rule)(await elementsOf(body))
}

// A visible 10x10 box with the given CSS border declarations.
function box(border: string) {
  return `<div style="width: 10px; height: 10px; ${border}"></div>`
}

const RED = { hex: '#ff0000' }
const BLUE = { hex: '#0000ff' }

test('a uniform border counts once, not once per side', async () => {
  const result = await borderColorsOf(box('border: 1px solid rgb(255, 0, 0)'))
  assert.deepEqual(result, [{ ...RED, count: 1 }])
})

test('a single drawn side counts, the other sides do not', async () => {
  const result = await borderColorsOf(
    box('border-bottom: 2px solid rgb(255, 0, 0)'),
  )
  assert.deepEqual(result, [{ ...RED, count: 1 }])
})

test('an element without border is not counted', async () => {
  const result = await borderColorsOf(box('background: white'))
  assert.deepEqual(result, [])
})

test('a color with border-style none is not counted (thickness is 0)', async () => {
  const result = await borderColorsOf(
    box('border: 1px none rgb(255, 0, 0)') +
      box('border: 1px solid rgb(0, 0, 255)'),
  )
  assert.deepEqual(result, [{ ...BLUE, count: 1 }])
})

test('sides with different colors give one count per distinct color', async () => {
  const result = await borderColorsOf(
    box(
      'border-top: 1px solid rgb(255, 0, 0); border-bottom: 1px solid rgb(0, 0, 255); border-left: 1px solid rgb(255, 0, 0)',
    ),
  )
  assert.deepEqual(result, [
    { ...BLUE, count: 1 },
    { ...RED, count: 1 },
  ])
})

test('a semi-transparent border is composed on the background of its element', async () => {
  const result = await borderColorsOf(
    box('border: 1px solid rgb(255, 0, 0)') +
      box('border: 1px solid rgba(0, 0, 255, 0.5)'),
  )
  assert.deepEqual(result, [{ hex: '#8080ff', count: 1 }, { ...RED, count: 1 }])
})

test('borders of ::after count, once per color for the element', async () => {
  const result = await borderColorsOf(
    '<style>.line::after { content: ""; display: block; border-top: 1px solid rgb(255, 0, 0) }</style>' +
      '<div class="line" style="border: 1px solid rgb(255, 0, 0)">x</div>',
  )
  assert.deepEqual(result, [{ ...RED, count: 1 }])
})

test('skips borders of display:none and zero-size elements', async () => {
  const result = await borderColorsOf(
    box('border: 1px solid rgb(255, 0, 0)') +
      box('border: 1px solid rgb(0, 0, 255); display: none'),
  )
  assert.deepEqual(result, [{ ...RED, count: 1 }])
})

test('counts elements per color, most used first', async () => {
  const result = await borderColorsOf(
    box('border: 1px solid rgb(255, 0, 0)') +
      box('border: 1px solid rgb(0, 0, 255)') +
      box('border: 1px solid rgb(0, 0, 255)'),
  )
  assert.deepEqual(result, [
    { ...BLUE, count: 2 },
    { ...RED, count: 1 },
  ])
})

test('ties on count are ordered by hex, not by page order', async () => {
  // Red comes first in the page, but "#0000ff" < "#ff0000".
  const result = await borderColorsOf(
    box('border: 1px solid rgb(255, 0, 0)') +
      box('border: 1px solid rgb(0, 0, 255)'),
  )
  assert.deepEqual(
    result.map((entry) => entry.hex),
    ['#0000ff', '#ff0000'],
  )
})

test('a page with no borders gives an empty list', async () => {
  const result = await borderColorsOf('<p>hello</p>')
  assert.deepEqual(result, [])
})
