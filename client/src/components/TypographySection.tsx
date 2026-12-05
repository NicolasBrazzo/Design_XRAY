import { useEffect, type CSSProperties } from 'react'
import type { FontUsage, SizeCount, TextStyle, TypographyReport } from '../types.ts'
import Section from './Section.tsx'
import TokenName from './TokenName.tsx'
import { percent, plural } from '../format.ts'
import { useCopy } from '../useCopy.ts'

const RATIO_NAMES: Record<number, string> = {
  1.125: 'major second',
  1.2: 'minor third',
  1.25: 'major third',
  1.333: 'perfect fourth',
  1.414: 'augmented fourth',
  1.5: 'perfect fifth',
  1.618: 'golden ratio',
}

/** Other styles shown after those with a role. */
const OTHER_STYLES = 6
const SAMPLE = 'The quick brown fox jumps over the lazy dog'

export default function TypographySection({ typography }: { typography: TypographyReport }) {
  const { fonts, sizes, scale, styles } = typography
  useGoogleFonts(fonts)

  const fontOf = (family: string) => fonts.find((f) => f.family === family)
  const withRole = styles.filter((s) => s.roles.length > 0)
  const others = styles.filter((s) => s.roles.length === 0)
  const shownOthers = others.slice(0, OTHER_STYLES)

  return (
    <Section
      title="Typography"
      meta={`${plural(fonts.length, 'font')} · ${plural(sizes.length, 'size')} · ${plural(styles.length, 'style')}`}
      empty={fonts.length === 0}
      emptyText="No visible text on the page."
    >
      <p className="mt-5 max-w-3xl text-sm leading-relaxed text-muted">
        Only elements with text of their own are counted. The font shown is the one the browser really drew, not
        only the one the CSS asks for. Font files are not copied: previews load Google Fonts from Google, and use
        your device's fonts for the others.
      </p>

      <h3 className="mt-8 text-sm font-semibold">Fonts</h3>
      <ul className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {fonts.map((font) => (
          <FontCard key={`${font.source}:${font.family}`} font={font} />
        ))}
      </ul>

      <h3 className="mt-12 text-sm font-semibold">Text styles</h3>
      <p className="text-sm text-muted">
        Size, weight, line height and letter spacing used together. Roles come from the h1–h6 tags and from how much
        text uses each style.
      </p>
      <ul className="mt-4 divide-y divide-rule border-y border-rule">
        {[...withRole, ...shownOthers].map((style) => (
          <StyleRow key={styleKey(style)} style={style} font={fontOf(style.family)} />
        ))}
      </ul>
      {others.length > shownOthers.length && (
        <p className="mt-2 text-sm text-muted">
          And {plural(others.length - shownOthers.length, 'other style')}, each used less.
        </p>
      )}

      <h3 className="mt-12 text-sm font-semibold">Size scale</h3>
      <p className="text-sm text-muted">
        {scale.ratio === null || scale.base === null
          ? 'No constant ratio between the sizes: each row shows how much larger it is than the one before.'
          : `Each step is the one before × ${scale.ratio}${RATIO_NAMES[scale.ratio] ? ` (${RATIO_NAMES[scale.ratio]})` : ''}, starting from the body size, ${scale.base}px: ${percent.format(scale.share)} of the sizes fit.`}{' '}
        rem values are relative to the site's root size, {typography.rootFontSize}px.
      </p>
      <ul className="mt-4 divide-y divide-rule border-y border-rule">
        {sizes.map((size, i) => (
          <SizeRow
            key={size.px}
            size={size}
            previous={sizes[i - 1]}
            hasRatio={scale.ratio !== null}
            fontFamily={previewFamily(fontOf(typography.body ?? '') ?? fonts[0])}
          />
        ))}
      </ul>
    </Section>
  )
}

function FontCard({ font }: { font: FontUsage }) {
  const style = { fontFamily: previewFamily(font) }
  return (
    <li className="flex min-w-0 flex-col rounded-md bg-paper p-4 ring-1 ring-rule">
      <span aria-hidden className="text-6xl leading-none" style={style}>
        Aa
      </span>
      <span aria-hidden className="mt-3 truncate text-lg" style={style}>
        {SAMPLE}
      </span>
      <span className="mt-4 flex flex-wrap items-baseline gap-2">
        <span className="font-semibold wrap-break-word">{font.family}</span>
        {font.roles.map((role) => (
          <Badge key={role}>{role}</Badge>
        ))}
      </span>
      <span className="mt-1 text-sm text-muted">
        {font.provider && font.url ? (
          <a href={font.url} target="_blank" rel="noreferrer" className="underline decoration-rule underline-offset-4 hover:text-ink">
            {font.provider}
          </a>
        ) : (
          (font.provider ?? 'System font')
        )}
        {' · '}
        {font.weights.join(' · ')}
        {' · '}
        {plural(font.count, 'text element')}
      </span>
      <span className="mt-2 line-clamp-3 font-mono text-xs break-words text-muted" title={font.stacks.join('\n')}>
        {font.stacks[0]}
        {font.stacks.length > 1 && ` +${font.stacks.length - 1}`}
      </span>
      <span className="mt-3 text-xs text-muted">{fontNote(font)}</span>
    </li>
  )
}

function fontNote(font: FontUsage) {
  if (font.source === 'fallback') {
    return `Declared, but it did not load: the page was drawn with ${font.rendered ?? 'another font'}.`
  }
  if (font.source === 'system') {
    return `Comes from each visitor's device, so it changes with it${font.rendered ? ` (here: ${font.rendered})` : ''}.`
  }
  if (isGoogle(font)) return 'Preview loaded from Google Fonts.'
  return 'Preview is exact only if your device has this font.'
}

function StyleRow({ style, font }: { style: TextStyle; font?: FontUsage }) {
  const specs = `${style.size}px / ${style.lineHeight === null ? 'normal' : `${style.lineHeight}px`} · ${style.weight}${style.letterSpacing !== 0 ? ` · ${style.letterSpacing}px` : ''}`
  const preview: CSSProperties = {
    fontFamily: font ? previewFamily(font) : undefined,
    fontSize: style.size,
    fontWeight: style.weight,
    lineHeight: style.lineHeight === null ? 'normal' : `${style.lineHeight}px`,
    letterSpacing: style.letterSpacing,
  }
  return (
    <li className="grid gap-2 py-4 sm:grid-cols-[6rem_1fr_9rem] sm:items-center sm:gap-4">
      <span className="flex flex-wrap gap-1">
        {style.roles.length === 0 ? <span className="text-sm text-muted">—</span> : style.roles.map((role) => <Badge key={role}>{role}</Badge>)}
      </span>
      <div className="min-w-0">
        <p aria-hidden className="overflow-hidden text-ellipsis whitespace-nowrap" style={preview}>
          {SAMPLE}
        </p>
        <p className="mt-1 font-mono text-xs text-muted">
          {style.family} · {specs}
        </p>
      </div>
      <span className="text-sm text-muted tabular-nums sm:text-right">{plural(style.count, 'element')}</span>
    </li>
  )
}

function SizeRow({
  size,
  previous,
  hasRatio,
  fontFamily,
}: {
  size: SizeCount
  previous?: SizeCount
  hasRatio: boolean
  fontFamily: string
}) {
  const { copied, copy } = useCopy(`${size.px}px`)
  const offScale = hasRatio && size.step === null
  const relation = hasRatio
    ? size.step === null
      ? 'off the scale'
      : `step ${size.step}`
    : previous
      ? `×${(size.px / previous.px).toFixed(2)}`
      : ''
  return (
    <li className={`grid grid-cols-[6rem_1fr_auto] items-center gap-4 py-2 sm:grid-cols-[9rem_1fr_9rem] ${offScale ? 'opacity-60' : ''}`}>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${size.px}px`}
        className="text-left font-mono text-sm tabular-nums hover:underline hover:underline-offset-4"
      >
        {copied ? 'Copied' : `${size.px}px`}
        {!copied && <span className="ml-2 text-muted">{size.rem}rem</span>}
      </button>
      <div className="flex min-w-0 items-baseline gap-3 overflow-hidden">
        <span aria-hidden className="shrink-0 leading-none" style={{ fontFamily, fontSize: size.px }}>
          Ag
        </span>
        <span className="shrink-0 text-xs text-muted tabular-nums">{relation}</span>
        <TokenName names={size.names} className="text-xs text-muted" />
      </div>
      <span className="text-right text-sm text-muted tabular-nums">{plural(size.count, 'element')}</span>
    </li>
  )
}

function Badge({ children }: { children: string }) {
  return (
    <span className="rounded-sm border border-rule px-1 text-xs font-semibold tracking-wide text-ink uppercase">
      {children}
    </span>
  )
}

function styleKey(s: TextStyle) {
  return `${s.family}|${s.size}|${s.weight}|${s.lineHeight}|${s.letterSpacing}`
}

function isGoogle(font: FontUsage) {
  return font.source === 'web' && font.provider === 'Google Fonts'
}

/**
 * The font-family of the previews. Google Fonts: the name loaded from Google. Other web fonts:
 * the real name, in case the device has it, then the site's stack. System fonts and fallbacks:
 * the site's own stack, so the device draws what it would draw on the site.
 */
function previewFamily(font: FontUsage | undefined) {
  if (!font) return 'sans-serif'
  const stack = font.stacks[0] ?? 'sans-serif'
  if (isGoogle(font)) return `"${font.cssFamily}", ${stack}`
  if (font.source === 'web') return `"${font.family}", ${stack}`
  return stack
}

/**
 * Loads the Google Fonts of the report from Google, never from our server: the site's own
 * fonts.googleapis.com stylesheet when that is where it came from, otherwise a css2 request for
 * the family and its weights (and the family alone if Google refuses those weights).
 */
function useGoogleFonts(fonts: FontUsage[]) {
  const hrefs = [
    ...new Set(
      fonts.filter(isGoogle).map((font) => {
        if (font.url && isGoogleStylesheet(font.url)) return font.url
        const family = encodeURIComponent(font.cssFamily).replace(/%20/g, '+')
        return `https://fonts.googleapis.com/css2?family=${family}:wght@${font.weights.join(';')}&display=swap`
      }),
    ),
  ].sort()
  const key = hrefs.join('\n')

  useEffect(() => {
    if (key === '') return
    const links = key.split('\n').map((href) => {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = href
      link.onerror = () => {
        // Usually a weight the family does not have: ask for the family alone.
        const family = new URL(href).searchParams.get('family')?.split(':')[0]
        if (family && href.includes(':wght@')) {
          link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}&display=swap`
        }
      }
      document.head.append(link)
      return link
    })
    return () => links.forEach((link) => link.remove())
  }, [key])
}

function isGoogleStylesheet(url: string) {
  try {
    const { protocol, hostname } = new URL(url)
    return protocol === 'https:' && hostname === 'fonts.googleapis.com'
  } catch {
    return false
  }
}
