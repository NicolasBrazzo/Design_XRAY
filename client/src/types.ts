// Copy of the engine types (engine/src/analyze.ts and the files of each property).
// The client does not import from engine/: if the JSON shape changes there, update it here too.

/** names: the site's CSS variables that hold this value, most used first. */
export type ColorCount = { color: string; hex: string; count: number; names?: string[] }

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

export interface AnalyzeResult {
  /** URL after redirects. */
  url: string
  backgrounds: ColorCount[]
  textColors: ColorCount[]
  borderColors: ColorCount[]
  radii: RadiusCount[]
  borderWidths: LengthCount[]
  shadows: ShadowReport
  spacing: SpacingReport
  breakpoints: Breakpoint[]
  css: { stylesheets: number; variables: number }
}
