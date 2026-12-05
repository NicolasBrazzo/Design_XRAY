import { test } from 'node:test'
import assert from 'node:assert/strict'
import { colorToHex } from '../src/color.ts'

// Pure function: no browser, no network.

test('converts a normal rgb color', () => {
  assert.equal(colorToHex('rgb(47, 108, 229)'), '#2f6ce5')
})

test('pads single-digit channels with a leading zero', () => {
  assert.equal(colorToHex('rgb(9, 9, 11)'), '#09090b')
})

test('black and white', () => {
  assert.equal(colorToHex('rgb(0, 0, 0)'), '#000000')
  assert.equal(colorToHex('rgb(255, 255, 255)'), '#ffffff')
})

test('rgba with alpha 1 behaves like rgb', () => {
  assert.equal(colorToHex('rgba(8, 15, 29, 1)'), '#080f1d')
})

test('modern formats are converted: oklch, oklab, lab', () => {
  assert.equal(colorToHex('oklch(0.628 0.2577 29.23)'), '#ff0000')
  assert.equal(colorToHex('oklch(62.8% 0.2577 29.23)'), '#ff0000')
  assert.equal(colorToHex('oklab(0.452 -0.0325 -0.3115)'), '#0000ff')
  assert.equal(colorToHex('lab(7.78 0 0)'), '#171717')
})

test('colors outside sRGB are brought inside, keeping the hue', () => {
  const hex = colorToHex('color(display-p3 1 0 0)')
  assert.match(hex ?? '', /^#ff[0-2][0-9a-f][0-2][0-9a-f]$/)
})

test('alpha 0 and partial alpha are discarded (declared limit)', () => {
  assert.equal(colorToHex('rgba(0, 0, 0, 0)'), null)
  assert.equal(colorToHex('rgba(8, 15, 29, 0.92)'), null)
  assert.equal(colorToHex('oklab(1 0 5.96046e-8 / 0.04)'), null)
})

test('values that are not colors return null', () => {
  assert.equal(colorToHex('not a color'), null)
  assert.equal(colorToHex('none'), null)
  assert.equal(colorToHex(''), null)
})
