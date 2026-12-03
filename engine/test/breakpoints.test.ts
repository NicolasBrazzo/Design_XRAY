import { test } from "node:test";
import assert from "node:assert/strict";
import { breakpointsOf, widthsOf } from "../src/breakpoints.ts";

test("reads min-width and max-width", () => {
  assert.deepEqual(widthsOf("screen and (min-width: 768px) and (max-width:1024px)"), [
    { px: 768, kind: "min" },
    { px: 1024, kind: "max" },
  ]);
});

test("em and rem are 16px in media queries", () => {
  assert.deepEqual(widthsOf("(min-width: 48em)"), [{ px: 768, kind: "min" }]);
  assert.deepEqual(widthsOf("(max-width: 40rem)"), [{ px: 640, kind: "max" }]);
});

test("reads the range syntax both ways", () => {
  assert.deepEqual(widthsOf("(width >= 640px)"), [{ px: 640, kind: "min" }]);
  assert.deepEqual(widthsOf("(768px <= width < 1024px)"), [
    { px: 1024, kind: "max" },
    { px: 768, kind: "min" },
  ]);
});

test("ignores device-width, height and queries without a width", () => {
  assert.deepEqual(widthsOf("(min-device-width: 500px)"), []);
  assert.deepEqual(widthsOf("(min-height: 500px)"), []);
  assert.deepEqual(widthsOf("print"), []);
  assert.deepEqual(breakpointsOf(["print", "(prefers-color-scheme: dark)"]), []);
});

test("no duplicates, smallest first, counted once per @media", () => {
  assert.deepEqual(
    breakpointsOf(["(min-width: 1024px)", "(min-width: 64em)", "(max-width: 640px)", "(min-width: 768px)"]),
    [
      { px: 640, queries: ["max"], count: 1 },
      { px: 768, queries: ["min"], count: 1 },
      { px: 1024, queries: ["min"], count: 2 },
    ],
  );
});

test("a max-width just below a min-width is the same breakpoint", () => {
  assert.deepEqual(breakpointsOf(["(max-width: 767.98px)", "(min-width: 768px)", "(max-width: 1023px)", "(min-width: 1024px)"]), [
    { px: 768, queries: ["min", "max"], count: 2 },
    { px: 1024, queries: ["min", "max"], count: 2 },
  ]);
});
