import { test } from 'node:test'
import assert from 'node:assert/strict'
import { iconColorsOf } from '../src/iconColors.ts'
import { counted } from './helpers/colors.ts'
import { useElements } from './helpers/elements.ts'

const elementsOf = useElements()
const count = async (body: string) => counted(iconColorsOf)(await elementsOf(body))

test('fill and stroke of SVG shapes; none and gradients are skipped', async () => {
  const result = await count(
    '<svg width="20" height="20"><defs><linearGradient id="g"><stop offset="0" stop-color="red"/></linearGradient></defs>' +
      '<path d="M0 0h20v20z" fill="rgb(255, 0, 0)" stroke="rgb(0, 0, 255)"/>' +
      '<circle cx="5" cy="5" r="3" fill="rgb(255, 0, 0)" stroke="none"/>' +
      '<rect width="5" height="5" fill="url(#g)"/></svg>',
  )
  assert.deepEqual(result, [
    { hex: '#ff0000', count: 2 },
    { hex: '#0000ff', count: 1 },
  ])
})

test('currentColor gives the text color; HTML elements have no icon color', async () => {
  const result = await count(
    '<p style="color: rgb(0, 128, 0)">text <svg width="10" height="10"><path d="M0 0h10v10z" fill="currentColor"/></svg></p>',
  )
  assert.deepEqual(result, [{ hex: '#008000', count: 1 }])
})

test('a semi-transparent fill is composed on the background behind the icon', async () => {
  const result = await count('<svg width="10" height="10"><path d="M0 0h10v10z" fill="rgba(0, 0, 0, 0.5)"/></svg>')
  assert.deepEqual(result, [{ hex: '#808080', count: 1 }])
})
