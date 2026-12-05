import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { reportFromRaw } from '../src/report.ts'
import { RAW_FORMAT_VERSION, type RawDocument } from '../src/types/raw.ts'

// A saved raw.json (test/fixtures/colors.html, captured by saveFixtures.ts): no browser here.
const raw: RawDocument = JSON.parse(
  readFileSync(path.join(import.meta.dirname, 'fixtures/colors.raw.json'), 'utf8'),
)
const report = reportFromRaw(raw)

test('the saved raw.json has the current format', () => {
  assert.equal(raw.meta.formatVersion, RAW_FORMAT_VERSION)
})

const token = (hex: string) => report.colors.tokens.find((t) => t.variants.some((v) => v.hex === hex))
const role = (name: string) => report.colors.tokens.find((t) => t.roles.includes(name as never))?.hex

test('backgrounds include oklch, oklab and the stops of a gradient', () => {
  assert.equal(token('#ff0000')?.usage.background, 2) // the --brand box and the gradient's first stop
  assert.equal(token('#0000ff')?.usage.background, 1)
  assert.equal(token('#ffc800')?.usage.background, 1)
})

test('the semi-transparent background is composed on the white behind it', () => {
  assert.equal(token('#808080')?.translucent, 1)
})

test('text in lab, border in oklch, SVG fill and ::before text are all in the palette', () => {
  assert.equal(token('#171717')?.usage.text, 1)
  assert.equal(token('#4ba3f7')?.usage.border, 1)
  assert.equal(token('#16a34a')?.usage.icon, 1)
  assert.deepEqual(token('#dc2626')?.examples, ['p.note::before'])
})

test('the two nearly identical link colors are one token', () => {
  assert.deepEqual(token('#2664e9')?.variants.map((v) => v.hex), ['#2563eb', '#2664e9'])
  assert.equal(report.colors.distinct, report.colors.tokens.length + 1)
})

test('roles: white page, black text, blue links, the framed border', () => {
  assert.deepEqual(
    ['background', 'text', 'border', 'primary'].map(role),
    ['#ffffff', '#000000', '#4ba3f7', '#2563eb'],
  )
})

test('variables in oklch and lab name the colors that hold their value', () => {
  assert.deepEqual(token('#ff0000')?.names, ['--brand'])
  assert.deepEqual(token('#171717')?.names, ['--ink'])
})

test('breakpoints come from the saved @media conditions', () => {
  assert.deepEqual(report.breakpoints, [{ px: 768, queries: ['min'], count: 1 }])
})

test('same raw.json, same report', () => {
  assert.deepEqual(reportFromRaw(structuredClone(raw)), report)
})

// test/fixtures/typography.html: a web font that never loads, Georgia for the titles, a 1.25 scale.
const typographyRaw: RawDocument = JSON.parse(
  readFileSync(path.join(import.meta.dirname, 'fixtures/typography.raw.json'), 'utf8'),
)
const { typography } = reportFromRaw(typographyRaw)

test('the saved typography raw.json has the current format', () => {
  assert.equal(typographyRaw.meta.formatVersion, RAW_FORMAT_VERSION)
})

test('fonts: Georgia for headings, the web font that did not load for the body', () => {
  assert.equal(typography.headings, 'Georgia')
  assert.equal(typography.body, 'Brand Sans')
  const brand = typography.fonts.find((f) => f.family === 'Brand Sans')!
  assert.equal(brand.source, 'fallback')
  assert.equal(brand.url, 'https://fonts.example.invalid/brand.woff2')
  assert.notEqual(brand.rendered, 'Brand Sans')
})

test('sizes form a 1.25 scale from the body size, with the variable name', () => {
  assert.deepEqual(typography.scale, { base: 16, ratio: 1.25, share: 1 })
  assert.deepEqual(
    typography.sizes.map(({ px, step }) => [px, step]),
    [[12.8, -1], [16, 0], [20, 1], [25, 2], [31.25, 3]],
  )
  assert.deepEqual(typography.sizes.find((s) => s.px === 20)?.names, ['--text-lg'])
})

test('text styles: h1, h2, h3 (a span inside it), body and caption', () => {
  assert.deepEqual(
    typography.styles.map(({ roles, family, size, weight, lineHeight }) => [roles, family, size, weight, lineHeight]),
    [
      [['h1'], 'Georgia', 31.25, 700, 36],
      [['h2'], 'Georgia', 25, 700, 32],
      [['h3'], 'Georgia', 20, 700, 28],
      [['body'], 'Brand Sans', 16, 400, 24],
      [['caption'], 'Brand Sans', 12.8, 400, null],
    ],
  )
  assert.equal(typography.styles[0].letterSpacing, -0.5)
})
