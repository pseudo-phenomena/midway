// The approved mockup is the reference: the same team must give the same suggestions and numbers.
// mockup.json holds its answers, worked out from the data it shipped with (mockup-data.json).
import { expect, test, vi } from 'vitest'
import { suggest } from '../src/pages/Draft.tsx'
import { sheetView } from '../src/pages/Sheet.tsx'
import { points } from '../src/points.ts'
import { fresh, type Pool } from '../src/store.ts'
import mockup from './mockup.json'

vi.mock('../src/data/midway.json', async () => ({ default: (await import('./mockup-data.json')).default }))

test.each(mockup.drafts)('$pool suggestions for $team', ({ team, pool, rows }) => {
  const s = { ...fresh(), role: '' as const, team, pool: pool as Pool }
  expect(suggest(s).rows.map(r => [r.name, r.est, r.why])).toEqual(rows)
})

test.each(Object.entries(mockup.sheets))('cheat sheet for %s', (id, [build, ...cols]) => {
  const v = sheetView(id)
  expect(v.build.map(r => r.name)).toEqual(build)
  expect(v.cols.map(c => [c.rows.map(r => r.name), c.more.map(r => r.name)])).toEqual(cols)
})

test.each(Object.entries(mockup.points))('%s upgrade points', (n, want) => {
  const p = points(+n)
  expect(p.gives).toEqual(want.gives)
  expect([p.nextK, p.nextT, p.nextS]).toEqual(want.next)
  expect(Object.fromEntries(p.tree.map(t => [t.name, t.sum]))).toEqual(want.spent)
})
