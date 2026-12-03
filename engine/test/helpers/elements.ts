import { before, after } from 'node:test'
import { chromium } from 'playwright'
import type { Browser } from 'playwright'
import { readElements, type PageElement } from '../../src/readElements.ts'

/**
 * Opens one browser for the test file and returns a function that reads the visible elements
 * of a synthetic page: no internet, same answer every time.
 */
export function useElements(): (body: string) => Promise<PageElement[]> {
  let browser: Browser

  before(async () => {
    browser = await chromium.launch()
  })

  after(async () => {
    await browser.close()
  })

  return async (body) => {
    const page = await browser.newPage()
    try {
      await page.setContent(`<html><body style="margin: 0">${body}</body></html>`)
      return await readElements(page)
    } finally {
      await page.close()
    }
  }
}
