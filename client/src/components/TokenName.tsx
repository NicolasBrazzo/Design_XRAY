/**
 * The name of the site's own variable for a value ("--color-primary"), and "+2" when more
 * variables hold the same value: all of them are in the tooltip. Nothing without names.
 */
export default function TokenName({ names, className = '' }: { names?: string[]; className?: string }) {
  if (!names || names.length === 0) return null
  const [first, ...others] = names
  return (
    <span title={names.join('\n')} className={`flex min-w-0 items-baseline gap-1 font-mono ${className}`}>
      <span className="truncate">{first}</span>
      {others.length > 0 && <span className="shrink-0 text-muted">+{others.length}</span>}
    </span>
  )
}
