import type { CSSProperties, ReactNode } from 'react'
import type { LengthCount, RadiusCount } from '../types.ts'
import Section from './Section.tsx'
import TokenName from './TokenName.tsx'
import { percent, plural } from '../format.ts'
import { useCopy } from '../useCopy.ts'

export function RadiusSection({ radii }: { radii: RadiusCount[] }) {
  const total = radii.reduce((sum, r) => sum + r.count, 0)
  const levels = radii.filter((r) => r.level !== null).length
  return (
    <Section
      title="Corner radius"
      meta={`${radii.length} ${radii.length === 1 ? 'value' : 'values'} · ${levels} ${levels === 1 ? 'level' : 'levels'}`}
      empty={radii.length === 0}
      emptyText="No element has rounded corners."
    >
      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
        {radii.map((r) => (
          <Tile
            key={r.value}
            value={r.value === 'full' ? '9999px' : `${r.value}px`}
            label={r.value === 'full' ? 'full' : `${r.value}px`}
            badge={r.level}
            names={r.names}
            share={r.count / total}
            countText={plural(r.count, 'element')}
            style={{ borderRadius: r.value === 'full' ? 9999 : r.value }}
          />
        ))}
      </ul>
    </Section>
  )
}

export function BorderWidthSection({ widths }: { widths: LengthCount[] }) {
  const total = widths.reduce((sum, w) => sum + w.count, 0)
  return (
    <Section
      title="Border widths"
      meta={`${widths.length} ${widths.length === 1 ? 'width' : 'widths'}`}
      empty={widths.length === 0}
      emptyText="No element has a visible border."
    >
      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
        {widths.map((w) => (
          <Tile
            key={w.px}
            value={`${w.px}px`}
            label={`${w.px}px`}
            names={w.names}
            share={w.count / total}
            countText={plural(w.count, 'element')}
            style={{ border: `${w.px}px solid var(--color-ink)` }}
          />
        ))}
      </ul>
    </Section>
  )
}

/** A sample of one shape value, laid out like the color swatches. Clicking copies the value. */
function Tile({
  value,
  label,
  badge,
  names,
  share,
  countText,
  style,
}: {
  value: string
  label: string
  badge?: ReactNode
  /** The site's variables for this value: the first one leads, the label moves to the line below. */
  names?: string[]
  share: number
  countText: string
  style: CSSProperties
}) {
  const { copied, copy } = useCopy(value)
  const named = (names?.length ?? 0) > 0
  return (
    <li>
      <button type="button" onClick={copy} aria-label={`Copy ${value}`} className="group block w-full text-left">
        <span
          aria-hidden
          className="block aspect-4/3 bg-paper ring-1 ring-rule transition-transform group-active:scale-[0.98]"
          style={style}
        />
        {named && (
          <TokenName names={names} className="mt-2 text-sm group-hover:underline group-hover:underline-offset-4" />
        )}
        <span className={`${named ? '' : 'mt-2 '}flex items-baseline justify-between gap-2`}>
          <span
            className={`font-mono text-sm ${named ? 'text-muted' : 'group-hover:underline group-hover:underline-offset-4'}`}
          >
            {copied ? 'Copied' : label}
          </span>
          <span className="text-sm tabular-nums">{percent.format(share)}</span>
        </span>
      </button>
      <p className="flex items-baseline gap-2 text-sm text-muted tabular-nums">
        {badge && (
          <span className="rounded-sm border border-rule px-1 text-xs font-semibold tracking-wide text-ink uppercase">
            {badge}
          </span>
        )}
        {countText}
      </p>
      <span aria-live="polite" className="sr-only">
        {copied ? `${value} copied` : ''}
      </span>
    </li>
  )
}
