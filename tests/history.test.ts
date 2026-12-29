import { expect, test } from 'vitest'
import { friendId, merge, noHistory, parseHistory, proof, toRun, type Run } from '../src/history.ts'
import { flip, fresh, shown, type Mark, type State } from '../src/store.ts'
import { when } from '../src/pages/History.tsx'

const run = (id: number, u: Partial<Run> = {}): Run => ({ id, hero: 'axe', win: true, at: id, seconds: 2400, deaths: 1, items: [], mates: [], hard: false, ...u })
const row = { match_id: 7, hero_id: 2, start_time: 1797831380, duration: 2400, player_slot: 1, radiant_win: true, deaths: 3, item_0: 1, item_1: 0, item_2: null, heroes: { 0: { hero_id: 5 }, 1: { hero_id: 2 }, 2: { hero_id: 25 }, 3: { hero_id: 9 } } }

test('a match becomes a run with teammates as heroes only', () => {
  const r = toRun(row)!
  expect(r).toMatchObject({ id: 7, hero: 'axe', win: true, deaths: 3, items: ['blink'], mates: ['crystal_maiden', 'lina', 'mirana'], hard: false })
  expect(toRun({ ...row, radiant_win: false })!.win).toBe(false)
})
test('restarts, older events and heroes not in the mode are skipped', () => {
  expect(toRun({ ...row, duration: 25 })).toBeNull()
  expect(toRun({ ...row, hero_id: 1 })).toBeNull()
  expect(toRun({ ...row, start_time: 1643300000 })).toBeNull()
})
test('refresh keeps difficulties and loaded details, and adds what is new', () => {
  const old = [run(2, { hard: true, gold: 30000, shard: true }), run(1)]
  const { runs, added } = merge(old, [run(3), run(2)])
  expect(runs.map(r => [r.id, r.hard, r.gold])).toEqual([[3, false, undefined], [2, true, 30000], [1, false, undefined]])
  expect(added).toEqual([3])
  expect(merge(old, []).runs).toEqual(old)
})
test('friend IDs', () => {
  expect(friendId('12345678')).toBe('12345678')
  expect(friendId('76561197972611406')).toBe('12345678')
  for (const bad of ['', '0', 'abc', '99999999999', '1 2']) expect(friendId(bad)).toBe('')
})
test('runs fill in marks, and marks changed by hand win', () => {
  const p = proof([run(1, { hard: true, items: ['blink'] }), run(2, { hero: 'lina' }), run(3, { hero: 'mars', win: false, hard: true })])
  expect(p.have).toEqual(['axe', 'lina', 'mars'])
  expect(p.beat).toEqual(['axe'])
  const s: State = { role: '', ...fresh() }, tap = (q: State, k: Mark, id: string): State => ({ ...q, ...flip(q, k, id, p) }), seen = shown(s, p)
  expect(seen.beat).toEqual(['axe'])
  const off = tap(s, 'beat', 'axe')
  expect(shown(off, p).beat).toEqual([])
  expect(shown(tap(off, 'beat', 'axe'), p).beat).toEqual(['axe'])
  expect(shown(tap(s, 'have', 'axe'), p).beat).toEqual([])
})
test('saved history survives a round trip and bad parts are dropped', () => {
  const h = { people: [{ id: '5', nick: 'A', avatar: '' }], me: '5', view: '5', runs: { 5: [run(1, { hard: true })] } }
  expect(parseHistory(JSON.stringify({ v: 1, ...h }))).toEqual(h)
  expect(parseHistory('{oops')).toEqual(noHistory())
  expect(parseHistory(null)).toEqual(noHistory())
  const bad = parseHistory(JSON.stringify({ ...h, people: [...h.people, { id: '<b>' }, null, { id: '6', avatar: 'https://evil.example/x.png' }], me: '9', runs: { 5: [run(1), { id: 2 }, null, run(3, { hero: 'constructor' })] } }))
  expect(bad.people.map(p => [p.id, p.avatar])).toEqual([['5', ''], ['6', '']])
  expect([bad.me, bad.view, bad.runs[5].length]).toEqual(['', '5', 1])
})
test('dates', () => {
  const now = new Date(2026, 11, 28, 10), at = (...d: [number, number, number, number, number]) => new Date(...d).getTime() / 1000
  expect(when(at(2026, 11, 28, 9, 5), now)).toMatch(/^Today, 9:05.AM$/)
  expect(when(at(2026, 11, 27, 23, 30), now)).toMatch(/^Yesterday, 11:30.PM$/)
  expect(when(at(2026, 11, 26, 9, 5), now)).toBe('Sat, Dec 26')
})

test('difficulties saved by the first version carry over', () => {
  const old = [6, 5, 4, 0].map((d, i) => { const { hard: _, ...r } = run(i + 1); return { ...r, d } })
  const { runs } = parseHistory(JSON.stringify({ v: 1, people: [{ id: '5' }], runs: { 5: old } }))
  expect(runs[5].map(r => r.hard)).toEqual([true, true, false, false])
  expect(runs[5][0]).not.toHaveProperty('d')
})
