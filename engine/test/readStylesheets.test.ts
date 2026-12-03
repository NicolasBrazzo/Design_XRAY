import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import net from "node:net";
import { chromium, type Browser } from "playwright";
import { collectStylesheets, resolveVariables } from "../src/readStylesheets.ts";
import { parseStylesheets } from "../src/cssSource.ts";

// Two local servers on different ports: two origins, so the page itself cannot read the rules
// of the CSS file (CORS), and the collector has to take them from the response.

const THEME = ":root { --brand: #635bff; --primary: var(--brand); --radius-md: 0.5rem } .a { color: var(--primary) } @media (max-width: 40em) { .a { color: red } }";

let browser: Browser;
let site: http.Server;
let assets: http.Server;
let siteUrl: string;
let assetsUrl: string;

function listen(server: http.Server) {
  return new Promise<string>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as net.AddressInfo;
      resolve(`http://127.0.0.1:${port}`);
    });
  });
}

before(async () => {
  assets = http.createServer((req, res) => {
    if (req.url === "/theme.css") {
      res.setHeader("content-type", "text/css");
      return res.end(THEME);
    }
    res.writeHead(404).end();
  });
  assetsUrl = await listen(assets);

  site = http.createServer((_req, res) => {
    res.setHeader("content-type", "text/html");
    res.end(`<html><head>
      <link rel="stylesheet" href="${assetsUrl}/theme.css">
      <link rel="stylesheet" href="${assetsUrl}/missing.css">
      <style>:root { --space: 8px } @media (min-width: 600px) { body { margin: 0 } }</style>
      </head><body>
      <script>
        const style = document.createElement("style");
        document.head.append(style);
        style.sheet.insertRule(":root { --added: 2px }");
      </script>
      </body></html>`);
  });
  siteUrl = await listen(site);
  browser = await chromium.launch();
});

after(async () => {
  await browser.close();
  site.close();
  assets.close();
});

test("collects files of other origins, <style> and rules added with insertRule", async () => {
  const page = await browser.newPage();
  try {
    const collector = collectStylesheets(page);
    await page.goto(siteUrl);
    const sources = await collector.finish();

    assert.deepEqual(
      sources.map((s) => s.url),
      [`${assetsUrl}/theme.css`, null, null],
    );
    assert.equal(sources[0].text, THEME);

    const css = parseStylesheets(sources);
    assert.deepEqual(css.variables, ["--added", "--brand", "--primary", "--radius-md", "--space"]);
    assert.deepEqual(css.mediaQueries, ["(max-width: 40em)", "(min-width: 600px)"]);
  } finally {
    await page.close();
  }
});

test("resolves variables, var() chains included, as color, length and shadow", async () => {
  const page = await browser.newPage();
  try {
    await page.setContent(`<html><head><style>
      :root { --brand: #635bff; --primary: var(--brand); --radius-md: 0.5rem; --shadow: 0 1px 2px rgb(0 0 0 / 0.1); --none: none }
      .card { --local: 3px }
    </style></head><body></body></html>`);
    const resolved = await resolveVariables(page, ["--primary", "--radius-md", "--shadow", "--local", "--none"]);
    assert.deepEqual(resolved, [
      { name: "--primary", color: "rgb(99, 91, 255)", length: null, shadow: null },
      { name: "--radius-md", color: null, length: "8px", shadow: null },
      { name: "--shadow", color: null, length: null, shadow: "rgba(0, 0, 0, 0.1) 0px 1px 2px 0px" },
      { name: "--local", color: null, length: null, shadow: null },
      { name: "--none", color: null, length: null, shadow: null },
    ]);
    // The probe is removed.
    assert.equal(await page.evaluate(() => document.body.children.length), 0);
  } finally {
    await page.close();
  }
});
