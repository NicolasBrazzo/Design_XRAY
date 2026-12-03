import { useEffect, useState } from 'react'

/** Copies a value to the clipboard; `copied` stays true for 1.5 seconds, for the "Copied" label. */
export function useCopy(value: string) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(id)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      // Clipboard not available (e.g. page not focused): nothing to do.
    }
  }

  return { copied, copy }
}
