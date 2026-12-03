import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findBaseUnit, spacingOf } from '../src/spacing.ts'
import { useElements } from './helpers/elements.ts'

const elementsOf = useElements()

async function spacing(body: string) {
  return spacingOf(await elementsOf(body))
}

const values = (...pxs: number[]) => pxs.map((px) => ({ px, count: 1 }))

test('findBaseUnit picks the largest unit that explains at least 80%', () => {
  assert.deepEqual(findBaseUnit(values(8, 16, 24)), { base: 8, share: 1 })
  assert.deepEqual(findBaseUnit(values(4, 8, 12, 20)), { base: 4, share: 1 })
  // 8 explains 4 of 5 values: exactly 80%.
  assert.deepEqual(findBaseUnit(values(8, 16, 24, 32, 13)), { base: 8, share: 0.8 })
})

test('findBaseUnit weighs values by count', () => {
  assert.deepEqual(
    findBaseUnit([
      { px: 16, count: 9 },
      { px: 12, count: 1 },
    ]),
    { base: 8, share: 0.9 },
  )
})

test('findBaseUnit gives null when no unit reaches 80%', () => {
  assert.deepEqual(findBaseUnit(values(3, 7, 9, 11, 13)), { base: null, share: 0 })
  assert.deepEqual(findBaseUnit([]), { base: null, share: 0 })
})

test('collects padding and margin > 0, once per element and value', async () => {
  const result = await spacing(
    '<div style="width: 10px; height: 10px; padding: 16px; margin: 0 0 8px -4px"></div>',
  )
  assert.deepEqual(result.scale, [
    { px: 8, count: 1 },
    { px: 16, count: 1 },
  ])
})

test('gap counts only on flex and grid containers', async () => {
  const result = await spacing(
    '<div style="display: flex; gap: 24px"><span>a</span></div>' +
      '<div style="display: block; gap: 40px">b</div>',
  )
  assert.deepEqual(result.scale, [{ px: 24, count: 1 }])
})

test('values that are not multiples of the base are reported apart', async () => {
  const pad = (px: number) => `<div style="padding: ${px}px">x</div>`
  const result = await spacing(pad(8) + pad(16) + pad(16) + pad(24) + pad(13))
  assert.equal(result.base, 8)
  assert.deepEqual(result.scale.map((v) => v.px), [8, 16, 24])
  assert.deepEqual(result.offScale, [{ px: 13, count: 1 }])
})
