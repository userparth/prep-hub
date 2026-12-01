// Dates are local calendar days as 'YYYY-MM-DD' strings.

export function toKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, n: number): string {
  const d = fromKey(key)
  d.setDate(d.getDate() + n)
  return toKey(d)
}

export function diffDays(a: string, b: string): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000)
}

export function rangeKeys(start: string, end: string): string[] {
  const out: string[] = []
  for (let k = start; k <= end; k = addDays(k, 1)) out.push(k)
  return out
}

export function isSunday(key: string): boolean {
  return fromKey(key).getDay() === 0
}

export function pretty(key: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }): string {
  return fromKey(key).toLocaleDateString(undefined, opts)
}
