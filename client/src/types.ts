// Copy of the engine types (engine/src/report.ts, palette.ts and the files of each property).
// The client does not import from engine/: if the JSON shape changes there, update it here too.

export type ColorSource = 'background' | 'text' | 'border' | 'icon'
export type ColorRole = 'background' | 'surface' | 'text' | 'text-muted' | 'border' | 'primary'
export type Confidence = 'high' | 'medium' | 'low'

export type ColorToken = {
  /** The most used color of the group. */
  hex: string
  /** Generated: the first role, otherwise family and step ("gray-700"). */
  name: string
  /** The site's CSS variables that hold one of its colors, most used first. */
  names: string[]
  roles: ColorRole[]
  family: string
  /** 50 (lightest) … 950 (darkest) inside the family. */
  step: number
  /** Uses: one per element, source and color. */
  count: number
  usage: Record<ColorSource, number>
  /** Elements inside links, buttons and other controls. */
  interactive: number
  area: number
  areaShare: number
  characters: number
  characterShare: number
  /** Uses from semi-transparent colors, composed on the background behind them. */
  translucent: number
  examples: string[]
  /** The colors grouped in this token, the hex first. */
  variants: { hex: string; count: number }[]
  confidence: Confidence
  reasons: string[]
}

export type ColorReport = {
  /** Most used first. */
  tokens: ColorToken[]
  /** Distinct colors before grouping. */
  distinct: number
}

export type LengthCount = { px: number; count: number; names?: string[] }

export type RadiusCount = {
  /** px, or "full" for circles and pills. */
  value: number | 'full'
  count: number
  level: 'sm' | 'md' | 'lg' | 'full' | null
  names?: string[]
}

export type ShadowCount = {
  css: string
  kind: 'drop' | 'inset' | 'ring'
  depth: number
  count: number
  names?: string[]
}

export type ShadowLevel = { level: number; count: number; shadows: ShadowCount[] }

export type ShadowReport = { levels: ShadowLevel[]; other: ShadowCount[] }

export type SpacingReport = {
  base: number | null
  baseShare: number
  scale: LengthCount[]
  offScale: LengthCount[]
}

export type Breakpoint = {
  px: number
  queries: ('min' | 'max')[]
  /** How many @media rules use it. */
  count: number
}

/** web: web font drawn. system: from the visitor's device. fallback: web font declared, another one drawn. */
export type FontSource = 'web' | 'system' | 'fallback'

export type FontUsage = {
  /** Name to show (from the font file for web fonts). */
  family: string
  /** Name in the site's CSS. */
  cssFamily: string
  source: FontSource
  /** Font drawn on the server. */
  rendered: string | null
  provider: string | null
  url: string | null
  stacks: string[]
  roles: ('headings' | 'body' | 'code')[]
  weights: number[]
  count: number
  characters: number
}

export type SizeCount = LengthCount & { rem: number; step: number | null }

export type TextRole = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'body' | 'caption'

export type TextStyle = {
  roles: TextRole[]
  family: string
  size: number
  weight: number
  /** null: normal. */
  lineHeight: number | null
  letterSpacing: number
  count: number
  characters: number
}

export type TypographyReport = {
  rootFontSize: number
  fonts: FontUsage[]
  headings: string | null
  body: string | null
  code: string | null
  /** Smallest first. */
  sizes: SizeCount[]
  scale: { base: number | null; ratio: number | null; share: number }
  /** Styles with a role first, then the others, most used first. */
  styles: TextStyle[]
}

export interface AnalyzeResult {
  /** URL after redirects. */
  url: string
  colors: ColorReport
  typography: TypographyReport
  radii: RadiusCount[]
  borderWidths: LengthCount[]
  shadows: ShadowReport
  spacing: SpacingReport
  breakpoints: Breakpoint[]
  css: { stylesheets: number; variables: number }
}
