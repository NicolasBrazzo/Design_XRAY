import { test } from 'node:test'
import assert from 'node:assert/strict'
import { countLengths, parsePx } from '../src/countLengths.ts'

// Pure functions: no browser needed.

test('parsePx reads px lengths and rounds them to 2 decimals', () => {
  assert.equal(parsePx('16px'), 16)
  assert.equal(parsePx('0.666667px'), 0.67)
  assert.equal(parsePx('normal'), null)
  assert.equal(parsePx('50%'), null)
})

test('counts one entry per element and value, most used first', () => {
  assert.deepEqual(countLengths([[8], [16], [16]]), [
    { px: 16, count: 2 },
    { px: 8, count: 1 },
  ])
})

test('the same value on several sides of one element counts once', () => {
  assert.deepEqual(countLengths([[16, 16, 16, 16]]), [{ px: 16, count: 1 }])
})

test('values equal after rounding share an entry', () => {
  assert.deepEqual(countLengths([[12.001], [12]]), [{ px: 12, count: 2 }])
})

test('ties on count are ordered by size, not by input order', () => {
  assert.deepEqual(
    countLengths([[24], [8], [16]]).map((entry) => entry.px),
    [8, 16, 24],
  )
})

test('no elements give an empty list', () => {
  assert.deepEqual(countLengths([]), [])
  assert.deepEqual(countLengths([[], []]), [])
})
