export const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 })
export const integer = new Intl.NumberFormat('en-US')

/** "1 element", "12 elements". */
export function plural(count: number, unit: string) {
  return `${integer.format(count)} ${count === 1 ? unit : `${unit}s`}`
}
