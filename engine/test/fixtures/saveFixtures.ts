// Captures the fixture pages with the real capture code and saves their raw.json.
// Run again when the page or the raw.json format changes: node test/fixtures/saveFixtures.ts

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { collectStylesheets } from "../../src/readStylesheets.ts";
import { capturePage } from "../../src/capture.ts";

const FIXTURES = ["colors", "typography"];

const browser = await chromium.launch();
try {
  for (const name of FIXTURES) {
    const page = await browser.newPage();
    const stylesheets = collectStylesheets(page);
    await page.setContent(await readFile(path.join(import.meta.dirname, `${name}.html`), "utf8"));
    const raw = await capturePage(page, stylesheets, `fixture:${name}.html`);
    // Fixed, so the file changes only when the page or the engine does.
    raw.meta.capturedAt = "2026-01-01T00:00:00.000Z";
    const file = path.join(import.meta.dirname, `${name}.raw.json`);
    await writeFile(file, JSON.stringify(raw, null, 2) + "\n");
    console.log(`saved ${path.relative(process.cwd(), file)}`);
    await page.close();
  }
} finally {
  await browser.close();
}
