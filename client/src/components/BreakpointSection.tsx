import type { Breakpoint } from '../types.ts'
import Section from './Section.tsx'
import { integer, plural } from '../format.ts'
import { useCopy } from '../useCopy.ts'

interface Props {
  breakpoints: Breakpoint[]
  css: { stylesheets: number; variables: number }
}

export default function BreakpointSection({ breakpoints, css }: Props) {
  const widest = Math.max(...breakpoints.map((b) => b.px), 1)

  return (
    <Section
      title="Breakpoints"
      meta={`${breakpoints.length} ${breakpoints.length === 1 ? 'breakpoint' : 'breakpoints'} · ${plural(css.stylesheets, 'stylesheet')} · ${plural(css.variables, 'variable')}`}
      empty={breakpoints.length === 0}
      emptyText={
        css.stylesheets === 0
          ? 'No stylesheet could be read.'
          : `No width media queries in ${css.stylesheets === 1 ? 'the stylesheet' : `the ${integer.format(css.stylesheets)} stylesheets`}.`
      }
    >
      <p className="mt-5 max-w-3xl text-sm leading-relaxed text-muted">
        Viewport widths from the min-width and max-width conditions of the @media rules. em and rem count as 16px, as
        browsers do in media queries; a max-width 1px below a min-width is the same breakpoint. Each bar is as long as
        the width, against the widest.
      </p>

      <ul className="mt-6 divide-y divide-rule border-y border-rule">
        {breakpoints.map((breakpoint) => (
          <BreakpointRow key={breakpoint.px} breakpoint={breakpoint} widest={widest} />
        ))}
      </ul>
    </Section>
  )
}

function BreakpointRow({ breakpoint, widest }: { breakpoint: Breakpoint; widest: number }) {
  const value = `${breakpoint.px}px`
  const { copied, copy } = useCopy(value)
  return (
    <li className="grid grid-cols-[4.5rem_1fr_2.5rem] items-center gap-3 py-2 sm:grid-cols-[6rem_1fr_9rem] sm:gap-4">
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${value}`}
        className="text-left font-mono text-sm tabular-nums hover:underline hover:underline-offset-4"
      >
        {copied ? 'Copied' : value}
      </button>
      <div className="flex min-w-0 items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="h-3 bg-ink" style={{ width: `${(breakpoint.px / widest) * 100}%` }} />
        </div>
        {/* Fixed width, so every bar has the same room and the same scale. */}
        <span className="flex w-24 shrink-0 justify-end gap-1">
          {breakpoint.queries.map((kind) => (
            <span key={kind} className="rounded-sm border border-rule px-1 text-xs font-semibold tracking-wide uppercase">
              {kind}
            </span>
          ))}
        </span>
      </div>
      <span className="text-right text-sm text-muted tabular-nums">
        <span className="sm:hidden">×{integer.format(breakpoint.count)}</span>
        <span className="hidden sm:inline">
          {integer.format(breakpoint.count)} {breakpoint.count === 1 ? 'media query' : 'media queries'}
        </span>
      </span>
    </li>
  )
}
