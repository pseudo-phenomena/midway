// What winners finished with, from the replays Midway of Madness Plus reads (MIT, Umid Sodikov).
import { DETAILS, FINISHED, HERO_BY_DOTA } from './details.ts'

const URL_ = 'https://raw.githubusercontent.com/umidsodikov/midway-of-madness-plus/cloud-data/pub/replays.jsonl.zst'
/** Puppet King. */
const HARD = 5

interface Player { h: number; i?: Record<string, unknown>; s?: string[]; a?: Record<string, number> }
export interface Replay { t: number; win: boolean; diff: number; p: Player[] }
type Share = [string, number, number]

export async function fetchReplays(): Promise<Replay[]> {
  const { zstdDecompressSync } = await import('node:zlib')
  const { download } = await import('./net.ts')
  const text = zstdDecompressSync(await download(URL_)).toString('utf8')
  return text.split('\n').filter(Boolean).map(l => JSON.parse(l))
}

const round = (n: number, to = 10) => Math.round(n * to) / to

/** Counts how many players had each thing, most first. Ties go by name so the order never flickers. */
function shares(players: Player[], things: (p: Player) => Iterable<string>, keep: (id: string) => boolean): Share[] {
  const n = new Map<string, number>()
  for (const p of players) for (const k of new Set(things(p))) if (keep(k)) n.set(k, (n.get(k) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, c]) => [k, round(c / players.length * 100), c])
}

const itemsOf = (p: Player) => Object.keys(p.i ?? {}).map(k => k.replace(/^item_/, ''))
const souvenirsOf = (p: Player) => p.s ?? []

const EVENTS: [string, [string, string][]][] = [
  ['Tubby', [['event_npc_tiny_grow', 'Grow'], ['event_npc_tiny_shrink', 'Shrink']]],
  ['Keeno', [['event_npc_tonko_cooldown_reduction', 'Cooldown Reduction'], ['event_npc_tonko_aoe_bonus', 'Area of Effect']]],
  ['Zappy', [['event_npc_zappy_spell_amp', 'Spell Amplification'], ['event_npc_zappy_magic_resistance', 'Magic Resistance']]]
]

function events(players: Player[]) {
  return EVENTS.flatMap(([round_, choices]) => {
    const counts = choices.map(([id, name]) => [name, players.filter(p => p.a?.[id]).length] as [string, number]).sort((a, b) => b[1] - a[1])
    const all = counts[0][1] + counts[1][1]
    if (!all) return []
    const top = Math.round(counts[0][1] / all * 100)
    return [[round_, [[counts[0][0], top], [counts[1][0], 100 - top]]]]
  })
}

/** Finished items that winners had more often with this souvenir than without it. */
function goesWith(players: Player[], souvenir: string): string[] {
  const with_ = players.filter(p => souvenirsOf(p).includes(souvenir))
  const usual = new Map(shares(players, itemsOf, k => FINISHED.has(k)).map(([k, s]) => [k, s]))
  return shares(with_, itemsOf, k => FINISHED.has(k))
    .filter(([k, s, n]) => n >= 3 && s > usual.get(k)!)
    .sort((a, b) => (b[1] - usual.get(b[0])!) - (a[1] - usual.get(a[0])!)).slice(0, 3).map(([k]) => k)
}

export function builds(replays: Replay[]) {
  const wins = replays.filter(r => r.win && r.diff >= HARD)
  const byHero = new Map(Object.keys(DETAILS.heroes).map(id => [id, [] as Player[]]))
  for (const r of wins) for (const p of r.p) byHero.get(HERO_BY_DOTA.get(p.h) ?? '')?.push(p)
  const unknown = new Set<string>()
  const heroes = Object.fromEntries([...byHero].map(([id, players]) => {
    const souvenirs = shares(players, souvenirsOf, k => { const ok = k in DETAILS.souvenirs; if (!ok) unknown.add(k); return ok }).slice(0, 22)
    const augments = shares(players, p => Object.keys(p.a ?? {}), k => k in DETAILS.augments).slice(0, 30).map(([k, share]) => {
      const [name, ability, icon, kind] = DETAILS.augments[k]
      return [name, ability, icon, share, kind]
    })
    return [id, {
      builds: players.length,
      common: shares(players, itemsOf, k => FINISHED.has(k)).slice(0, 6).map(([k, s]) => [k, s]),
      souvenirs: souvenirs.slice(0, 8), moreSouvenirs: souvenirs.slice(8),
      augments, events: events(players),
      souvenirItems: Object.fromEntries(souvenirs.map(([k]) => [k, goesWith(players, k)]))
    }]
  }))
  return { heroes, wins: wins.length, newest: wins.reduce((t, r) => Math.max(t, r.t), 0), unknown: [...unknown] }
}
