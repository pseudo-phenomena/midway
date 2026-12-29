import info from '../src/data/info.json'
import { expect, test } from 'vitest'
import { blocks } from '../src/hover.tsx'
import art from '../scripts/art.json'
import { BASE, DATA, estimate, FREE, HEROES, META } from '../src/data.ts'

test('31 heroes, 9 of them free', () => {
  expect(HEROES).toHaveLength(31)
  expect(FREE).toHaveLength(9)
  expect(new Set(HEROES.map(h => h.id)).size).toBe(31)
})

test('every pair of heroes has a number', () => {
  expect(DATA.pairs.map(p => p.length)).toEqual(Array.from({ length: 30 }, (_, i) => 30 - i))
  expect(DATA.pairs.flat().every(Number.isFinite)).toBe(true)
})

test('percentages are between 0 and 100', () => {
  const all = HEROES.flatMap(h => [h.winRate, ...[h.common, h.best, h.souvenirs, h.moreSouvenirs].flat().map(x => x[1]), ...h.augments.map(a => a[3]), ...h.events.flatMap(e => e[1].map(x => x[1]))])
  expect(all.filter(n => !(n >= 0 && n <= 100))).toEqual([])
})

test('everything shown has a name and the right picture', () => {
  for (const h of HEROES) {
    expect(art.portraits[h.portrait]).toBe(h.id)
    expect(art.cutouts[h.cutout].id).toBe(h.id)
    for (const [id] of [...h.common, ...h.best]) expect(DATA.items[id], id).toBeDefined()
    for (const [id] of [...h.souvenirs, ...h.moreSouvenirs]) expect(DATA.souvenirs[id], id).toBeDefined()
    for (const [name, , icon, , kind] of h.augments) if (kind !== 1) expect(art.icons[icon], name).toBeTruthy()
    for (const x of Object.values(h.souvenirItems).flat()) expect(DATA.items[x], x).toBeDefined()
  }
  for (const [id, [, , cell, parts]] of Object.entries(DATA.items)) {
    expect(art.items[cell], id).toBeTruthy()
    for (const p of parts) if (typeof p === 'string') expect(DATA.items[p], p).toBeDefined()
  }
  for (const [id, [, cell]] of Object.entries(DATA.souvenirs)) expect(art.icons[cell], id).toBeTruthy()
  expect(DATA.antiques.filter(id => !DATA.items[id])).toEqual([])
  expect(Object.values(DATA.souvenirGroups).flat().filter(id => !DATA.souvenirs[id])).toEqual([])
})

test('everything on the Guide has a description', () => {
  const known = info as unknown as { items: Record<string, unknown[][]>; souvenirs: object; augments: Record<string, [unknown, string]>; events: object }
  const missing: string[] = []
  const need = (ok: unknown, what: string) => { if (!ok) missing.push(what) }
  for (const id of Object.keys(DATA.items)) need(known.items[id]?.some(p => p.length) || id === 'pelt_of_the_old_wolf', id)
  for (const id of Object.keys(DATA.souvenirs)) need(id in known.souvenirs, id)
  for (const h of HEROES) {
    for (const [name, ability, , , kind] of h.augments) { const a = known.augments[[name, ability, kind].join('|')]; need(a && ((a[0] as unknown[]).length || a[1]), name + ', ' + ability) }
    for (const [, picks] of h.events) for (const [p] of picks) need(p in known.events, p)
  }
  expect(missing).toEqual([])
  // no number left unfilled and no markup
  expect(JSON.stringify(info).match(/%[a-z_]\w*%|<\/?[a-z]|\{s:/i)).toBeNull()
})

test('breaking up hover text loses nothing', () => {
  const all = [info.souvenirs].flatMap(o => Object.values(o as unknown as Record<string, [string, string][]>)).flat().map(p => p[1])
  for (const text of all) expect(blocks(text).join(' ')).toBe(text.replaceAll('\n', ' '))
  expect(blocks('Deals 1.5 damage. ' + 'It goes on for a while and then some more until it is long enough to break. '.repeat(2).trim())).toHaveLength(2)
})

test('hero win rates are those of the last three days', () => {
  const last = (l: number[]) => l.slice(-3).reduce((a, b) => a + b, 0) / 3
  expect(META.days.length).toBeGreaterThanOrEqual(3)
  for (const h of HEROES) expect(h.winRate).toBeCloseTo(last(META.heroes[h.id]), 6)
  expect(BASE).toBeCloseTo(last(META.average), 6)
  expect(estimate([0])).toBeCloseTo(HEROES[0].winRate, 6)
})
