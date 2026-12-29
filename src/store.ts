import { useCallback, useEffect, useState } from 'react'
import { DATA, FREE, INDEX, type RoleKey, type Sort } from './data.ts'
import { TASKS } from './tasks.ts'

export type Mark = 'have' | 'beat' | 'ant' | 'sou' | 'ach'
export type Pool = 'all' | 'own' | 'new'

export interface Saved {
  /** Hero shown on the Cheat sheet and Guide. */
  hero: string
  /** Three teammate slots. A removed teammate leaves a gap for the next pick. */
  team: (string | null)[]
  you: string | null
  sort: Sort
  pool: Pool
  have: string[]
  beat: string[]
  ant: string[]
  sou: string[]
  ach: string[]
  pts: number
  /** Marks removed by hand, kept apart so match history can never put them back. */
  off: Partial<Record<Mark, string[]>>
}
export interface State extends Saved {
  role: RoleKey | ''
}
/** Marks your own runs prove. */
export type Proof = Partial<Record<Mark, string[]>>
export type Update = (change: Partial<State> | ((s: State) => Partial<State>)) => void

export const KEY = 'midway'
/** Raise this when the saved shape changes, and teach `parse` to read the older one. */
export const VERSION = 1

export const fresh = (): Saved => ({ hero: 'legion_commander', team: [], you: null, sort: 'wr', pool: 'own', have: [...FREE], beat: [], ant: [], sou: [], ach: [], pts: 0, off: {} })

const taskIds = new Set(TASKS.map(t => t[0]))
const known: Record<Mark, (id: string) => boolean> = {
  have: id => Object.hasOwn(INDEX, id),
  beat: id => Object.hasOwn(INDEX, id),
  ant: id => DATA.antiques.includes(id),
  sou: id => Object.hasOwn(DATA.souvenirs, id),
  ach: id => taskIds.has(id)
}
const MARKS = Object.keys(known) as Mark[]

/** Reads saved text. Anything missing, broken or unknown falls back to its fresh value. */
export function parse(text: string | null): Saved {
  const out = fresh()
  let s: Record<string, unknown>
  try { s = JSON.parse(text ?? '') } catch { return out }
  if (!s || typeof s !== 'object') return out
  const ids = (v: unknown, k: Mark) => Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && known[k](x)))] : []
  const hero = (v: unknown) => typeof v === 'string' && known.have(v) ? v : null
  for (const k of MARKS) out[k] = ids(s[k], k)
  out.have = [...new Set([...FREE, ...out.have])]
  if (s.off && typeof s.off === 'object') for (const k of MARKS) { const l = ids((s.off as Record<string, unknown>)[k], k); if (l.length) out.off[k] = l }
  out.hero = hero(s.hero) ?? out.hero
  if (Array.isArray(s.team)) out.team = s.team.slice(0, 3).map(hero).map((x, i, l) => x && l.indexOf(x) === i ? x : null)
  out.you = hero(s.you)
  if (out.you && out.team.includes(out.you)) out.you = null
  if (s.sort === 'az') out.sort = 'az'
  if (s.pool === 'all' || s.pool === 'new') out.pool = s.pool
  if (typeof s.pts === 'number' && Number.isFinite(s.pts)) out.pts = Math.max(0, Math.min(80, Math.round(s.pts)))
  return out
}

export function serialize(s: State): string {
  const { hero, team, you, sort, pool, have, beat, ant, sou, ach, pts, off } = s
  return JSON.stringify({ v: VERSION, hero, team, you, sort, pool, have, beat, ant, sou, ach, pts, off })
}

/** Flips one mark. Free heroes are always yours, and beating Puppet King with a hero means you have them. */
export function flip(s: State, k: Mark, id: string, proved: Proof = {}): Partial<State> {
  if (k === 'have' && FREE.includes(id)) return {}
  const on = shown(s, proved)[k].includes(id), off = s.off[k] ?? []
  const out: Partial<State> = { [k]: on ? s[k].filter(x => x !== id) : [...s[k], id], off: { ...s.off, [k]: on ? [...off, id] : off.filter(x => x !== id) } }
  if (k === 'beat' && !on) {
    out.have = [...new Set([...s.have, id])]
    out.off!.have = (s.off.have ?? []).filter(x => x !== id)
  }
  return out
}

/**
 * What the pages show: marks made by hand, plus what your own runs prove, minus what you unmarked by hand.
 * A win only counts while its hero is unlocked.
 */
export function shown(s: State, proved: Proof = {}): State {
  const out = { ...s }
  for (const k of MARKS) out[k] = [...new Set([...s[k], ...(proved[k] ?? []).filter(x => !s.off[k]?.includes(x))])]
  out.beat = out.beat.filter(h => out.have.includes(h))
  return out
}

// Storage can be turned off or full. The site still works then, it just forgets.
function read(): string | null {
  try { return localStorage.getItem(KEY) } catch { return null }
}
function write(text: string) {
  try { localStorage.setItem(KEY, text) } catch { /* nothing to do */ }
}

export function useStore(): [State, Update] {
  const [state, setState] = useState<State>(() => ({ ...parse(read()), role: '' }))
  const update = useCallback<Update>(change => setState(s => ({ ...s, ...(typeof change === 'function' ? change(s) : change) })), [])
  const text = serialize(state)
  useEffect(() => write(text), [text])
  return [state, update]
}
