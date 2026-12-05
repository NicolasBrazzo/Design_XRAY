import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findRatio, stepOf, typographyOf } from '../src/typography.ts'
import type { PageElement } from '../src/readElements.ts'
import { RAW_FORMAT_VERSION, type RawDocument } from '../src/types/raw.ts'

/** A visible element with text of its own: only what typography reads matters. */
function text(fields: Partial<PageElement>): PageElement {
  return {
    width: 100, height: 20, tag: 'p', parent: null, selector: 'p', interactive: false, heading: null, code: false,
    hasOwnText: true, textLength: 10, display: 'block', color: 'rgb(0, 0, 0)', backgroundColor: 'rgba(0, 0, 0, 0)',
    backgroundImage: 'none', borderColors: [], borderWidths: [], fill: '', stroke: '', pseudos: [], radii: [],
    boxShadow: 'none', paddings: [], margins: [], rowGap: 'normal', columnGap: 'normal',
    fontFamily: 'Arial', fontSize: '16px', fontWeight: '400', lineHeight: 'normal', letterSpacing: 'normal',
    ...fields,
  }
}

function raw(elements: PageElement[], rootFontSize = '16px'): RawDocument {
  return {
    meta: {
      formatVersion: RAW_FORMAT_VERSION, requestedUrl: 'https://site.com', finalUrl: 'https://site.com/',
      capturedAt: '2026-01-01T00:00:00.000Z', viewport: { width: 1280, height: 720 },
    },
    elements, stylesheets: [], customProperties: [], mediaQueries: [],
    rootFontSize, fontFaces: [], renderedFonts: [],
  }
}

test('stepOf allows 2% of rounding', () => {
  assert.equal(stepOf(25.008, 16, 1.25), 2)
  assert.equal(stepOf(12.8, 16, 1.25), -1)
  assert.equal(stepOf(24, 16, 1.25), null)
})

test('findRatio finds a 1.25 scale', () => {
  assert.deepEqual(findRatio([12.8, 16, 20, 25, 31.25], 16), { base: 16, ratio: 1.25, share: 1 })
})

test('findRatio picks the largest ratio that explains 80% of the sizes', () => {
  // 1.5: 16, 24, 36, 54 (and 10.67): every size; 1.125 would not explain them.
  assert.equal(findRatio([16, 24, 36, 54], 16).ratio, 1.5)
})

test("Tailwind's sizes have no constant ratio", () => {
  assert.deepEqual(findRatio([12, 14, 16, 18, 20, 24, 30, 36, 48, 60], 16), { base: 16, ratio: null, share: 0 })
})

test('two sizes are not a scale', () => {
  assert.equal(findRatio([16, 20], 16).ratio, null)
  assert.deepEqual(findRatio([], null), { base: null, ratio: null, share: 0 })
})

test('only elements with text of their own count', () => {
  const report = typographyOf(raw([text({ hasOwnText: false, fontSize: '40px' }), text({})]))
  assert.deepEqual(report.sizes.map((s) => s.px), [16])
})

test('roles: headings by level, body by characters, caption smaller than body', () => {
  const report = typographyOf(
    raw([
      text({ heading: 1, tag: 'h1', fontSize: '40px', fontWeight: '700' }),
      text({ heading: 2, tag: 'span', fontSize: '30px', fontWeight: '700' }),
      // Many short links, few long paragraphs: the paragraphs are the body.
      ...Array.from({ length: 5 }, () => text({ tag: 'a', fontSize: '14px', textLength: 5 })),
      ...Array.from({ length: 2 }, () => text({ fontSize: '18px', lineHeight: '28px', textLength: 300 })),
    ]),
  )
  const role = (r: string) => report.styles.find((s) => s.roles.includes(r as never))
  assert.equal(role('h1')?.size, 40)
  assert.equal(role('h2')?.size, 30)
  assert.equal(role('body')?.size, 18)
  assert.equal(role('body')?.lineHeight, 28)
  assert.equal(role('caption')?.size, 14)
  assert.deepEqual(
    report.styles.map((s) => s.roles),
    [['h1'], ['h2'], ['body'], ['caption']],
  )
  assert.equal(report.scale.base, 18)
})

test('one style can hold several heading levels', () => {
  const report = typographyOf(raw([text({ heading: 3 }), text({ heading: 4 }), text({ fontSize: '14px', textLength: 100 })]))
  assert.deepEqual(report.styles[0].roles, ['h3', 'h4'])
})

test('normal line height is null, normal letter spacing is 0, weight is a number', () => {
  const [style] = typographyOf(raw([text({ fontWeight: '600' })])).styles
  assert.equal(style.lineHeight, null)
  assert.equal(style.letterSpacing, 0)
  assert.equal(style.weight, 600)
})

test('rem is relative to the root font size of the site', () => {
  const report = typographyOf(raw([text({ fontSize: '20px' })], '10px'))
  assert.equal(report.rootFontSize, 10)
  assert.equal(report.sizes[0].rem, 2)
})

test('fonts: the headings font and the body font', () => {
  const report = typographyOf(
    raw([
      text({ heading: 1, fontFamily: 'Georgia, serif' }),
      text({ fontFamily: 'Arial, sans-serif', textLength: 200 }),
      text({ fontFamily: 'Arial', textLength: 50, fontWeight: '700' }),
    ]),
  )
  assert.equal(report.headings, 'Georgia')
  assert.equal(report.body, 'Arial')
  // "Arial" and "Arial, sans-serif" are both the system font Arial: one font with both stacks.
  const arial = report.fonts.find((f) => f.family === 'Arial')!
  assert.deepEqual(arial.stacks, ['Arial', 'Arial, sans-serif'])
  assert.deepEqual(arial.weights, [400, 700])
  assert.deepEqual(arial.roles, ['body'])
  assert.equal(report.fonts[0].family, 'Arial')
})

test('code is not body text: it has its own font role and no body or caption style', () => {
  const report = typographyOf(
    raw([
      ...Array.from({ length: 3 }, () => text({ code: true, fontFamily: 'monospace', fontSize: '13px', textLength: 500 })),
      text({ fontFamily: 'Arial', fontSize: '16px', textLength: 100 }),
    ]),
  )
  assert.equal(report.body, 'Arial')
  assert.equal(report.code, 'monospace')
  assert.deepEqual(report.fonts.find((f) => f.family === 'monospace')?.roles, ['code'])
  assert.equal(report.styles.find((s) => s.roles.includes('body'))?.size, 16)
  assert.equal(report.styles.find((s) => s.roles.includes('caption')), undefined)
})

test('the caption is not in the code font', () => {
  const report = typographyOf(
    raw([
      text({ code: true, fontFamily: 'monospace', fontSize: '13px', textLength: 50 }),
      ...Array.from({ length: 5 }, () => text({ fontFamily: 'monospace', fontSize: '12px' })),
      text({ fontFamily: 'Arial', fontSize: '12px' }),
      text({ fontFamily: 'Arial', fontSize: '16px', textLength: 300 }),
    ]),
  )
  const caption = report.styles.find((s) => s.roles.includes('caption'))
  assert.equal(caption?.family, 'Arial')
  assert.equal(caption?.size, 12)
})
