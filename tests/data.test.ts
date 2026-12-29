import { expect, test } from 'vitest'
import art from '../scripts/art.json'
import { DATA, FREE, HEROES } from '../src/data.ts'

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
