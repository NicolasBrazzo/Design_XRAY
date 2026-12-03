import type { ShadowCount, ShadowReport } from '../types.ts'
import Section from './Section.tsx'
import TokenName from './TokenName.tsx'
import { plural } from '../format.ts'
import { useCopy } from '../useCopy.ts'

export default function ShadowSection({ shadows }: { shadows: ShadowReport }) {
  const { levels, other } = shadows
  const distinct = levels.reduce((sum, l) => sum + l.shadows.length, 0) + other.length
  return (
    <Section
      title="Shadows"
      meta={`${distinct} ${distinct === 1 ? 'shadow' : 'shadows'} · ${levels.length} depth ${levels.length === 1 ? 'level' : 'levels'}`}
      empty={distinct === 0}
      emptyText="No element has a visible shadow."
    >
      {levels.length > 0 && (
        <ul className="mt-8 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {levels.map((level) => {
            const [main] = level.shadows
            const variants = level.shadows.length - 1
            return (
              <li key={level.level}>
                <ShadowSample shadow={main} className="h-28 rounded-md" />
                <p className="mt-4 flex items-baseline justify-between gap-2">
                  <span className="font-semibold">Level {level.level}</span>
                  <span className="text-sm text-muted tabular-nums">{plural(level.count, 'element')}</span>
                </p>
                <TokenName names={main.names} className="text-sm" />
                <p className="text-sm text-muted tabular-nums">
                  Reaches {main.depth}px
                  {variants > 0 && ` · ${variants} similar ${variants === 1 ? 'shadow' : 'shadows'}`}
                </p>
                <CopyCss css={main.css} />
              </li>
            )
          })}
        </ul>
      )}

      {other.length > 0 && (
        <div className="mt-12">
          <h3 className="text-sm font-semibold">Inset and ring shadows</h3>
          <p className="text-sm text-muted">They do not lift the element: rings draw an outline, inset shadows a hollow.</p>
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
            {other.map((shadow) => (
              <li key={shadow.css}>
                <ShadowSample shadow={shadow} className="aspect-4/3 rounded-md" />
                <p className="mt-3 flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold capitalize">{shadow.kind}</span>
                  <span className="text-muted tabular-nums">{plural(shadow.count, 'element')}</span>
                </p>
                <TokenName names={shadow.names} className="text-sm" />
                <CopyCss css={shadow.css} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  )
}

/** A paper card wearing the site's shadow, exactly as the browser computed it. */
function ShadowSample({ shadow, className }: { shadow: ShadowCount; className: string }) {
  return <div aria-hidden className={`bg-paper ${className}`} style={{ boxShadow: shadow.css }} />
}

function CopyCss({ css }: { css: string }) {
  const { copied, copy } = useCopy(css)
  return (
    <button
      type="button"
      onClick={copy}
      title={css}
      aria-label="Copy the box-shadow value"
      className="mt-1 block w-full truncate text-left font-mono text-xs text-muted hover:text-ink hover:underline hover:underline-offset-4"
    >
      {copied ? 'Copied' : css}
    </button>
  )
}
