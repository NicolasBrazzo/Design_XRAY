import { test } from "node:test";
import assert from "node:assert/strict";
import { parseStylesheets } from "../src/cssSource.ts";

const sheet = (text: string) => ({ url: null, text });

test("collects declared variables once, sorted", () => {
  const { variables } = parseStylesheets([
    sheet(":root { --b: 1px; --a: red } .dark { --a: blue }"),
    sheet(".card { --c: 2px }"),
  ]);
  assert.deepEqual(variables, ["--a", "--b", "--c"]);
});

test("counts var() in normal declarations, not inside other variables", () => {
  const { references } = parseStylesheets([
    sheet(":root { --primary: var(--blue) } .a { color: var(--primary); border: 1px solid var(--primary) } .b { padding: var(--s, 4px) }"),
  ]);
  assert.equal(references.get("--primary"), 2);
  assert.equal(references.get("--s"), 1);
  assert.equal(references.get("--blue"), undefined);
});

test("reads @media inside @supports and nested rules", () => {
  const { mediaQueries, references } = parseStylesheets([
    sheet("@supports (display: grid) { @media (min-width: 48em) { .a { color: red } } }"),
    sheet(".n { &:hover { color: var(--a) } @media print { color: black } }"),
  ]);
  assert.deepEqual(mediaQueries, ["(min-width: 48em)", "print"]);
  assert.equal(references.get("--a"), 1);
});

test("broken CSS does not throw and keeps what it can", () => {
  const { variables } = parseStylesheets([sheet(".a { color: ; } }}} :root { --ok: 1px")]);
  assert.deepEqual(variables, ["--ok"]);
});

test("reads @font-face: family without quotes, weight, absolute src, no data: URLs", () => {
  const { fontFaces } = parseStylesheets(
    [
      {
        url: "https://site.com/css/main.css",
        text: `@font-face { font-family: "Brand Sans"; font-weight: 100 900; src: url(../fonts/brand.woff2) format("woff2"), url('data:font/woff2;base64,AAAA') format("woff2") }`,
      },
      sheet(`@font-face { font-family: Mono; font-style: italic; src: url("/m.woff2") }`),
      sheet(`@font-face { src: url(x.woff2) }`),
    ],
    "https://site.com/page",
  );
  assert.deepEqual(fontFaces, [
    { family: "Brand Sans", weight: "100 900", style: "normal", src: ["https://site.com/fonts/brand.woff2"], stylesheet: "https://site.com/css/main.css" },
    { family: "Mono", weight: "400", style: "italic", src: ["https://site.com/m.woff2"], stylesheet: null },
  ]);
});
