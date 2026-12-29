// Counts item win rates from Valve's own list of matches. Only heroes, items and results are kept, never who played.
import { DETAILS, FINISHED, HERO_BY_DOTA } from './details.ts'
import { day } from './dates.ts'
import { json, sleep } from './net.ts'

const API = 'https://api.steampowered.com/IDOTA2Match_570/'
/** Shorter runs are never wins, and would make late items look better than they are. */
export const MIN_SECONDS = 30 * 60
export const KEEP_DAYS = 7
export const MIN_RUNS = 60
const DAILY_REQUESTS = 200, FIRST_REQUESTS = 700
/** Net worth steps. Runs are compared with others that had about as much gold. */
const BANDS = [14_000, 18_000, 22_000, 26_000, 30_000]

export interface Match {
  match_seq_num: number; start_time: number; duration: number; radiant_win: boolean; game_mode: number; lobby_type: number
  players: ({ hero_id: number; net_worth?: number; aghanims_scepter?: number } & Record<string, unknown>)[]
}
/** Runs and wins for each net worth step: [runs, wins, runs, wins, ...] */
type Bands = number[]
export interface Day { runs: number; heroes: Record<string, { all: Bands; items: Record<string, Bands> }> }
export type Days = Record<string, Day>

const empty = (): Bands => Array(2 * (BANDS.length + 1)).fill(0)

export function count(days: Days, matches: Iterable<Match>) {
  for (const m of matches) {
    if (m.game_mode !== 19 || m.lobby_type !== 12 || m.duration < MIN_SECONDS) continue
    const d = days[day(m.start_time)] ??= { runs: 0, heroes: {} }
    d.runs++
    for (const p of m.players) {
      const id = HERO_BY_DOTA.get(p.hero_id)
      if (!id) continue
      const h = d.heroes[id] ??= { all: empty(), items: {} }
      const at = 2 * BANDS.filter(b => (p.net_worth ?? 0) >= b).length
      const items = new Set([0, 1, 2, 3, 4, 5].map(n => DETAILS.itemIds[String(p['item_' + n])]).filter(k => k && FINISHED.has(k)))
      // a scepter that was used up still counts
      if (p.aghanims_scepter) items.add('ultimate_scepter')
      for (const b of [h.all, ...[...items].map(k => h.items[k] ??= empty())]) { b[at]++; if (m.radiant_win) b[at + 1]++ }
    }
  }
}

const add = (a: Bands, b: Bands) => a.map((n, i) => n + b[i])
const total = (b: Bands) => b.reduce((n, x, i) => i % 2 ? n : n + x, 0)

/**
 * Win rate of each item for each hero, best first. Richer teams win more, so a plain rate flatters expensive items.
 * This takes the rate at each net worth step and averages the steps the way the hero's runs are spread over them.
 * A step with few runs leans on the hero's own rate there.
 */
export function itemRates(days: Days): Record<string, [string, number, number][]> {
  const LEAN = 20
  return Object.fromEntries(Object.keys(DETAILS.heroes).map(id => {
    let all = empty()
    const items: Record<string, Bands> = {}
    for (const d of Object.values(days)) {
      const h = d.heroes[id]
      if (!h) continue
      all = add(all, h.all)
      for (const [k, b] of Object.entries(h.items)) items[k] = add(items[k] ?? empty(), b)
    }
    const runs = total(all)
    const rates = Object.entries(items).filter(([, b]) => total(b) >= MIN_RUNS).map(([k, b]) => {
      let rate = 0
      for (let i = 0; i < all.length; i += 2) if (all[i]) rate += all[i] / runs * (b[i + 1] + LEAN * all[i + 1] / all[i]) / (b[i] + LEAN)
      return [k, Math.round(rate * 1000) / 10, total(b)] as [string, number, number]
    })
    return [id, rates.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))]
  }))
}

export const prune = (days: Days, now: number): Days => Object.fromEntries(Object.entries(days).filter(([d]) => d > day(now - KEEP_DAYS * 86_400)))

/** Reads matches spread evenly over the time since the last run, and adds them to the days. */
export async function collect(days: Days, key: string, last: number | null): Promise<number> {
  const call = async (method: string, query: string) => (await json(`${API}${method}/v1/?key=${encodeURIComponent(key)}&${query}`, 'Steam ' + method)).result
  const batch = async (seq: number): Promise<Match[]> => (await call('GetMatchHistoryBySequenceNum', `start_at_match_seq_num=${Math.round(seq)}&matches_requested=100`)).matches ?? []
  const newest = Math.max(...(await call('GetMatchHistory', 'matches_requested=10')).matches.map((m: Match) => m.match_seq_num))
  const end = newest - 5_000
  // how many matches a day, to know where a week ago is
  const [a, b] = [(await batch(end - 4_000_000))[0], (await batch(end))[0]]
  const perDay = 4_000_000 / (b.start_time - a.start_time) * 86_400
  const start = Math.max(last ?? 0, end - KEEP_DAYS * perDay)
  const requests = last && start === last ? DAILY_REQUESTS : FIRST_REQUESTS
  const step = Math.max(100, (end - start) / requests)
  let failed = 0
  for (let seq = start; seq < end; seq += step) {
    try { count(days, await batch(seq)) } catch (e) { if (++failed > 10) throw e }
    await sleep(700)
  }
  return end
}
