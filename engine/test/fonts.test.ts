import { test } from 'node:test'
import assert from 'node:assert/strict'
import { familiesOf, resolveStacks, serviceOf } from '../src/fonts.ts'
import type { FontFace } from '../src/cssSource.ts'
import type { RenderedFont } from '../src/readFonts.ts'

const PAGE = 'https://www.site.com/'

function face(family: string, src: string[], stylesheet: string | null = null): FontFace {
  return { family, weight: '400', style: 'normal', src, stylesheet }
}

function drawn(stack: string, familyName: string, isCustomFont: boolean): RenderedFont {
  return { stack, fonts: [{ familyName, isCustomFont, glyphCount: 10 }] }
}

test('familiesOf splits the stack and removes the quotes', () => {
  assert.deepEqual(familiesOf('"Open Sans", Arial, sans-serif'), ['Open Sans', 'Arial', 'sans-serif'])
})

test('serviceOf recognizes Google, Adobe and Bunny', () => {
  assert.equal(serviceOf('https://fonts.googleapis.com/css2?family=Inter'), 'Google Fonts')
  assert.equal(serviceOf('https://fonts.gstatic.com/s/inter/v1/a.woff2'), 'Google Fonts')
  assert.equal(serviceOf('https://use.typekit.net/abc.css'), 'Adobe Fonts')
  assert.equal(serviceOf('https://fonts.bunny.net/css?family=inter'), 'Bunny Fonts')
  assert.equal(serviceOf('https://site.com/a.woff2'), null)
})

test('a loaded Google font: web, named as in the file, with the stylesheet as url', () => {
  const stack = 'Inter, sans-serif'
  const css = 'https://fonts.googleapis.com/css2?family=Inter'
  const result = resolveStacks(
    [stack],
    [drawn(stack, 'Inter', true)],
    [face('Inter', ['https://fonts.gstatic.com/s/inter/a.woff2'], css)],
    PAGE,
  ).get(stack)
  assert.deepEqual(result, {
    family: 'Inter',
    cssFamily: 'Inter',
    source: 'web',
    rendered: 'Inter',
    provider: 'Google Fonts',
    url: css,
  })
})

test('a self-hosted font with a generated CSS name keeps the real name of the file', () => {
  const stack = "__Inter_d65c78, __Inter_Fallback_d65c78"
  const result = resolveStacks(
    [stack],
    [drawn(stack, 'Inter', true)],
    [face('__Inter_d65c78', ['https://cdn.site.com/_next/static/media/a.woff2'])],
    PAGE,
  ).get(stack)!
  assert.equal(result.family, 'Inter')
  assert.equal(result.cssFamily, '__Inter_d65c78')
  assert.equal(result.provider, 'Self-hosted')
})

test('a font on another domain shows that domain as provider', () => {
  const stack = 'Brand'
  const result = resolveStacks([stack], [drawn(stack, 'Brand', true)], [face('Brand', ['https://cdn.fonts.net/b.woff2'])], PAGE).get(stack)!
  assert.equal(result.provider, 'cdn.fonts.net')
  assert.equal(result.url, 'https://cdn.fonts.net/b.woff2')
})

test('a declared web font that was not drawn is a fallback', () => {
  const stack = '"Brand Sans", Arial, sans-serif'
  const result = resolveStacks([stack], [drawn(stack, 'Arial', false)], [face('Brand Sans', ['https://site.com/b.woff2'])], PAGE).get(stack)!
  assert.equal(result.source, 'fallback')
  assert.equal(result.family, 'Brand Sans')
  assert.equal(result.rendered, 'Arial')
})

test('system stacks: the first named family, system-ui for the OS font', () => {
  const apple = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  const result = resolveStacks([apple, 'Helvetica, Arial', 'monospace'], [drawn(apple, 'DejaVu Sans', false)], [], PAGE)
  assert.deepEqual(
    [...result.values()].map(({ family, source, provider }) => [family, source, provider]),
    [
      ['system-ui', 'system', null],
      ['Helvetica', 'system', null],
      ['monospace', 'system', null],
    ],
  )
  assert.equal(result.get(apple)!.rendered, 'DejaVu Sans')
})

test('a font file without a family name takes the CSS name; woff2 is preferred over eot', () => {
  const stack = 'Flux, Georgia'
  const result = resolveStacks(
    [stack],
    [drawn(stack, '', true)],
    [face('Flux', ['https://www.site.com/f.eot?#iefix', 'https://www.site.com/f.woff', 'https://www.site.com/f.woff2'])],
    PAGE,
  ).get(stack)!
  assert.equal(result.family, 'Flux')
  assert.equal(result.url, 'https://www.site.com/f.woff2')
})
