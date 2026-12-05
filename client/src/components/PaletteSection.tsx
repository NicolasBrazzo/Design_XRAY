import { useId, useState, type ReactNode } from 'react'
import type { ColorReport, ColorRole, ColorSource, ColorToken, Confidence } from '../types.ts'
import Section from './Section.tsx'
import TokenName from './TokenName.tsx'
import { integer, percent, plural } from '../format.ts'
import { useCopy } from '../useCopy.ts'

const ROLES: { role: ColorRole; label: string }[] = [
  { role: 'background', label: 'Background' },
  { role: 'surface', label: 'Surface' },
  { role: 'text', label: 'Text' },
  { role: 'text-muted', label: 'Muted text' },
  { role: 'border', label: 'Border' },
  { role: 'primary', label: 'Primary' },
]
const ROLE_LABEL = Object.fromEntries(ROLES.map(({ role, label }) => [role, label])) as Record<ColorRole, string>

const SOURCES: { source: ColorSource; unit: string }[] = [
  { source: 'background', unit: 'background' },
  { source: 'text', unit: 'text element' },
  { source: 'border', unit: 'border' },
  { source: 'icon', unit: 'SVG icon' },
]

/** Where the evidence panel opens: under the block that was clicked. */
type Block = 'roles' | 'scales' | 'all'
type Selection = { hex: string; block: Block } | null

export default function PaletteSection({ colors }: { colors: ColorReport }) {
  const { tokens, distinct } = colors
  const [selected, setSelected] = useState<Selection>(null)
  const panelId = useId()

  const byRole = (role: ColorRole) => tokens.find((t) => t.roles.includes(role))
  const scales = familiesOf(tokens)
  const open = (hex: string, block: Block) =>
    setSelected((current) => (current?.hex === hex && current.block === block ? null : { hex, block }))
  const panelFor = (block: Block) => {
    const token = selected?.block === block ? tokens.find((t) => t.hex === selected.hex) : undefined
    return token && <Evidence id={panelId} token={token} onClose={() => setSelected(null)} />
  }
  const swatchProps = (token: ColorToken, block: Block) => ({
    active: selected?.hex === token.hex && selected.block === block,
    panelId,
    onClick: () => open(token.hex, block),
  })

  return (
    <Section
      title="Colors"
      meta={`${plural(tokens.length, 'token')} from ${plural(distinct, 'color')}`}
      empty={tokens.length === 0}
      emptyText="No color found on the page."
    >
      <p className="mt-5 max-w-3xl text-sm leading-relaxed text-muted">
        Backgrounds, text, borders and SVG icons in one palette. Semi-transparent colors are composed on what is
        behind them; colors the eye cannot tell apart (ΔE under 2.5) are one token. Roles and names are guesses from
        where each color is used: click a color to see the evidence and how sure the guess is.
      </p>

      <h3 className="mt-8 text-sm font-semibold">Roles</h3>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
        {ROLES.map(({ role, label }) => {
          const token = byRole(role)
          return (
            <li key={role}>
              {token ? (
                <SwatchButton token={token} {...swatchProps(token, 'roles')}>
                  <span className="mt-2 block text-sm font-semibold">{label}</span>
                  <TokenLabel token={token} />
                  <ConfidenceMark confidence={token.confidence} short className="mt-1" />
                </SwatchButton>
              ) : (
                <>
                  <span aria-hidden className="block aspect-4/3 rounded-md border border-dashed border-rule" />
                  <span className="mt-2 block text-sm font-semibold">{label}</span>
                  <span className="block text-sm text-muted">Not found</span>
                </>
              )}
            </li>
          )
        })}
      </ul>
      {panelFor('roles')}

      {scales.length > 0 && (
        <>
          <h3 className="mt-12 text-sm font-semibold">Scales</h3>
          <p className="text-sm text-muted">
            Colors of the same hue, from light to dark. Steps follow the lightness of a reference gray scale, so the same
            step is about as light in every family.
          </p>
          <div className="mt-4 space-y-5">
            {scales.map(([family, members]) => (
              <div key={family} className="sm:flex sm:items-start sm:gap-4">
                <p className="mb-2 w-20 shrink-0 text-sm font-medium capitalize sm:mt-3 sm:mb-0">{family}</p>
                <ul className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-1">
                  {members.map((token) => (
                    <li key={token.hex}>
                      <ScaleStep token={token} {...swatchProps(token, 'scales')} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {panelFor('scales')}
        </>
      )}

      <h3 className="mt-12 text-sm font-semibold">All colors</h3>
      <p className="text-sm text-muted">Most used first. A use is one element drawing the color as a background, text, border or icon.</p>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
        {tokens.map((token) => (
          <li key={token.hex}>
            <SwatchButton token={token} {...swatchProps(token, 'all')}>
              <TokenLabel token={token} className="mt-2" />
              <span className="block text-sm text-muted tabular-nums">{plural(token.count, 'use')}</span>
            </SwatchButton>
          </li>
        ))}
      </ul>
      {panelFor('all')}
    </Section>
  )
}

/** Families with at least two colors, in palette order; inside each, light to dark. */
function familiesOf(tokens: ColorToken[]): [string, ColorToken[]][] {
  const families = new Map<string, ColorToken[]>()
  for (const token of tokens) families.set(token.family, [...(families.get(token.family) ?? []), token])
  return [...families]
    .filter(([, members]) => members.length >= 2)
    .map(([family, members]) => [family, [...members].sort((a, b) => a.step - b.step || a.hex.localeCompare(b.hex))])
}

interface SwatchProps {
  token: ColorToken
  active: boolean
  panelId: string
  onClick: () => void
  children?: ReactNode
}

function SwatchButton({ token, active, panelId, onClick, children }: SwatchProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={active}
      aria-controls={active ? panelId : undefined}
      aria-label={`${token.names[0] ?? token.name}, ${token.hex}: show the evidence`}
      className="group block w-full text-left"
    >
      <span
        aria-hidden
        className={`block aspect-4/3 rounded-md ring-inset transition-transform group-active:scale-[0.98] ${
          active ? 'ring-2 ring-ink outline-2 outline-offset-2 outline-ink' : 'ring-1 ring-black/10'
        }`}
        style={{ backgroundColor: token.hex }}
      />
      {children}
    </button>
  )
}

function ScaleStep({ token, active, panelId, onClick }: SwatchProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={active}
      aria-controls={active ? panelId : undefined}
      aria-label={`${token.family} ${token.step}, ${token.hex}: show the evidence`}
      title={[token.names[0], token.hex].filter(Boolean).join('\n')}
      className="group block w-full text-left"
    >
      <span
        aria-hidden
        className={`block h-12 rounded-sm ring-inset ${active ? 'ring-2 ring-ink outline-2 outline-offset-2 outline-ink' : 'ring-1 ring-black/10'}`}
        style={{ backgroundColor: token.hex }}
      />
      <span className="mt-1 block text-xs text-muted tabular-nums group-hover:text-ink">{token.step}</span>
    </button>
  )
}

/** The site's name when it has one, otherwise the generated one; the hex below. */
function TokenLabel({ token, className = '' }: { token: ColorToken; className?: string }) {
  return (
    <span className={`block ${className}`}>
      {token.names.length > 0 ? (
        <TokenName names={token.names} className="text-sm group-hover:underline group-hover:underline-offset-4" />
      ) : (
        <span className="block truncate font-mono text-sm group-hover:underline group-hover:underline-offset-4">
          {token.name}
        </span>
      )}
      <span className="block font-mono text-sm text-muted">{token.hex}</span>
    </span>
  )
}

const FILLED: Record<Confidence, number> = { high: 3, medium: 2, low: 1 }

/**
 * No color in the UI (the only colors on screen are the site's): filled dots say how sure.
 * `short` drops the word "confidence", for the narrow role cards.
 */
function ConfidenceMark({ confidence, short = false, className = '' }: { confidence: Confidence; short?: boolean; className?: string }) {
  return (
    <span className={`flex items-center gap-1.5 text-sm ${className}`} title={`${confidence} confidence`}>
      <span aria-hidden className="flex gap-0.5">
        {[1, 2, 3].map((dot) => (
          <span
            key={dot}
            className={`size-1.5 rounded-full ${dot <= FILLED[confidence] ? 'bg-ink' : 'ring-1 ring-ink ring-inset'}`}
          />
        ))}
      </span>
      <span className="text-muted">
        {confidence}
        {short ? <span className="sr-only"> confidence</span> : ' confidence'}
      </span>
    </span>
  )
}

function Evidence({ id, token, onClose }: { id: string; token: ColorToken; onClose: () => void }) {
  const { copied, copy } = useCopy(token.hex)
  const title = token.names[0] ?? token.name
  const sources = SOURCES.filter(({ source }) => token.usage[source] > 0)

  return (
    <div id={id} role="region" aria-label={`Evidence for ${title}`} className="mt-6 rounded-lg bg-paper p-5 ring-1 ring-rule sm:p-6">
      <div className="flex flex-wrap items-start gap-x-5 gap-y-4">
        <span aria-hidden className="block size-16 shrink-0 sm:size-20 rounded-md ring-1 ring-black/10 ring-inset" style={{ backgroundColor: token.hex }} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-mono text-lg font-semibold">{title}</p>
          <p className="text-sm text-muted">
            {token.roles.length > 0
              ? token.roles.map((role) => ROLE_LABEL[role]).join(' · ')
              : `${token.family}-${token.step}, no role`}
            {token.names.length > 0 && ` · generated name: ${token.name}`}
          </p>
          <ConfidenceMark confidence={token.confidence} className="mt-2" />
        </div>
        <div className="flex basis-full items-center gap-3 sm:basis-auto">
          <button
            type="button"
            onClick={copy}
            className="rounded-md bg-ink px-4 py-2 font-mono text-sm text-paper transition-opacity hover:opacity-85"
          >
            {copied ? 'Copied' : `Copy ${token.hex}`}
          </button>
          <button type="button" onClick={onClose} className="text-sm underline decoration-rule underline-offset-4 hover:decoration-ink">
            Close
          </button>
          <span aria-live="polite" className="sr-only">
            {copied ? `${token.hex} copied` : ''}
          </span>
        </div>
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Fact title="Why">
          <ul className="space-y-1.5">
            {token.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </Fact>

        <Fact title="Where it is used">
          <ul className="space-y-1">
            {sources.map(({ source, unit }) => (
              <li key={source}>{plural(token.usage[source], unit)}</li>
            ))}
            {token.interactive > 0 && <li>{plural(token.interactive, 'element')} inside links and buttons</li>}
            {token.area > 0 && <li>{percent.format(token.areaShare)} of the background area</li>}
            {token.characters > 0 && (
              <li>
                {integer.format(token.characters)} characters, {percent.format(token.characterShare)} of the text
              </li>
            )}
          </ul>
          {token.examples.length > 0 && (
            <>
              <p className="mt-3 text-muted">For example</p>
              <ul className="font-mono text-xs">
                {token.examples.map((selector) => (
                  <li key={selector} className="truncate">
                    {selector}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Fact>

        <Fact title={token.variants.length > 1 ? `Grouped colors (${token.variants.length})` : 'Grouped colors'}>
          {token.variants.length > 1 ? (
            <ul className="space-y-1.5">
              {token.variants.map((variant) => (
                <li key={variant.hex} className="flex items-center gap-2">
                  <span aria-hidden className="size-4 shrink-0 rounded-sm ring-1 ring-black/10 ring-inset" style={{ backgroundColor: variant.hex }} />
                  <span className="font-mono">{variant.hex}</span>
                  <span className="text-muted tabular-nums">{plural(variant.count, 'use')}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Only this color: no near-identical one on the page.</p>
          )}
          {token.names.length > 1 && (
            <>
              <p className="mt-3 text-muted">CSS variables</p>
              <ul className="font-mono text-xs">
                {token.names.map((name) => (
                  <li key={name} className="truncate">
                    {name}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Fact>
      </div>
    </div>
  )
}

function Fact({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="text-sm">
      <h4 className="mb-2 font-semibold">{title}</h4>
      {children}
    </div>
  )
}
