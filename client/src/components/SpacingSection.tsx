import type { LengthCount, SpacingReport } from '../types.ts'
import Section from './Section.tsx'
import { integer, percent, plural } from '../format.ts'
import { useCopy } from '../useCopy.ts'

export default function SpacingSection({ spacing }: { spacing: SpacingReport }) {
  const { base, baseShare, scale, offScale } = spacing
  const distinct = scale.length + offScale.length

  return (
    <Section
      title="Spacing"
      meta={
        base === null
          ? 'No base unit'
          : `Base unit ${base}px · ${percent.format(baseShare)} of the values`
      }
      empty={distinct === 0}
      emptyText="No element has padding, margin or gap."
    >
      <p className="mt-5 max-w-3xl text-sm leading-relaxed text-muted">
        {base === null
          ? 'No unit between 2 and 8 px explains at least 80% of the padding, margin and gap values, so every value is listed.'
          : `${percent.format(baseShare)} of the padding, margin and gap values are multiples of ${base}px: they form the scale. The others are listed apart.`}{' '}
        Each bar is as long as the value.
      </p>

      <ul className="mt-6 divide-y divide-rule border-y border-rule">
        {scale.map((value) => (
          <ScaleRow key={value.px} value={value} base={base} />
        ))}
      </ul>

      {offScale.length > 0 && (
        <div className="mt-10">
          <h3 className="text-sm font-semibold">Off the scale</h3>
          <p className="text-sm text-muted">Not multiples of {base}px. Margins set to auto often land here.</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {offScale.map((value) => (
              <li
                key={value.px}
                className="rounded-sm border border-rule bg-paper px-2 py-1 font-mono text-sm tabular-nums"
              >
                {value.px}px <span className="text-muted">×{integer.format(value.count)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  )
}

function ScaleRow({ value, base }: { value: LengthCount; base: number | null }) {
  const { copied, copy } = useCopy(`${value.px}px`)
  return (
    <li className="grid grid-cols-[5rem_1fr_auto] items-center gap-4 py-2 sm:grid-cols-[6rem_1fr_9rem]">
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${value.px}px`}
        className="text-left font-mono text-sm tabular-nums hover:underline hover:underline-offset-4"
      >
        {copied ? 'Copied' : `${value.px}px`}
        {base !== null && !copied && <span className="ml-1 text-muted">×{Math.round(value.px / base)}</span>}
      </button>
      <div className="h-3 min-w-0 overflow-hidden">
        <div className="h-full max-w-full bg-ink" style={{ width: value.px }} />
      </div>
      <span className="text-right text-sm text-muted tabular-nums">{plural(value.count, 'element')}</span>
    </li>
  )
}
