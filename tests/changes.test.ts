import { expect, test } from 'vitest'
import { signed, type Take } from '../src/changes.ts'
import { HEROES } from '../src/data.ts'
import info from '../src/data/info.json'
import { guideView } from '../src/pages/Guide.tsx'
import { sheetView } from '../src/pages/Sheet.tsx'
import { fresh } from '../src/store.ts'

const ids = HEROES.map(h => h.id)
const falls = (l: { by: number }[]) => l.every((x, i) => !i || l[i - 1].by >= x.by)
const known = (x: Take) => {
  const id = x.tip.slice(2)
  return x.tip[0] === 'i' ? id in info.items : x.tip[0] === 's' ? id in info.souvenirs : id in info.augments
}

test.each(ids)('cheat sheet for %s', id => {
  const v = sheetView(id), shown = [v.first, [...v.staple, ...v.shop], v.souvenirs, v.augments]
  // the rows are always full, even when the last ones barely help
  expect([v.first, v.staple, v.souvenirs, v.augments].map(l => l.length)).toEqual([4, 4, 6, 6])
  expect(v.shop.length).toBeGreaterThanOrEqual(5)
  for (const l of [v.first, v.staple, v.shop, v.souvenirs, v.augments]) expect(falls(l)).toBe(true)
  expect(v.first.some(x => x.by === Math.max(...v.first.map(y => y.by)))).toBe(true)
  v.skip.forEach((g, i) => {
    expect(g.rows.length).toBeLessThanOrEqual(4)
    expect(g.rows.every(x => x.by < 0)).toBe(true)
    // nothing is both recommended and skipped
    expect(g.rows.filter(x => shown[i].some(y => y.tip === x.tip))).toEqual([])
  })
  expect([...shown.flat(), ...v.skip.flatMap(g => g.rows)].filter(x => !known(x))).toEqual([])
})

test.each(ids)('guide for %s', id => {
  const v = guideView({ ...fresh(), role: '', hero: id })
  expect(falls(v.ladder)).toBe(true)
  expect(v.ladder.filter(x => x.staple)).toHaveLength(4)
  for (const g of [...v.souvenirs.slice(0, 3), v.augments[0]]) expect(g.rows.length, g.title).toBeGreaterThanOrEqual(3)
  for (const [take, avoid] of [v.souvenirs.slice(2), v.augments]) {
    expect(falls(take.rows)).toBe(true)
    expect(avoid.rows.every(x => x.by < 0 && !take.rows.some(y => y.tip === x.tip))).toBe(true)
  }
  expect([...v.ladder, ...[...v.souvenirs, ...v.augments].flatMap(g => g.rows)].filter(x => !known(x))).toEqual([])
})

test('changes carry their sign', () => expect([4.25, -0.8, 0].map(signed)).toEqual(['+4.3', '−0.8', '0.0']))
