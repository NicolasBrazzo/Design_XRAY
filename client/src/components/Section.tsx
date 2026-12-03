import { useId, type ReactNode } from 'react'

interface Props {
  title: string
  /** Short summary on the right of the title ("12 colors"); hidden when the section is empty. */
  meta?: ReactNode
  empty: boolean
  emptyText: string
  children: ReactNode
}

/** One part of the report: title with a rule below, then the content or a line saying there is none. */
export default function Section({ title, meta, empty, emptyText, children }: Props) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="mt-16">
      <div className="flex items-baseline justify-between gap-4 border-b border-ink pb-3">
        <h2 id={headingId} className="text-2xl font-bold tracking-tight">
          {title}
        </h2>
        {!empty && meta && <p className="text-right text-sm text-muted tabular-nums">{meta}</p>}
      </div>
      {empty ? <p className="mt-5 text-muted">{emptyText}</p> : children}
    </section>
  )
}
