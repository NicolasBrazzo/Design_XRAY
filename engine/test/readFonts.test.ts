import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { chromium, type Browser } from 'playwright'
import { readRenderedFonts, waitForFonts } from '../src/readFonts.ts'

let browser: Browser
before(async () => {
  browser = await chromium.launch()
})
after(async () => {
  await browser.close()
})

async function rendered(html: string) {
  const page = await browser.newPage()
  try {
    await page.setContent(html)
    await waitForFonts(page)
    const fonts = await readRenderedFonts(page)
    const marked = await page.evaluate(() => document.querySelectorAll('[data-xray-font]').length)
    return { fonts, marked }
  } finally {
    await page.close()
  }
}

test('one entry per font-family stack of the visible text, sorted by stack', async () => {
  const { fonts, marked } = await rendered(
    '<p style="font-family: serif">a</p><p style="font-family: monospace">b</p><p style="font-family: serif">c</p>' +
      '<p style="font-family: cursive; display: none">hidden</p>',
  )
  assert.deepEqual(fonts.map((f) => f.stack), ['monospace', 'serif'])
  for (const { fonts: drawn } of fonts) {
    assert.ok(drawn.length > 0)
    assert.equal(drawn[0].isCustomFont, false)
    assert.ok(drawn[0].familyName !== '')
  }
  // The temporary attributes are gone.
  assert.equal(marked, 0)
})

test('a web font that does not load: the next font of the stack draws the text', async () => {
  const { fonts } = await rendered(
    '<style>@font-face { font-family: Missing; src: url(https://fonts.example.invalid/m.woff2) }</style>' +
      '<p style="font-family: Missing, monospace">text</p>',
  )
  const [stack] = fonts
  assert.equal(stack.stack, 'Missing, monospace')
  assert.equal(stack.fonts[0].isCustomFont, false)
  assert.notEqual(stack.fonts[0].familyName, 'Missing')
})

test('a page without text gives no stacks', async () => {
  const { fonts } = await rendered('<div style="width: 10px; height: 10px"></div>')
  assert.deepEqual(fonts, [])
})
