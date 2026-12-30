import { readFileSync } from 'node:fs'
import { expect, test, vi } from 'vitest'
import { problems, type Site } from './check.ts'
import { span } from './dates.ts'
import { DETAILS, FINISHED, IDS } from './details.ts'
import { builds, type Replay } from './replays.ts'
import { collectRates, rateLines, type Rates } from './rates.ts'
import { collect, count, type Days, itemRates, type Match, prune } from './steam.ts'
import { trends } from './trends.ts'

const AXE = 2, BLINK = 1, SATANIC = 156
const at = (d: string) => Date.parse(d + 'T12:00:00Z') / 1000
const match = (m: Partial<Match> & { items?: number[]; gold?: number } = {}): Match => ({
  match_seq_num: 1, start_time: at('2026-12-28'), duration: 2400, radiant_win: true, game_mode: 19, lobby_type: 12,
  players: [{ hero_id: AXE, net_worth: m.gold ?? 20_000, ...Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => ['item_' + i, m.items?.[i] ?? 0])) }], ...m
})
const many = (n: number, m: Parameters<typeof match>[0]) => Array.from({ length: n }, () => match(m))

test('every finished item has a Dota number, and no number is used twice', () => {
  const named = Object.values(IDS.items)
  expect([...FINISHED].filter(k => !named.includes(k))).toEqual([])
  expect(named.length).toBe(new Set(named).size)
})

test('only Midway runs of 30 minutes or more count', () => {
  const days: Days = {}
  count(days, [match(), match({ game_mode: 22 }), match({ lobby_type: 0 }), match({ duration: 1799 })])
  expect(days['2026-12-28'].runs).toBe(1)
})

test('an item needs 40 runs to show, and parts never do', () => {
  const shown = (n: number, item: number) => {
    const days: Days = {}
    count(days, many(n, { items: [item] }))
    return itemRates(days).axe.map(r => r[0])
  }
  expect(shown(40, SATANIC)).toEqual(['satanic'])
  expect(shown(39, SATANIC)).toEqual([])
  expect(shown(500, BLINK)).toEqual([])
  // with many runs, 40 is too rare to mean anything
  const days: Days = {}
  count(days, [...many(40, { items: [SATANIC] }), ...many(3000, {})])
  expect(itemRates(days).axe).toEqual([])
})

test('an item two copies of which are carried counts once', () => {
  const days: Days = {}
  count(days, many(60, { items: [SATANIC, SATANIC] }))
  expect(itemRates(days).axe[0][2]).toBe(60)
})

test('an expensive item does not look good just because rich teams win', () => {
  const days: Days = {}
  // rich runs win 80% and poor ones 20%, with or without the item. Mostly rich runs carry it
  for (const [gold, rate, with_, without] of [[31_000, 0.8, 900, 100], [15_000, 0.2, 100, 900]]) {
    count(days, many(with_ * rate, { items: [SATANIC], gold }))
    count(days, many(with_ * (1 - rate), { items: [SATANIC], gold, radiant_win: false }))
    count(days, many(without * rate, { gold }))
    count(days, many(without * (1 - rate), { gold, radiant_win: false }))
  }
  expect(itemRates(days).axe[0][1]).toBeCloseTo(50, 0)
})

test('days older than a week are dropped', () => {
  const days: Days = {}
  count(days, [match(), match({ start_time: at('2026-12-21') }), match({ start_time: at('2026-12-22') })])
  expect(Object.keys(prune(days, at('2026-12-28'))).sort()).toEqual(['2026-12-22', '2026-12-28'])
})

test('builds count only wins at Puppet King or harder', () => {
  const run = (win: boolean, diff: number, item: string): Replay => ({ t: 1, win, diff, p: [{ h: AXE, i: { [item]: [] }, s: ['old_pebble'], a: { support_all: 2, event_npc_tiny_grow: 1 } }] })
  const b = builds([run(true, 5, 'item_satanic'), run(true, 6, 'item_satanic'), run(true, 4, 'item_blink'), run(false, 5, 'item_blink')])
  expect(b.wins).toBe(2)
  expect(b.heroes.axe).toMatchObject({ builds: 2, common: [['satanic', 100]], souvenirs: [['old_pebble', 100, 2]], augments: [['Augment Amplifier', 'Any item', -1, 100, 1]], events: [['Tubby', [['Grow', 100], ['Shrink', 0]]]] })
})

test('dates read well', () => {
  expect([span(at('2026-12-13'), at('2026-12-15')), span(at('2026-12-30'), at('2027-01-05')), span(at('2026-12-13'), at('2026-12-13'))]).toEqual(['Dec 13 to 15', 'Dec 30 to Jan 5', 'Dec 13'])
})

const good = (): Site => ({ ...JSON.parse(readFileSync(new URL('../../src/data/midway.json', import.meta.url), 'utf8')), itemRuns: 40_000 })

test('good data passes, on its own and after yesterday', () => {
  expect(problems(good())).toEqual([])
  expect(problems(good(), good())).toEqual([])
})

test.each<[string, (s: Site) => void]>([
  ['a missing hero', s => { s.heroes.pop() }],
  ['a number over 100', s => { s.heroes[3].winRate = 140 }],
  ['a missing number', s => { (s.heroes[3] as { winRate: unknown }).winRate = undefined }],
  ['a missing pair', s => { s.pairs[4][2] = NaN }],
  ['too few runs', s => { s.itemRuns = 12 }],
  ['too few winning builds', s => { s.winningBuilds = 40 }],
  ['an item with no picture', s => { s.heroes[0].best[0][0] = 'mystery_box' }],
  ['a big jump', s => { s.heroes[0].winRate += 20 }],
  ['a wild average', s => { s.baseWinRate += 20; for (const h of s.heroes) h.winRate += 20 }],
  ['a missing daily win rate', s => { s.meta.heroes.axe.pop() }],
  ['an empty list', s => { s.heroes[0].best = [] }],
  ['older data than before', s => { s.date = '2026-12-01' }]
])('%s stops the update', (_, breakIt) => {
  const s = good()
  breakIt(s)
  expect(problems(s, good())).not.toEqual([])
})

test('everyone winning more together is not a jump', () => {
  const s = good()
  s.baseWinRate += 10
  for (const h of s.heroes) h.winRate += 13
  expect(problems(s, good())).toEqual([])
})

test('a flaky Steam is skipped over, and a dead one is reported without the key', async () => {
  const real = globalThis.fetch, quiet = vi.spyOn(console, 'log').mockImplementation(() => {})
  const NOW = 1798500000, player = { hero_id: 2, net_worth: 20000, item_0: 1 }
  const match = (seq: number) => ({ match_seq_num: seq, start_time: Math.round(NOW - (50_000_000 - seq) / 20), duration: 2400, radiant_win: true, game_mode: 19, lobby_type: 12, players: [player] })
  const asked: number[] = []
  let n = 0, broken: (n: number) => boolean = () => false, status = 403
  globalThis.fetch = (async (url: string) => {
    const seq = +(new URL(url).searchParams.get('start_at_match_seq_num') ?? 50_000_000)
    if (url.includes('BySequenceNum') && ++n > 2 && broken(n)) { asked.push(seq); return new Response('', { status }) }
    return Response.json({ result: { matches: [match(seq)] } })
  }) as typeof fetch
  try {
    broken = i => i % 5 === 0
    const days: Days = {}, seq = await collect(days, 'SECRET', null, { pause: 0, rest: 0, most: 300 })
    expect(seq).toBe(49_995_000)
    expect(Object.values(days).reduce((a, d) => a + d.runs, 0)).toBeGreaterThan(200)
    // it dies half way: the next run goes on from there
    n = 0; broken = i => i > 150
    const reached = await collect({}, 'SECRET', null, { pause: 0, rest: 0, most: 300 })
    expect(reached).toBeLessThan(seq)
    n = 0; broken = () => true
    await expect(collect({}, 'SECRET', null, { pause: 0, rest: 0, most: 300 })).rejects.toThrow(/^Steam failed 8 times in a row: Steam GetMatchHistoryBySequenceNum answered 403$/)
    // too many requests: the same matches are asked for again, so none are missed
    status = 429; n = 0; broken = () => false
    const all: Days = {}, limited: Days = {}, runs = (d: Days) => Object.values(d).reduce((a, x) => a + x.runs, 0)
    await collect(all, 'SECRET', null, { pause: 0, rest: 0, most: 300 })
    n = 0; broken = i => i % 3 !== 0
    expect(await collect(limited, 'SECRET', null, { pause: 0, rest: 0, most: 300 })).toBe(seq)
    expect(runs(limited)).toBe(runs(all))
    // limited the whole time: it gives up when time is up, and the next run starts at the same place
    n = 0; broken = () => true; asked.length = 0
    const none: Days = {}, stuck = await collect(none, 'SECRET', null, { pause: 0, rest: 0, most: 300, minutes: 0.002 })
    expect(new Set(asked)).toEqual(new Set([Math.round(stuck)]))
    expect(runs(none)).toBe(0)
  } finally { globalThis.fetch = real; quiet.mockRestore() }
})

test('daily win rates: only missing slices are asked for, and a failed one is asked for again', async () => {
  const real = globalThis.fetch, quiet = vi.spyOn(console, 'log').mockImplementation(() => {}), asked: number[] = []
  let broken = -1
  globalThis.fetch = (async (url: string) => {
    const from = +new URL(url).searchParams.get('sql')!.match(/start_time >= (\d+)/)![1]
    asked.push(from)
    // hero 0 is someone who hides their pick
    return Response.json(from === broken ? { err: 'timeout' } : { rows: [{ hero: 0, n: 5, w: 5 }, ...Object.keys(IDS.heroes).map(h => ({ hero: +h, n: 100, w: +h === AXE ? 50 : 30 }))] })
  }) as typeof fetch
  try {
    const rates: Rates = {}, opts = { pause: 0 }
    broken = at('2026-12-11') - 12 * 3600 + 4 * 3600
    await collectRates(rates, at('2026-12-12'), opts)
    expect(rates['2026-12-10'].hours).toHaveLength(24)
    expect(rates['2026-12-11'].hours).toEqual([...Array(24).keys()].filter(h => h !== 4))
    // matches of the last two hours may not be in yet, and later days have not happened
    expect(rates['2026-12-12'].hours).toEqual([...Array(10).keys()])
    expect(Object.keys(rates)).toHaveLength(3)
    asked.length = 0
    const was = broken; broken = -1
    await collectRates(rates, at('2026-12-12'), opts)
    expect(asked).toEqual([was])
    const l = rateLines(rates, 1100)
    expect(l.days).toEqual(['2026-12-10', '2026-12-11'])
    expect(l.heroes.axe).toEqual([50, 50])
    expect(l.average[0]).toBeCloseTo((50 + 30 * 30) / 31, 1)
  } finally { globalThis.fetch = real; quiet.mockRestore() }
})

test('trending needs a real rise, not a lucky day', () => {
  const days: Days = {}
  const on = (d: string, with_: number, without: number) => count(days, [...many(with_, { items: [SATANIC], start_time: at(d) }), ...many(without, { start_time: at(d) })])
  for (const d of ['2026-12-20', '2026-12-21', '2026-12-22']) on(d, 100, 900)
  for (const d of ['2026-12-23', '2026-12-24']) on(d, 300, 700)
  expect(trends(days).items).toEqual([['satanic', 30, 10]])
  expect(trends(days).builds).toEqual([['axe', ['satanic'], ['satanic']]])
  const flat: Days = {}
  for (const d of ['2026-12-20', '2026-12-21', '2026-12-22']) count(flat, [...many(10, { items: [SATANIC], start_time: at(d) }), ...many(90, { start_time: at(d) })])
  count(flat, [...many(12, { items: [SATANIC], start_time: at('2026-12-23') }), ...many(88, { start_time: at('2026-12-23') })])
  expect(trends(flat).items).toEqual([])
})

test('short runs count for the daily win rate but not for items', () => {
  const days: Days = {}, rates: Rates = {}
  count(days, [match(), match({ duration: 700, radiant_win: false }), match({ duration: 100 }), match({ game_mode: 22 })], rates)
  expect(rates).toEqual({ '2026-12-28': { hours: [], heroes: { axe: [2, 1] } } })
  expect(days['2026-12-28'].runs).toBe(1)
})

test('a run counts for the day it finished, and a new day waits until it is half over', () => {
  const days: Days = {}, rates: Rates = {}, midnight = Date.parse('2026-12-29T00:00:00Z') / 1000
  count(days, [match({ start_time: midnight - 600 }), match({ start_time: midnight - 3000 })], rates)
  expect(Object.keys(rates).sort()).toEqual(['2026-12-28', '2026-12-29'])
  expect(days['2026-12-29'].runs).toBe(1)
  const all = { hours: [], heroes: Object.fromEntries(Object.keys(DETAILS.heroes).map(h => [h, [400, 200] as [number, number]])) }
  const two: Rates = { '2026-12-28': all, '2026-12-29': all }
  expect(rateLines(two, 300, midnight + 11 * 3600).days).toEqual(['2026-12-28'])
  expect(rateLines(two, 300, midnight + 13 * 3600).days).toEqual(['2026-12-28', '2026-12-29'])
})
