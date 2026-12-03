import { test } from 'node:test'
import assert from 'node:assert/strict'
import { useElements } from './helpers/elements.ts'

const elementsOf = useElements()

test('keeps only visible elements', async () => {
  const elements = await elementsOf(
    '<div id="a" style="width: 10px; height: 10px"></div>' +
      '<div style="width: 10px; height: 10px; display: none"></div>' +
      '<div style="width: 0; height: 10px"></div>',
  )
  // html, body and the first div.
  assert.equal(elements.length, 3)
})

test('reads the styles of each side and corner in order', async () => {
  const [, , box] = await elementsOf(
    '<div style="width: 10px; height: 10px; padding: 1px 2px 3px 4px; border-radius: 5px 6px 7px 8px"></div>',
  )
  assert.deepEqual(box.paddings, ['1px', '2px', '3px', '4px'])
  assert.deepEqual(box.radii, ['5px', '6px', '7px', '8px'])
})
