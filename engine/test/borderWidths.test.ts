import { test } from 'node:test'
import assert from 'node:assert/strict'
import { borderWidthsOf } from '../src/borderWidths.ts'
import { useElements } from './helpers/elements.ts'

const elementsOf = useElements()

async function widths(body: string) {
  return borderWidthsOf(await elementsOf(body))
}

function box(border: string) {
  return `<div style="width: 10px; height: 10px; ${border}"></div>`
}

test('a uniform border counts once', async () => {
  assert.deepEqual(await widths(box('border: 1px solid black')), [{ px: 1, count: 1 }])
})

test('a single drawn side counts', async () => {
  assert.deepEqual(await widths(box('border-bottom: 2px solid black')), [{ px: 2, count: 1 }])
})

test('border-style none is not counted', async () => {
  assert.deepEqual(await widths(box('border: 3px none black')), [])
})

test('sides with different widths count once each', async () => {
  assert.deepEqual(
    await widths(box('border-top: 1px solid black; border-bottom: 4px solid black')),
    [
      { px: 1, count: 1 },
      { px: 4, count: 1 },
    ],
  )
})

test('counts elements per width, most used first', async () => {
  assert.deepEqual(
    await widths(
      box('border: 1px solid black') + box('border: 2px solid black') + box('border: 2px solid black'),
    ),
    [
      { px: 2, count: 2 },
      { px: 1, count: 1 },
    ],
  )
})
