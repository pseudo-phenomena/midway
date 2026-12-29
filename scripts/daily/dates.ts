/** Unix seconds to 2026-12-28, in UTC. */
export const day = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10)

/** Unix seconds to "Dec 13 to 15" or "Dec 30 to Jan 5". */
export function span(from: number, to: number): string {
  const part = (s: number, o: Intl.DateTimeFormatOptions) => new Date(s * 1000).toLocaleDateString('en-US', { timeZone: 'UTC', ...o })
  const month = part(from, { month: 'short' }), a = month + ' ' + part(from, { day: 'numeric' })
  if (day(from) === day(to)) return a
  return a + ' to ' + (month === part(to, { month: 'short' }) ? '' : part(to, { month: 'short' }) + ' ') + part(to, { day: 'numeric' })
}
