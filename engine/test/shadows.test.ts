import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseBoxShadow, shadowsOf } from '../src/shadows.ts'
import { useElements } from './helpers/elements.ts'

const elementsOf = useElements()

async function shadows(body: string) {
  return shadowsOf(await elementsOf(body))
}

function box(shadow: string) {
  return `<div style="width: 10px; height: 10px; box-shadow: ${shadow}"></div>`
}

test('parseBoxShadow splits multiple shadows and reads each part', () => {
  assert.deepEqual(
    parseBoxShadow('rgba(0, 0, 0, 0.1) 0px 1px 3px 0px, lab(0 0 0 / 0.2) 0px 4px 6px -1px inset'),
    [
      { color: 'rgba(0, 0, 0, 0.1)', x: 0, y: 1, blur: 3, spread: 0, inset: false },
      { color: 'lab(0 0 0 / 0.2)', x: 0, y: 4, blur: 6, spread: -1, inset: true },
    ],
  )
})

test('parseBoxShadow drops layers that draw nothing (the Tailwind v3 case)', () => {
  assert.deepEqual(
    parseBoxShadow('rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgb(0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0.1) 0px 1px 3px 0px'),
    [{ color: 'rgba(0, 0, 0, 0.1)', x: 0, y: 1, blur: 3, spread: 0, inset: false }],
  )
  assert.deepEqual(parseBoxShadow('none'), [])
})

test('an element counts once with all its layers together', async () => {
  const result = await shadows(
    box('0 1px 3px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06)') +
      box('0 1px 3px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06)'),
  )
  assert.equal(result.levels.length, 1)
  const [shadow] = result.levels[0].shadows
  assert.equal(shadow.count, 2)
  assert.equal(shadow.layers.length, 2)
  assert.equal(shadow.kind, 'drop')
  assert.equal(shadow.depth, 4)
})

test('ring and inset shadows stay out of the depth levels', async () => {
  const result = await shadows(box('0 0 0 2px rgb(0, 0, 255)') + box('inset 0 2px 4px rgba(0, 0, 0, 0.2)'))
  assert.deepEqual(result.levels, [])
  assert.deepEqual(
    result.other.map((s) => s.kind),
    ['ring', 'inset'],
  )
})

test('an inset shadow with only spread is a ring (Tailwind inset-ring)', async () => {
  const result = await shadows(box('inset 0 0 0 1px rgba(0, 0, 0, 0.1)'))
  assert.deepEqual(
    result.other.map((s) => s.kind),
    ['ring'],
  )
})

test('similar depths share a level, distant ones start a new one', async () => {
  const result = await shadows(
    box('0 1px 2px rgba(0, 0, 0, 0.1)') + // depth 3
      box('0 1px 3px rgba(0, 0, 0, 0.1)') + // depth 4: same level as 3
      box('0 4px 6px rgba(0, 0, 0, 0.1)') + // depth 10
      box('0 4px 6px rgba(0, 0, 0, 0.1)') +
      box('0 20px 25px rgba(0, 0, 0, 0.1)'), // depth 45
  )
  assert.deepEqual(
    result.levels.map((level) => [level.level, level.count, level.shadows.map((s) => s.depth)]),
    [
      [1, 2, [3, 4]],
      [2, 2, [10]],
      [3, 1, [45]],
    ],
  )
})

test('a page without shadows gives no levels', async () => {
  assert.deepEqual(await shadows('<p>hello</p>'), { levels: [], other: [] })
})
