// How much each souvenir and augment changes a hero's win rate. Valve's match list does not say who had which, so this
// starts from the parsed runs, won and lost, that Midway of Madness Plus keeps (MIT, Umid Sodikov; read by DC Build Brain).
// Only our own totals are kept, so nothing counted is lost if that archive goes away.
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { createGunzip } from 'node:zlib'
import { type Bands, compare, players, round } from './compare.ts'
import { DETAILS } from './details.ts'
import { download, json } from './net.ts'

const REPO = 'umidsodikov/midway-of-madness-plus'
const API = `https://api.github.com/repos/${REPO}/releases`, FILES = `https://github.com/${REPO}/releases/download/`
/** Puppet King. */
const HARD = 5
/** Only runs that got here count. Shorter ones are never wins, and had less time to find things. */
const LAST_ROUND = 15
/** Runs are compared with others of about the same difficulty (5, 6 to 7, 8 and up) and gold. */
const GOLD_STEP = 4_000, GOLD_STEPS = 10, STEPS = 3 * GOLD_STEPS
/** With fewer players than this the number is mostly luck. It takes enough players with something and enough without. */
export const MIN_PLAYERS = 200, MIN_SURE = 150
const LEAN = 50

export interface Found {
  files: string[]
  /** Match ids already counted, packed. */
  ids: string
  /** Runs that reached the last round. */
  runs: number
  /** All hard runs. What someone started with counts for these, since everyone starts with one. */
  started: number
  heroes: Record<string, { all: Bands; startAll: Bands; starts: Record<string, Bands>; souvenirs: Record<string, Bands>; augments: Record<string, Bands> }>
}
export interface ParsedRun { id: string | number; diff: number; win: boolean; mr: number; p: { h: string; s: string[]; a: Record<string, number>; nw: ([number, ...number[]] | null)[]; sr: Record<string, number> }[] }
/** [souvenir, change in win rate, percent of players who had it, players] */
export type SouvenirChange = [string, number, number, number]
/** [souvenir, win rate of the runs started with it, that minus the win rate of the other starts, percent of players who did, players] */
export type StartRate = [string, number, number, number, number]
/** [name, ability or souvenir, icon, change in win rate, percent of players who had it, kind, players] */
export type AugmentChange = [string, string, number, number, number, number, number]

export const nothing = (): Found => ({ files: [], ids: '', runs: 0, started: 0, heroes: {} })
const empty = (): Bands => Array(2 * STEPS).fill(0)
/** Difficulty 5, 6 to 7, 8 and up. */
const level = (diff: number) => diff === HARD ? 0 : diff <= 7 ? 1 : 2

/** Sorted ids as the gaps between them, 7 bits to a byte. A tenth of the size of a list. */
export function pack(ids: Iterable<number>): string {
  const bytes: number[] = []
  let last = 0
  for (const id of [...ids].sort((a, b) => a - b)) {
    let gap = id - last
    last = id
    for (; gap > 127; gap = Math.floor(gap / 128)) bytes.push(gap % 128 + 128)
    bytes.push(gap)
  }
  return Buffer.from(bytes).toString('base64')
}
export function unpack(text: string): Set<number> {
  const ids = new Set<number>()
  let last = 0, gap = 0, size = 1
  for (const b of Buffer.from(text, 'base64')) {
    gap += b % 128 * size
    size *= 128
    if (b < 128) { ids.add(last += gap); gap = 0; size = 1 }
  }
  return ids
}

const sound = (r: ParsedRun) => Number.isSafeInteger(+r?.id) && typeof r.win === 'boolean' && Number.isFinite(r.diff) && Number.isFinite(r.mr) &&
  Array.isArray(r.p) && r.p.every(p => typeof p.h === 'string' && Array.isArray(p.s) && Array.isArray(p.nw) && !!p.a && typeof p.a === 'object' && !!p.sr && typeof p.sr === 'object')

/** Adds runs to the totals. `seen` has the ids counted so far. */
export function countRuns(found: Found, seen: Set<number>, runs: Iterable<ParsedRun>) {
  for (const r of runs) {
    if (r.diff < HARD || seen.has(+r.id)) continue
    seen.add(+r.id)
    const last = r.mr >= LAST_ROUND
    found.started++
    if (last) found.runs++
    for (const p of r.p) {
      const id = p.h.replace(/^npc_dota_hero_/, '')
      if (!DETAILS.heroes[id]) continue
      const h = found.heroes[id] ??= { all: empty(), startAll: Array(6).fill(0), starts: {}, souvenirs: {}, augments: {} }
      // round 0 is before the first fight, where everyone picks one
      const first = Object.keys(p.sr).filter(k => p.sr[k] === 0)
      if (first.length === 1 && first[0] in DETAILS.souvenirs) {
        const l = 2 * level(r.diff)
        for (const b of [h.startAll, h.starts[first[0]] ??= Array(6).fill(0)]) { b[l]++; if (r.win) b[l + 1]++ }
      }
      if (!last) continue
      const gold = p.nw.findLast(n => n)?.[0] ?? 0
      const at = 2 * (level(r.diff) * GOLD_STEPS + Math.min(GOLD_STEPS - 1, Math.max(0, Math.floor(gold / GOLD_STEP))))
      const lists = [h.all,
        ...[...new Set(p.s)].filter(k => k in DETAILS.souvenirs).map(k => h.souvenirs[k] ??= empty()),
        ...Object.keys(p.a).filter(k => k in DETAILS.augments).map(k => h.augments[k] ??= empty())]
      for (const b of lists) { b[at]++; if (r.win) b[at + 1]++ }
    }
  }
}

async function readRuns(file: Buffer): Promise<ParsedRun[]> {
  const runs: ParsedRun[] = []
  let lines = 0
  const gunzip = createGunzip()
  const text = createInterface({ input: Readable.from([file]).on('error', e => gunzip.destroy(e)).pipe(gunzip) })
  const broken = new Promise<never>((_, no) => gunzip.once('error', no))
  broken.catch(() => {})
  const read = (async () => {
    for await (const line of text) {
      if (!line) continue
      lines++
      try {
        const r = JSON.parse(line)
        if (sound(r)) runs.push({ id: r.id, diff: r.diff, win: r.win, mr: r.mr, p: r.diff >= HARD ? r.p : [] })
      } catch { /* counted below */ }
    }
  })()
  await Promise.race([read, broken])
  if (!runs.length || runs.length < lines * 0.9) throw new Error(`only ${runs.length} of ${lines} runs could be read`)
  return runs
}

/** Counts the files that are new since last time. A file that cannot be read is left for the next run. Returns what went wrong. */
export async function collectFound(found: Found, token?: string): Promise<string[]> {
  const wrong: string[] = [], why = (e: unknown) => e instanceof Error ? e.message : String(e)
  try {
    const ask = (path: string) => json(API + path, undefined, undefined, token ? { Authorization: 'Bearer ' + token } : undefined)
    const release = await ask('/tags/replay-archive'), names: string[] = []
    for (let page = 1; ; page++) {
      const part: { name: string }[] = await ask(`/${release.id}/assets?per_page=100&page=${page}`)
      names.push(...part.map(a => a.name))
      if (part.length < 100) break
    }
    const fresh = names.filter(n => /^runs2-\d{8}-[\w-]+\.jsonl\.gz$/.test(n) && !found.files.includes(n)).sort()
    if (!fresh.length) return wrong
    const seen = unpack(found.ids)
    for (const name of fresh) {
      try {
        countRuns(found, seen, await readRuns(await download(FILES + 'replay-archive/' + name)))
        found.files.push(name)
      } catch (e) { wrong.push(`${name}: ${why(e)}`) }
    }
    found.ids = pack(seen)
  } catch (e) { wrong.push(why(e)) }
  return wrong
}

const SOUVENIR_BY_NAME = new Map(Object.entries(DETAILS.souvenirs).map(([id, [name]]) => [name, id]))

/** For each hero, everything enough players had, best first. */
export function changes(found: Found): Record<string, { startRates: StartRate[]; souvenirChanges: SouvenirChange[]; augmentChanges: AugmentChange[] }> {
  return Object.fromEntries(Object.keys(DETAILS.heroes).map(id => {
    const h = found.heroes[id] ?? { all: empty(), startAll: Array(6).fill(0), starts: {}, souvenirs: {}, augments: {} }, everyone = players(h.all), starters = players(h.startAll)
    const enough = (l: Record<string, Bands>) => Object.entries(l).map(([k, b]) => [k, b, players(b)] as const).filter(x => x[2] >= MIN_PLAYERS)
    const souvenirChanges = enough(h.souvenirs).flatMap(([k, b, n]): SouvenirChange[] => {
      const { change, sure } = compare(b, h.all)
      return sure < MIN_SURE ? [] : [[k, change, round(100 * n / everyone), n]]
    })
    const startRates = enough(h.starts).map(([k, b, n]): StartRate => [k, startRate(b, h.startAll), compare(b, h.startAll).change, round(100 * n / starters), n])
    const augmentChanges = enough(h.augments).flatMap(([k, b, n]): AugmentChange[] => {
      const [name, ability, icon, kind] = DETAILS.augments[k]
      // an upgrade to a souvenir is compared with the others who had that souvenir, or it would get the credit for it
      const souvenir = k.startsWith('relic_') ? SOUVENIR_BY_NAME.get(ability) : undefined
      if (k.startsWith('relic_') && !h.souvenirs[souvenir ?? '']) return []
      const { change, sure } = compare(b, souvenir ? h.souvenirs[souvenir] : h.all)
      return sure < MIN_SURE ? [] : [[name, ability, icon, change, round(100 * n / everyone), kind, n]]
    })
    return [id, {
      startRates: startRates.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
      souvenirChanges: souvenirChanges.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
      augmentChanges: augmentChanges.sort((a, b) => b[3] - a[3] || a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]))
    }]
  }))
}
/** Win rate of a start at the usual mix of difficulties. A difficulty with few runs leans on the hero's own rate there. */
function startRate(with_: Bands, all: Bands): number {
  let rate = 0
  for (let i = 0; i < all.length; i += 2) if (all[i]) rate += all[i] / players(all) * (with_[i + 1] + LEAN * all[i + 1] / all[i]) / (with_[i] + LEAN)
  return round(100 * rate)
}

/** What is wrong with the numbers, if anything. The site then keeps the last good ones, and everything else still updates. */
export function foundProblems(all: ReturnType<typeof changes>): string[] {
  return Object.entries(all).flatMap(([id, h]) => {
    const own = DETAILS.souvenirGroups[id] ?? [], numbers = [...h.souvenirChanges.map(s => s[1]), ...h.augmentChanges.map(a => a[3])]
    return [
      ...own.filter(k => h.souvenirChanges.some(s => s[0] === k)).length < 3 ? [`${id} has too few of its own souvenirs`] : [],
      ...own.filter(k => h.startRates.some(s => s[0] === k)).length < 3 || h.startRates.some(s => !(s[1] >= 0 && s[1] <= 100 && Math.abs(s[2]) <= 40)) ? [`${id} has too few starting souvenirs, or a broken one`] : [],
      ...h.augmentChanges.length < 10 ? [`${id} has only ${h.augmentChanges.length} augments`] : [],
      ...numbers.some(n => !Number.isFinite(n) || Math.abs(n) > 40) ? [`${id} has a wild change in win rate`] : []
    ]
  })
}
