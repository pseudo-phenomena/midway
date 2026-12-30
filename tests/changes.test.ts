import { expect, test } from 'vitest'
import { signed, type Take } from '../src/changes.ts'
import { HEROES } from '../src/data.ts'
import info from '../src/data/info.json'
import { guideView, type Tab } from '../src/pages/Guide.tsx'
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
  const view = (tab: Tab) => guideView({ ...fresh(), role: '', hero: id }, tab), [i, s, a] = [view('items'), view('souv'), view('aug')]
  for (const v of [i, s, a]) {
    expect(falls(v.rows)).toBe(true)
    expect(v.rows.length).toBeGreaterThanOrEqual(10)
    expect(new Set(v.rows.map(r => r.tip)).size).toBe(v.rows.length)
    expect(v.rows.filter(x => !known(x))).toEqual([])
  }
  expect(i.rows.filter(r => r.tag === 'Staple')).toHaveLength(4)
  expect(s.rows.filter(r => r.tag === 'Own').length).toBeGreaterThanOrEqual(3)
  expect([i, s, a].map(v => v.starts.length)).toEqual([0, 4, 0])
  expect([i.mates.length, i.events.length]).toEqual([8, 3])
})

test('changes carry their sign', () => expect([4.25, -0.8, 0].map(signed)).toEqual(['+4.3', '−0.8', '0.0']))
