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
const hexes = (colors: { hex: string }[]) => colors.map((c) => c.hex)

test('the saved raw.json has the current format', () => {
  assert.equal(raw.meta.formatVersion, RAW_FORMAT_VERSION)
})

test('backgrounds include oklch and oklab colors, not the semi-transparent one', () => {
  assert.deepEqual(hexes(report.backgrounds), ['#0000ff', '#ff0000', '#ffffff'])
})

test('text colors include lab', () => {
  assert.deepEqual(hexes(report.textColors), ['#000000', '#171717'])
})

test('border colors include oklch', () => {
  assert.deepEqual(hexes(report.borderColors), ['#4ba3f7'])
})

test('variables in oklch and lab name the colors that hold their value', () => {
  assert.deepEqual(report.backgrounds.find((c) => c.hex === '#ff0000')?.names, ['--brand'])
  assert.deepEqual(report.textColors.find((c) => c.hex === '#171717')?.names, ['--ink'])
})

test('breakpoints come from the saved @media conditions', () => {
  assert.deepEqual(report.breakpoints, [{ px: 768, queries: ['min'], count: 1 }])
})

test('same raw.json, same report', () => {
  assert.deepEqual(reportFromRaw(structuredClone(raw)), report)
})
