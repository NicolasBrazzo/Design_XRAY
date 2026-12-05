import { backgroundsOf } from "./backgrounds.ts";
import { textColorsOf } from "./textColors.ts";
import { borderColorsOf } from "./borderColors.ts";
import type { ColorCount } from "./calculateColors.ts";
import { radiiOf, type RadiusCount } from "./radii.ts";
import { borderWidthsOf } from "./borderWidths.ts";
import type { LengthCount } from "./countLengths.ts";
import { shadowsOf, type ShadowReport } from "./shadows.ts";
import { spacingOf, type SpacingReport } from "./spacing.ts";
import { breakpointsOf, type Breakpoint } from "./breakpoints.ts";
import { nameTokens, variableIndex } from "./tokenNames.ts";
import type { RawDocument } from "./types/raw.ts";

export interface AnalyzeResult {
  /** URL after redirects. */
  url: string;
  backgrounds: ColorCount[];
  textColors: ColorCount[];
  borderColors: ColorCount[];
  radii: RadiusCount[];
  borderWidths: LengthCount[];
  shadows: ShadowReport;
  spacing: SpacingReport;
  /** Widths of the @media rules, from the stylesheets. */
  breakpoints: Breakpoint[];
  /** What was read from the stylesheets: files and <style> sheets, distinct variables declared. */
  css: { stylesheets: number; variables: number };
}

/** The report, from a raw.json alone: pure, no browser, same input → same output. */
export function reportFromRaw(raw: RawDocument): AnalyzeResult {
  const { elements } = raw;
  const references = new Map(raw.customProperties.map(({ name, references }) => [name, references]));

  return nameTokens(
    {
      url: raw.meta.finalUrl,
      backgrounds: backgroundsOf(elements),
      textColors: textColorsOf(elements),
      borderColors: borderColorsOf(elements),
      radii: radiiOf(elements),
      borderWidths: borderWidthsOf(elements),
      shadows: shadowsOf(elements),
      spacing: spacingOf(elements),
      breakpoints: breakpointsOf(raw.mediaQueries),
      css: { stylesheets: raw.stylesheets.length, variables: raw.customProperties.length },
    },
    variableIndex(raw.customProperties, references),
  );
}
