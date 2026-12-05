import { test } from "node:test";
import assert from "node:assert/strict";
import { nameTokens, variableIndex, type NamedReport, type ResolvedVariable } from "../src/tokenNames.ts";

function variable(name: string, values: Partial<ResolvedVariable>): ResolvedVariable {
  return { name, color: null, length: null, shadow: null, ...values };
}

const empty: NamedReport = {
  typography: {
    rootFontSize: 16,
    fonts: [],
    headings: null,
    body: null,
    code: null,
    sizes: [],
    scale: { base: null, ratio: null, share: 0 },
    styles: [],
  },
  radii: [],
  borderWidths: [],
  shadows: { levels: [], other: [] },
  spacing: { base: null, baseShare: 0, scale: [], offScale: [] },
};

test("a color variable is indexed by its hex (the palette reads the names from here)", () => {
  const index = variableIndex([variable("--brand", { color: "rgb(99, 91, 255)" })], new Map());
  assert.deepEqual(index.colors.get("#635bff"), ["--brand"]);
  assert.equal(index.colors.get("#000000"), undefined);
});

test("the variable used most in the rules comes first, then by name", () => {
  const index = variableIndex(
    [
      variable("--blue-500", { color: "rgb(0, 0, 255)" }),
      variable("--primary", { color: "rgb(0, 0, 255)" }),
      variable("--accent", { color: "rgb(0, 0, 255)" }),
    ],
    new Map([["--primary", 5]]),
  );
  assert.deepEqual(index.colors.get("#0000ff"), ["--primary", "--accent", "--blue-500"]);
});

test("lengths are named only when the name says which property they are", () => {
  const index = variableIndex(
    [
      variable("--spacing-1", { length: "4px" }),
      variable("--radius-sm", { length: "4px" }),
      variable("--font-size-base", { length: "16px" }),
      variable("--radius-full", { length: "9999px" }),
    ],
    new Map(),
  );
  const result = nameTokens<NamedReport>(
    {
      ...empty,
      radii: [
        { value: 4, count: 2, level: "sm" },
        { value: "full", count: 1, level: "full" },
      ],
      borderWidths: [{ px: 4, count: 1 }],
      spacing: { base: 4, baseShare: 1, scale: [{ px: 4, count: 3 }, { px: 16, count: 1 }], offScale: [] },
    },
    index,
  );
  assert.deepEqual(result.radii[0].names, ["--radius-sm"]);
  assert.deepEqual(result.radii[1].names, ["--radius-full"]);
  assert.deepEqual(result.spacing.scale[0].names, ["--spacing-1"]);
  assert.deepEqual(result.spacing.scale[1].names, []);
  assert.deepEqual(result.borderWidths[0].names, []);
});

test("a shadow is matched on its visible layers, in the format of the report", () => {
  const index = variableIndex(
    [variable("--shadow-md", { shadow: "rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0.1) 0px 4px 6px -1px" })],
    new Map(),
  );
  const css = "rgba(0, 0, 0, 0.1) 0px 4px 6px -1px";
  const shadow = { css, layers: [], kind: "drop" as const, depth: 10, count: 1 };
  const result = nameTokens<NamedReport>({ ...empty, shadows: { levels: [{ level: 1, count: 1, shadows: [shadow] }], other: [] } }, index);
  assert.deepEqual(result.shadows.levels[0].shadows[0].names, ["--shadow-md"]);
});

test("Tailwind's internal --tw-* variables are not tokens", () => {
  const index = variableIndex(
    [variable("--tw-ring-offset-color", { color: "rgb(255, 255, 255)" }), variable("--color-white", { color: "rgb(255, 255, 255)" })],
    new Map([["--tw-ring-offset-color", 9]]),
  );
  assert.deepEqual(index.colors.get("#ffffff"), ["--color-white"]);
});

test("zero, percentages and transparent colors are not indexed", () => {
  const index = variableIndex(
    [
      variable("--zero", { length: "0px" }),
      variable("--half", { length: "50%" }),
      variable("--clear", { color: "rgba(0, 0, 0, 0)" }),
    ],
    new Map(),
  );
  assert.equal(index.lengths.size, 0);
  assert.equal(index.colors.size, 0);
});

test("font sizes take only variables named as font sizes", () => {
  const index = variableIndex(
    [
      variable("--text-xl", { length: "20px" }),
      variable("--text-xl--line-height", { length: "20px" }),
      variable("--spacing-5", { length: "20px" }),
      variable("--font-size-lg", { length: "20px" }),
    ],
    new Map(),
  );
  const result = nameTokens<NamedReport>(
    { ...empty, typography: { ...empty.typography, sizes: [{ px: 20, count: 1, rem: 1.25, step: null }] } },
    index,
  );
  assert.deepEqual(result.typography.sizes[0].names, ["--font-size-lg", "--text-xl"]);
});
