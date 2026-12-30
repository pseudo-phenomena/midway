// Win rate of every hero on every day of the event, all runs and every difficulty.
// The Steam job counts them as it reads. The days before it did come from OpenDota's public database.
// OpenDota gives up on big questions and counts them heavily against its limit, so each of those
// days is read as a few short slices spread over it, with a pause after each.
import { DETAILS, HERO_BY_DOTA } from './details.ts'
import { day } from './dates.ts'
import { json, sleep } from './net.ts'

const API = 'https://api.opendota.com/api/explorer?sql='
export const FIRST_DAY = '2026-12-10'
/** The last day OpenDota is asked about. Later days have far more runs from Steam. */
const LAST_DAY = '2026-12-28'
/** Hours a slice starts at, and how long it is. One minute is about 700 to 2,000 runs. */
const HOURS = Array.from({ length: 24 }, (_, h) => h), SLICE = 60
/** Matches take a while to show up there. */
const LAG = 2 * 3600

/** Which slices are in, and [runs, wins] for each hero. */
export interface RateDay { hours: number[]; heroes: Record<string, [number, number]> }
export type Rates = Record<string, RateDay>
const DAY = 86_400, start = (d: string) => Date.parse(d + 'T00:00:00Z') / 1000
/** Shorter than this, someone left before it began. */
export const REAL_RUN = 180
export function addRun(rates: Rates, date: string, hero: string, runs: number, wins: number) {
  const h = (rates[date] ??= { hours: [], heroes: {} }).heroes[hero] ??= [0, 0]
  h[0] += runs; h[1] += wins
}

const question = (from: number) => `select hero, count(*)::int n, sum(radiant_win::int)::int w from (select radiant_win, unnest(radiant_team) hero from (select radiant_win, radiant_team from public_matches where start_time >= ${from} and start_time < ${from + SLICE} and game_mode = 19 and lobby_type = 12 and duration >= ${REAL_RUN}) m) t group by hero`

/** Adds the slices that are still missing, newest first. A slice that fails is asked for again next time. */
export async function collectRates(rates: Rates, now = Date.now() / 1000, { minutes = 100, pause = 8_000 } = {}): Promise<void> {
  const stop = Date.now() + minutes * 60_000
  let worked = 0, failed = 0, inARow = 0
  for (let t = start(LAST_DAY); t >= start(FIRST_DAY); t -= DAY) {
    for (const hour of HOURS) {
      const from = t + hour * 3600
      if (from + SLICE + LAG > now || rates[day(t)]?.hours.includes(hour)) continue
      if (Date.now() > stop || inARow >= 8) break
      try {
        const { rows } = await json(API + encodeURIComponent(question(from)), 'OpenDota', 2) as { rows?: { hero: number; n: number; w: number }[] }
        const known = (rows ?? []).filter(r => HERO_BY_DOTA.has(r.hero))
        if (!known.length) throw new Error('OpenDota sent no runs')
        for (const { hero, n, w } of known) addRun(rates, day(t), HERO_BY_DOTA.get(hero)!, n, w)
        rates[day(t)].hours.push(hour)
        worked++; inARow = 0
      } catch { failed++; inARow++ }
      await sleep(pause * (inARow + 1))
    }
  }
  if (worked + failed) console.log(`::notice::OpenDota answered ${worked} of ${worked + failed} questions about past win rates`)
}

const round = (n: number) => Math.round(n * 10) / 10

/** The days, the average on each, and each hero's win rate on each. A day needs enough runs, or the line jumps about. */
export function rateLines(rates: Rates, least = 300, now = Date.now() / 1000) {
  // a day that has only begun says little, so it waits until it is half over
  const days = Object.keys(rates).sort().filter(d => now >= start(d) + DAY / 2 && Object.keys(DETAILS.heroes).every(h => (rates[d].heroes[h]?.[0] ?? 0) >= least))
  const all = days.map(d => Object.values(rates[d].heroes).reduce((a, h) => [a[0] + h[0], a[1] + h[1]], [0, 0]))
  return {
    days, average: all.map(([n, w]) => round(w / n * 100)),
    // four heroes in every run
    runs: Math.round(all.reduce((n, a) => n + a[0], 0) / 4),
    heroes: Object.fromEntries(Object.keys(DETAILS.heroes).map(h => [h, days.map(d => { const [n, w] = rates[d].heroes[h]; return round(w / n * 100) })]))
  }
}
