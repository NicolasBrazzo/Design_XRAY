import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { chromium, type Browser } from 'playwright'
import { scrollThrough } from '../src/scrollPage.ts'
import { readElements } from '../src/readElements.ts'

let browser: Browser

before(async () => {
  browser = await chromium.launch()
})

after(async () => {
  await browser.close()
})

// A section that is added only when the bottom of the page comes into view, like lazy content.
const LAZY_PAGE = `<html><body style="margin: 0">
  <div style="height: 3000px"></div>
  <div id="sentinel" style="height: 1px"></div>
  <script>
    new IntersectionObserver((entries, observer) => {
      if (!entries[0].isIntersecting) return
      const late = document.createElement('section')
      late.id = 'late'
      late.style.cssText = 'height: 50px; background: rgb(255, 0, 0)'
      document.body.append(late)
      observer.disconnect()
    }).observe(document.getElementById('sentinel'))
  </script>
</body></html>`

test('content that appears on scroll is read', async () => {
  const page = await browser.newPage()
  try {
    await page.setContent(LAZY_PAGE)
    const before = await readElements(page)
    await scrollThrough(page, { pauseMs: 50 })
    const after = await readElements(page)
    assert.equal(after.length, before.length + 1)
    assert.ok(after.some((el) => el.backgroundColor === 'rgb(255, 0, 0)'))
  } finally {
    await page.close()
  }
})

test('the page is back at the top afterwards', async () => {
  const page = await browser.newPage()
  try {
    await page.setContent(LAZY_PAGE)
    await scrollThrough(page, { pauseMs: 50 })
    assert.equal(await page.evaluate(() => window.scrollY), 0)
  } finally {
    await page.close()
  }
})

test('a page that cannot scroll stops at once', async () => {
  const page = await browser.newPage()
  try {
    await page.setContent('<html style="overflow: hidden"><body><div style="height: 5000px"></div></body></html>')
    const start = Date.now()
    await scrollThrough(page, { pauseMs: 200 })
    // One step and the final pause, not 30 steps.
    assert.ok(Date.now() - start < 2_000)
  } finally {
    await page.close()
  }
})
