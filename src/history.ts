import { useCallback, useEffect, useRef, useState } from 'react'
import { DATA, INDEX } from './data.ts'
import ids from './data/ids.json'
import type { Mark } from './store.ts'

const HERO_IDS: Record<string, string> = ids.heroes, ITEM_IDS: Record<string, string> = ids.items
const EXTRA = ids.extraItems as unknown as Record<string, [string, number]>

export interface Run {
  id: number
  hero: string
  win: boolean
  /** When it started, in seconds. */
  at: number
  seconds: number
  deaths: number
  items: string[]
  mates: string[]
  /** Played on difficulty 5 or higher. Set by hand, because OpenDota does not have it. */
  hard: boolean
  /** Net worth and Aghanim's Shard take one more call for each run, made when its row comes into view. */
  gold?: number
  shard?: boolean
}
export interface Person { id: string; nick: string; avatar: string }
export interface History {
  people: Person[]
  /** Whose runs fill in Progress. */
  me: string
  view: string
  runs: Record<string, Run[]>
}

export const HISTORY_KEY = 'midway-history'
const VERSION = 1
/** Anything shorter was restarted, not played. */
const MIN_SECONDS = 180
/** Dota files every event under the same mode. Midway came out in December 2026, so older matches are other events. */
const FIRST_DAY = Date.UTC(2026, 11, 1) / 1000

export const noHistory = (): History => ({ people: [], me: '', view: '', runs: {} })
export const itemOf = (id: string): [string, number] | undefined => DATA.items[id] ? [DATA.items[id][0], DATA.items[id][2]] : EXTRA[id]

const isAvatar = (u: unknown): u is string => typeof u === 'string' && /^https:\/\/avatars\.[a-z.]*steamstatic\.com\/[\w./-]+$/.test(u)
const hasHero = (h: unknown): h is string => typeof h === 'string' && Object.hasOwn(INDEX, h)
const isRun = (r: Run) => !!r && Number.isFinite(r.id) && hasHero(r.hero) && Number.isFinite(r.at) && Number.isFinite(r.seconds) && Number.isFinite(r.deaths) && Array.isArray(r.items) && r.items.every(i => typeof i === 'string') && Array.isArray(r.mates) && r.mates.every(hasHero)

/** The first version kept the exact difficulty, as `d`. */
const readHard = ({ d, ...r }: Run & { d?: number }): Run => ({ ...r, hard: r.hard === true || (d ?? 0) >= 5 })

/** Reads saved text. Broken parts are dropped, the rest is kept. */
export function parseHistory(text: string | null): History {
  const out = noHistory()
  try {
    const s = JSON.parse(text ?? '')
    if (!s || !Array.isArray(s.people)) return out
    for (const p of s.people) if (typeof p?.id === 'string' && /^\d+$/.test(p.id) && !out.people.some(x => x.id === p.id)) out.people.push({ id: p.id, nick: typeof p.nick === 'string' ? p.nick.slice(0, 24) : '', avatar: isAvatar(p.avatar) ? p.avatar : '' })
    const known = (id: unknown) => out.people.some(p => p.id === id)
    for (const { id } of out.people) if (Array.isArray(s.runs?.[id])) out.runs[id] = s.runs[id].filter(isRun).map(readHard)
    out.me = known(s.me) ? s.me : ''
    out.view = known(s.view) ? s.view : out.me || out.people[0]?.id || ''
  } catch { return noHistory() }
  return out
}

/** A friend ID, or '' if it cannot be one. The long Steam number works too. */
export function friendId(text: string): string {
  if (!/^\d{1,17}$/.test(text)) return ''
  const n = BigInt(text), base = 76561197960265728n, id = n > base ? n - base : n
  return id > 0n && id < 4294967295n ? String(id) : ''
}

/** What someone's own runs prove. */
export function proof(runs: Run[] = []): Record<Mark, string[]> {
  const won = runs.filter(r => r.win), once = (l: string[]) => [...new Set(l)]
  return {
    have: once(runs.map(r => r.hero)),
    beat: once(won.filter(r => r.hard).map(r => r.hero)),
    ant: once(runs.flatMap(r => r.items)).filter(k => DATA.antiques.includes(k)),
    sou: [],
    ach: []
  }
}

/** Newest first. What you marked, and anything loaded one by one, stay put. */
export function merge(old: Run[], loaded: Run[]): { runs: Run[]; added: number[] } {
  const had = new Map(old.map(r => [r.id, r])), got = new Set(loaded.map(r => r.id))
  const runs = [...loaded.map(r => { const o = had.get(r.id); return o ? { ...r, hard: o.hard, gold: o.gold, shard: o.shard } : r }), ...old.filter(r => !got.has(r.id))]
  return { runs: runs.sort((a, b) => b.at - a.at), added: loaded.filter(r => !had.has(r.id)).map(r => r.id) }
}

// ---- OpenDota. A friend ID goes there and nowhere else.
const API = 'https://api.opendota.com/api/'
const FIELDS = ['hero_id', 'start_time', 'duration', 'player_slot', 'radiant_win', 'deaths', 'item_0', 'item_1', 'item_2', 'item_3', 'item_4', 'item_5', 'heroes']
export class Busy extends Error {}

async function get(path: string) {
  const res = await fetch(API + path, { signal: AbortSignal.timeout(25_000) })
  if (res.status === 429) throw new Busy()
  if (!res.ok) throw new Error('OpenDota answered ' + res.status)
  return res.json()
}

interface Row { match_id: number; hero_id: number; start_time: number; duration: number; player_slot: number; radiant_win: boolean; deaths: number | null; heroes?: Record<string, { hero_id: number }>; [item: `item_${number}`]: number | null }

export function toRun(m: Row): Run | null {
  const hero = HERO_IDS[m.hero_id]
  if (!hero || !(m.duration >= MIN_SECONDS) || !(m.start_time >= FIRST_DAY)) return null
  const items = [0, 1, 2, 3, 4, 5].map(i => ITEM_IDS[String(m[`item_${i}`])]).filter(Boolean)
  // teammates are kept as heroes only, never who they were
  const mates = Object.entries(m.heroes ?? {}).filter(([slot]) => +slot !== m.player_slot).map(([, p]) => HERO_IDS[p.hero_id]).filter(Boolean)
  return { id: m.match_id, hero, win: m.radiant_win === m.player_slot < 128, at: m.start_time, seconds: m.duration, deaths: m.deaths ?? 0, items, mates, hard: false }
}

/** Why there may be nothing to show. */
export type Trouble = '' | 'unknown' | 'private'

export async function loadPerson(id: string): Promise<{ runs: Run[]; avatar: string; trouble: Trouble }> {
  const [rows, player] = await Promise.all([
    get(`players/${id}/matches?game_mode=19&lobby_type=12&significant=0&${FIELDS.map(f => 'project=' + f).join('&')}`),
    get(`players/${id}`)
  ])
  if (!Array.isArray(rows)) throw new Error('OpenDota sent something else')
  const p = player?.profile, avatar = isAvatar(p?.avatarmedium) ? p.avatarmedium : ''
  return { runs: rows.map(toRun).filter(r => r !== null), avatar, trouble: rows.length ? '' : !p?.personaname ? 'unknown' : p.fh_unavailable ? 'private' : '' }
}

async function loadDetail(r: Run): Promise<Pick<Run, 'gold' | 'shard'>> {
  const m = await get('matches/' + r.id), p = m.players?.find((x: { hero_id: number }) => HERO_IDS[x.hero_id] === r.hero)
  return { gold: p?.net_worth ?? 0, shard: !!p?.aghanims_shard }
}

/** OpenDota allows about 60 calls a minute. This leaves room for Refresh. */
const PER_MINUTE = 45, AT_ONCE = 3

interface Status { id: string; text: string; trouble: Trouble; added: number[] }

export function useHistory() {
  const [h, setH] = useState<History>(() => { try { return parseHistory(localStorage.getItem(HISTORY_KEY)) } catch { return noHistory() } })
  const [loading, setLoading] = useState('')
  const [status, setStatus] = useState<Status>({ id: '', text: '', trouble: '', added: [] })
  useEffect(() => { try { localStorage.setItem(HISTORY_KEY, JSON.stringify({ v: VERSION, ...h })) } catch { /* it just forgets */ } }, [h])

  const refresh = useCallback(async (id: string, old: Run[]) => {
    // someone else may be on screen by the time the answer comes
    const done = (s: Status) => setStatus(q => q.id === id ? s : q)
    setLoading(id)
    setStatus({ id, text: 'Checking', trouble: '', added: [] })
    try {
      const { runs, avatar, trouble } = await loadPerson(id)
      const first = !old.length, { added } = merge(old, runs)
      setH(q => q.people.some(p => p.id === id) ? { ...q, people: q.people.map(p => p.id === id ? { ...p, avatar: avatar || p.avatar } : p), runs: { ...q.runs, [id]: merge(q.runs[id] ?? [], runs).runs } } : q)
      done({ id, trouble, added: first ? [] : added, text: trouble ? first ? '' : 'No public runs to load' : first ? '' : added.length ? added.length + (added.length === 1 ? ' new run' : ' new runs') : 'Up to date' })
    } catch (e) {
      done({ id, trouble: '', added: [], text: e instanceof Busy ? 'OpenDota is busy. Try again in a minute' : 'OpenDota did not answer. Try again later' })
    }
    setLoading(q => q === id ? '' : q)
  }, [])

  // rows ask for their details as they come into view
  const queue = useRef({ waiting: [] as { person: string; run: Run }[], asked: new Set<number>(), times: [] as number[], open: 0, timer: 0 })
  const pump = useCallback(function next() {
    const q = queue.current
    clearTimeout(q.timer)
    while (q.waiting.length && q.open < AT_ONCE) {
      const now = Date.now()
      q.times = q.times.filter(t => t > now - 60_000)
      if (q.times.length >= PER_MINUTE) { q.timer = window.setTimeout(next, q.times[0] + 60_100 - now); return }
      const { person, run } = q.waiting.shift()!
      q.times.push(now)
      q.open++
      loadDetail(run)
        .then(d => setH(s => s.runs[person] ? { ...s, runs: { ...s.runs, [person]: s.runs[person].map(r => r.id === run.id ? { ...r, ...d } : r) } } : s))
        .catch(e => {
          // over the limit: wait a minute and try again. Otherwise the row can ask again later
          if (e instanceof Busy) { q.waiting.unshift({ person, run }); q.times = Array(PER_MINUTE).fill(Date.now()) } else q.asked.delete(run.id)
        })
        .finally(() => { q.open--; next() })
    }
  }, [])
  const want = useCallback((person: string, run: Run) => {
    const q = queue.current
    if (run.gold !== undefined || q.asked.has(run.id)) return
    q.asked.add(run.id)
    q.waiting.push({ person, run })
    pump()
  }, [pump])
  /** A row that scrolled away before its turn does not need its call any more. */
  const skip = useCallback((run: Run) => {
    const q = queue.current, i = q.waiting.findIndex(w => w.run.id === run.id)
    if (i >= 0) { q.waiting.splice(i, 1); q.asked.delete(run.id) }
  }, [])

  return { h, setH, loading, status, setStatus, refresh, want, skip }
}
export type HistoryStore = ReturnType<typeof useHistory>
