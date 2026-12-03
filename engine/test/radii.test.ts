import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cornerRadius, radiiOf } from '../src/radii.ts'
import { useElements } from './helpers/elements.ts'

const elementsOf = useElements()

async function radii(body: string) {
  return radiiOf(await elementsOf(body))
}

// A visible 100x40 box with the given radius declarations.
function box(radius: string, size = 'width: 100px; height: 40px') {
  return `<div style="${size}; ${radius}"></div>`
}

test('cornerRadius converts percentages and spots full corners', () => {
  assert.equal(cornerRadius('8px', 100, 40), 8)
  assert.equal(cornerRadius('10%', 100, 40), 10)
  assert.equal(cornerRadius('10px 20px', 100, 40), 10)
  assert.equal(cornerRadius('20px', 100, 40), 'full')
  assert.equal(cornerRadius('9999px', 100, 40), 'full')
  assert.equal(cornerRadius('0px', 100, 40), null)
})

test('a uniform radius counts once, not once per corner', async () => {
  assert.deepEqual(await radii(box('border-radius: 8px')), [
    { value: 8, count: 1, level: 'sm' },
  ])
})

test('different corners give one count per distinct radius', async () => {
  assert.deepEqual(
    (await radii(box('border-radius: 8px 8px 0 0'))).map((r) => r.value),
    [8],
  )
})

test('50% on a square and 9999px on a pill are both full', async () => {
  const result = await radii(
    box('border-radius: 50%', 'width: 40px; height: 40px') +
      box('border-radius: 9999px'),
  )
  assert.deepEqual(result, [{ value: 'full', count: 2, level: 'full' }])
})

test('the three most used values become sm, md, lg by size', async () => {
  const result = await radii(
    box('border-radius: 12px') +
      box('border-radius: 12px') +
      box('border-radius: 4px') +
      box('border-radius: 4px') +
      box('border-radius: 8px') +
      box('border-radius: 8px') +
      box('border-radius: 8px') +
      box('border-radius: 2px'),
  )
  assert.deepEqual(result, [
    { value: 8, count: 3, level: 'md' },
    { value: 4, count: 2, level: 'sm' },
    { value: 12, count: 2, level: 'lg' },
    { value: 2, count: 1, level: null },
  ])
})

test('a page without rounded corners gives an empty list', async () => {
  assert.deepEqual(await radii('<p>hello</p>'), [])
})
