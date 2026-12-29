// What people carry more than a few days ago, from the same runs as the item win rates.
import type { Days } from './steam.ts'

/** Days that count as now. The rest of the week is what they are compared with. */
const NOW = 2
const total = (b: number[]) => b.reduce((n, x, i) => i % 2 ? n : n + x, 0)

interface Tally { runs: number; items: Record<string, number> }
function tally(days: Days, dates: string[]): Record<string, Tally> {
  const out: Record<string, Tally> = {}
  for (const d of dates) for (const [id, h] of Object.entries(days[d].heroes)) {
    const t = out[id] ??= { runs: 0, items: {} }
    t.runs += total(h.all)
    for (const [k, b] of Object.entries(h.items)) t.items[k] = (t.items[k] ?? 0) + total(b)
  }
  return out
}

/** Items carried more often than before, by more than chance explains: [item, percent now, percent before]. */
function rising(now: Tally, before: Tally): [string, number, number][] {
  if (!now?.runs || !before?.runs) return []
  return Object.entries(now.items).flatMap(([k, n]) => {
    const a = n / now.runs, b = (before.items[k] ?? 0) / before.runs, both = (n + (before.items[k] ?? 0)) / (now.runs + before.runs)
    const chance = Math.sqrt(both * (1 - both) * (1 / now.runs + 1 / before.runs))
    return a > b && a >= 0.02 && a - b > 3 * chance ? [[k, Math.round(a * 1000) / 10, Math.round(b * 1000) / 10] as [string, number, number]] : []
  }).sort((x, y) => (y[1] - y[2]) - (x[1] - x[2]) || x[0].localeCompare(y[0]))
}

const everyone = (t: Record<string, Tally>): Tally => {
  const out: Tally = { runs: 0, items: {} }
  for (const h of Object.values(t)) { out.runs += h.runs; for (const [k, n] of Object.entries(h.items)) out.items[k] = (out.items[k] ?? 0) + n }
  return out
}

export function trends(days: Days) {
  const dates = Object.keys(days).sort(), now = tally(days, dates.slice(-NOW)), before = tally(days, dates.slice(0, -NOW))
  const builds = Object.keys(now).map(id => {
    const up = rising(now[id], before[id])
    // the six items most of this hero's players carry right now
    const items = Object.entries(now[id].items).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6).map(([k]) => k)
    const fresh = up.map(u => u[0]).filter(k => items.includes(k))
    return { id, items, up: fresh, by: up.filter(u => fresh.includes(u[0])).reduce((n, u) => n + u[1] - u[2], 0) }
  }).sort((a, b) => b.by - a.by || a.id.localeCompare(b.id))
  return {
    items: rising(everyone(now), everyone(before)).slice(0, 6),
    /** Every hero, the ones whose build moved most first: [hero, items, the ones on the rise] */
    builds: builds.map(b => [b.id, b.items, b.up] as [string, string[], string[]])
  }
}
