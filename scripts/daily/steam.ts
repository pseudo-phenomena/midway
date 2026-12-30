// Counts item win rates from Valve's own list of matches. Only heroes, items and results are kept, never who played.
import { type Bands, compare, players, round } from './compare.ts'
import { DETAILS, FINISHED, HERO_BY_DOTA, IDS } from './details.ts'
import { day } from './dates.ts'
import { addRun, REAL_RUN, type Rates } from './rates.ts'
import { json, sleep, TooFast } from './net.ts'

const API = 'https://api.steampowered.com/IDOTA2Match_570/'
/** Shorter runs are never wins, and would make late items look better than they are. */
export const MIN_SECONDS = 30 * 60
export const KEEP_DAYS = 7
/** An item needs this many runs with a hero, and this share of the hero's runs. Otherwise rare lucky builds win. */
export const MIN_RUNS = 40, MIN_SHARE = 0.02
/** For each day since the last run, and at most in one run: about 3 and a half hours every 6 hours. That is about a third of all matches. */
const DAILY_REQUESTS = 11_200, MOST_REQUESTS = 2_800
/** Steam answers about one request every 3 seconds, and refuses some even then. There is no hurry. */
const PAUSE = 4_000
/** Net worth steps. Runs are compared with others that had about as much gold. */
const BANDS = [14_000, 18_000, 22_000, 26_000, 30_000]

export interface Match {
  match_seq_num: number; start_time: number; duration: number; radiant_win: boolean; game_mode: number; lobby_type: number
  players: ({ hero_id: number; net_worth?: number; aghanims_scepter?: number } & Record<string, unknown>)[]
}
export interface Day { runs: number; heroes: Record<string, { all: Bands; items: Record<string, Bands> }> }
export type Days = Record<string, Day>

const empty = (): Bands => Array(2 * (BANDS.length + 1)).fill(0)

/**
 * Longer runs count for the items. If given, `rates` gets every real run.
 * A run belongs to the day it finished. By the day it started, a new day would only have the short runs at first, which are mostly losses.
 */
export function count(days: Days, matches: Iterable<Match>, rates?: Rates) {
  for (const m of matches) {
    if (m.game_mode !== 19 || m.lobby_type !== 12) continue
    const date = day(m.start_time + m.duration)
    if (rates && m.duration >= REAL_RUN) for (const p of m.players) { const id = HERO_BY_DOTA.get(p.hero_id); if (id) addRun(rates, date, id, 1, m.radiant_win ? 1 : 0) }
    if (m.duration < MIN_SECONDS) continue
    const d = days[date] ??= { runs: 0, heroes: {} }
    d.runs++
    for (const p of m.players) {
      const id = HERO_BY_DOTA.get(p.hero_id)
      if (!id) continue
      const h = d.heroes[id] ??= { all: empty(), items: {} }
      const at = 2 * BANDS.filter(b => (p.net_worth ?? 0) >= b).length
      const items = new Set([0, 1, 2, 3, 4, 5].map(n => IDS.items[String(p['item_' + n])]).filter(k => k && FINISHED.has(k)))
      // a scepter that was used up still counts
      if (p.aghanims_scepter) items.add('ultimate_scepter')
      for (const b of [h.all, ...[...items].map(k => h.items[k] ??= empty())]) { b[at]++; if (m.radiant_win) b[at + 1]++ }
    }
  }
}

const add = (a: Bands, b: Bands) => a.map((n, i) => n + b[i])
const total = players
/** Runs with and without an item it takes for a fair comparison. */
const ITEM_SURE = 150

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
    const rates = Object.entries(items).filter(([, b]) => total(b) >= Math.max(MIN_RUNS, runs * MIN_SHARE)).map(([k, b]) => {
      let rate = 0
      for (let i = 0; i < all.length; i += 2) if (all[i]) rate += all[i] / runs * (b[i + 1] + LEAN * all[i + 1] / all[i]) / (b[i] + LEAN)
      return [k, Math.round(rate * 1000) / 10, total(b)] as [string, number, number]
    })
    return [id, rates.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))]
  }))
}

/** [item, change in win rate, percent of runs that had it, runs] */
export type ItemChange = [string, number, number, number]
/** For each hero, the win rate with each item minus the win rate without it at equal gold, best first. */
export function itemChanges(days: Days): Record<string, ItemChange[]> {
  return Object.fromEntries(Object.keys(DETAILS.heroes).map(id => {
    let all = empty()
    const items: Record<string, Bands> = {}
    for (const h of Object.values(days).map(d => d.heroes[id])) {
      if (!h) continue
      all = add(all, h.all)
      for (const [k, b] of Object.entries(h.items)) items[k] = add(items[k] ?? empty(), b)
    }
    const runs = total(all)
    return [id, Object.entries(items).flatMap(([k, b]): ItemChange[] => {
      const { change, sure } = compare(b, all), n = total(b)
      return sure < ITEM_SURE || n < runs * MIN_SHARE ? [] : [[k, change, round(100 * n / runs), n]]
    }).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))]
  }))
}

export const prune = (days: Days, now: number): Days => Object.fromEntries(Object.entries(days).filter(([d]) => d > day(now - KEEP_DAYS * 86_400)))

/**
 * Reads matches spread evenly over the time since the last run, and adds them to the days.
 * When Steam says it is asked too often, this rests, asks for the same matches again and goes slower from then on.
 * Other single failures are skipped. If time runs out or Steam stops answering, this returns how far it got
 * and the next run goes on from there.
 */
export async function collect(days: Days, key: string, last: number | null, { minutes = 240, pause = PAUSE, rest = 5_000, most = MOST_REQUESTS, rates = undefined as Rates | undefined } = {}): Promise<number> {
  const call = async (method: string, query: string, tries?: number) => (await json(`${API}${method}/v1/?key=${encodeURIComponent(key)}&${query}`, 'Steam ' + method, tries)).result
  const batch = async (seq: number, tries?: number): Promise<Match[]> => (await call('GetMatchHistoryBySequenceNum', `start_at_match_seq_num=${Math.round(seq)}&matches_requested=100`, tries))?.matches ?? []
  const latest: Match[] = (await call('GetMatchHistory', 'matches_requested=10', 6))?.matches ?? []
  if (!latest.length) throw new Error('Steam GetMatchHistory sent no matches')
  const end = Math.max(...latest.map(m => m.match_seq_num)) - 5_000
  if (!Number.isFinite(end)) throw new Error('Steam GetMatchHistory sent no match_seq_num')
  // how many matches a day, to know where a week ago is
  const [a, b] = [(await batch(end - 4_000_000, 6))[0], (await batch(end, 6))[0]]
  if (!a || !b) throw new Error('Steam sent no matches to measure a day with')
  const perDay = 4_000_000 / (b.start_time - a.start_time) * 86_400
  const start = Math.max(last ?? 0, end - KEEP_DAYS * perDay)
  const requests = Math.min(most, DAILY_REQUESTS * (end - start) / perDay)
  const step = Math.max(100, (end - start) / requests), stop = Date.now() + minutes * 60_000
  let seq = start, worked = 0, failed = 0, inARow = 0, rests = 0, resting = 0, gap = pause, why = ''
  while (seq < end && Date.now() < stop && inARow < 8) {
    try {
      count(days, await batch(seq, 1), rates); worked++; inARow = 0; resting = 0
      // back to normal speed, but slowly
      gap = Math.max(pause, gap * 0.97)
    } catch (e) {
      if (e instanceof TooFast) {
        rests++
        gap = Math.min(30_000, gap * 1.5)
        resting = Math.min(60_000, Math.max(rest, resting * 2, e.wait))
        await sleep(Math.min(resting, Math.max(0, stop - Date.now())))
        continue
      }
      failed++; inARow++; why = e instanceof Error ? e.message : String(e)
    }
    seq += step
    // an outage gets a little time to pass
    await sleep(inARow ? rest * inARow : gap)
  }
  if (!worked && failed) throw new Error(`Steam failed ${failed} times in a row: ${why}`)
  console.log(`::notice::Steam answered ${worked} of ${worked + failed} requests, asked us to slow down ${rests} times, and covered ${Math.round(Math.min(1, (seq - start) / (end - start)) * 100)}% of the time since the last run${why && '. Last failure: ' + why}`)
  // the ones that failed at the end are asked again next time
  return Math.min(end, seq - inARow * step)
}
