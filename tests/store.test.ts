import { expect, test } from 'vitest'
import { FREE } from '../src/data.ts'
import { pickTeammate } from '../src/pages/Draft.tsx'
import { flip, fresh, parse, serialize, shown, type State, VERSION } from '../src/store.ts'

const state = (s: Partial<State> = {}): State => ({ ...fresh(), role: '', ...s })

test('a new visitor has the 9 free heroes and nothing else', () => {
  const s = parse(null)
  expect(s.have).toEqual(FREE)
  expect([s.beat, s.ant, s.sou, s.ach, s.team, s.pts, s.you]).toEqual([[], [], [], [], [], 0, null])
})

test('marks and a draft survive a save and a load', () => {
  const s = state({ hero: 'axe', team: ['oracle', null, 'kez'], you: 'lina', sort: 'az', pool: 'new', have: [...FREE, 'marci'], beat: ['marci'], ant: ['dc_trident'], sou: ['old_pebble'], ach: ['play'], pts: 24, off: { sou: ['froglings'] } })
  const { role: _, ...saved } = s
  expect(parse(serialize(s))).toEqual(saved)
  expect(JSON.parse(serialize(s)).v).toBe(VERSION)
})

test.each(['', '{', 'null', '7', '[]', '{"have":7,"team":"x","pts":"9","off":[],"hero":{}}'])('broken saved text %j starts fresh', text => {
  expect(parse(text)).toEqual(fresh())
})

test('unknown or repeated ids are dropped, the rest is kept', () => {
  const s = parse('{"v":1,"have":["marci","marci","nobody","toString"],"team":["axe","axe","nobody","lina"],"you":"axe","pts":999}')
  expect(s.have).toEqual([...FREE, 'marci'])
  expect(s.team).toEqual(['axe', null, null])
  expect(s.you).toBeNull()
  expect(s.pts).toBe(80)
})

test('free heroes cannot be unmarked', () => {
  expect(flip(state(), 'have', FREE[0])).toEqual({})
})

test('a mark removed by hand is remembered, and forgotten when it is put back', () => {
  const on = state({ sou: ['old_pebble'] }), off = { ...on, ...flip(on, 'sou', 'old_pebble') }
  expect([off.sou, off.off.sou]).toEqual([[], ['old_pebble']])
  const back = { ...off, ...flip(off, 'sou', 'old_pebble') }
  expect([back.sou, back.off.sou]).toEqual([['old_pebble'], []])
})

test('beating Puppet King unlocks the hero, and locking the hero hides the win', () => {
  const s = state({ off: { have: ['marci'] } }), won = { ...s, ...flip(s, 'beat', 'marci') }
  expect(won.have).toContain('marci')
  expect(won.off.have).toEqual([])
  expect(shown({ ...won, ...flip(won, 'have', 'marci') }).beat).toEqual([])
})

test('a removed teammate leaves a gap for the next pick, and a full team takes nobody', () => {
  const s = state({ team: ['axe', 'lina', 'kez'] })
  expect(pickTeammate(s, 'marci')).toBeNull()
  const gap = pickTeammate(s, 'lina')!
  expect(gap.team).toEqual(['axe', null, 'kez'])
  expect(pickTeammate({ ...s, ...gap }, 'marci')).toMatchObject({ team: ['axe', 'marci', 'kez'], just: 1 })
})

test('picking your locked hero as a teammate frees your slot', () => {
  expect(pickTeammate(state({ you: 'axe' }), 'axe')).toMatchObject({ team: ['axe', null, null], you: null })
})
