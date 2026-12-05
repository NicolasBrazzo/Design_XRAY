import { test } from 'node:test'
import assert from 'node:assert/strict'
import { colorsIn, colorToHex, deltaE, solidOn, WHITE } from '../src/color.ts'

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

test('colorToHex discards alpha 0 and partial alpha (those go through solidOn)', () => {
  assert.equal(colorToHex('rgba(0, 0, 0, 0)'), null)
  assert.equal(colorToHex('rgba(8, 15, 29, 0.92)'), null)
  assert.equal(colorToHex('oklab(1 0 5.96046e-8 / 0.04)'), null)
})

test('values that are not colors return null', () => {
  assert.equal(colorToHex('not a color'), null)
  assert.equal(colorToHex('none'), null)
  assert.equal(colorToHex(''), null)
})

test('solidOn composes semi-transparent colors on the backdrop', () => {
  assert.deepEqual(solidOn('rgba(0, 0, 0, 0.1)', WHITE), { hex: '#e6e6e6', translucent: true })
  assert.deepEqual(solidOn('rgb(255, 0, 0)', WHITE), { hex: '#ff0000', translucent: false })
  assert.equal(solidOn('rgba(0, 0, 0, 0)', WHITE), null)
  assert.equal(solidOn('none', WHITE), null)
})

test('deltaE: near-identical blues of python.org are under 2.5, gray steps of Tailwind are not', () => {
  assert.ok(deltaE('#2b5b84', '#2d618c') < 2.5)
  assert.ok(deltaE('#3677a9', '#3571a3') < 2.5)
  assert.ok(deltaE('#e5e7eb', '#d1d5db') > 2.5)
  assert.ok(deltaE('#3b82f6', '#2563eb') > 2.5)
})

test('colorsIn finds the stops of a computed gradient', () => {
  assert.deepEqual(colorsIn('linear-gradient(90deg, rgb(255, 0, 0) 0%, rgba(0, 0, 255, 0.5) 100%)'), [
    'rgb(255, 0, 0)',
    'rgba(0, 0, 255, 0.5)',
  ])
  assert.deepEqual(colorsIn('none'), [])
})
