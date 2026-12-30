import raw from './data/midway.json'

/** [item or souvenir id, share or win rate in percent, count] */
type Share = [string, number, number?]
/** [name, ability, icon, share, kind]. Kind 0 is an ability upgrade, 1 fits any item or souvenir, 2 is neither. */
type Augment = [string, string, number, number, number]
/** [round, [[choice, share], ...]] */
type EventPick = [string, [string, number][]]

export interface Hero {
  id: string
  name: string
  /** Letters from ROLE, most important first. A judgment call, not game data. */
  roles: string
  free: number
  /** Cell in portraits.webp. */
  portrait: number
  /** Cell in cutouts.webp. */
  cutout: number
  /** Percent of runs won in the last few days, every difficulty. */
  winRate: number
  /** Winning builds at Puppet King or harder that the shares below are out of. */
  builds: number
  common: Share[]
  best: Share[]
  souvenirs: Share[]
  moreSouvenirs: Share[]
  augments: Augment[]
  events: EventPick[]
  /** Souvenir id to the items winners had with it. */
  souvenirItems: Record<string, string[]>
  /** [item, win rate with it minus without it at equal gold in points, percent of runs that had it, runs], best first. Every difficulty. */
  itemChanges: [string, number, number, number][]
  /** [souvenir, win rate of runs started with it, that minus the other starts, percent of players who did, players], best first. Puppet King or harder. */
  startRates: [string, number, number, number, number][]
  /** [souvenir, win rate with it minus without it in points, percent of players who had it, players], best first. Puppet King or harder, final round reached. */
  souvenirChanges: [string, number, number, number][]
  /** [name, ability or souvenir, icon, change, percent who had it, kind, players], best first. An upgrade to a souvenir is compared with others who had it. */
  augmentChanges: [string, string, number, number, number, number, number][]
}

interface Data {
  date: string
  runDates: string
  itemDates: string
  /** Runs behind the item win rates. Missing in the first snapshot, which came from the wiki. */
  itemRuns?: number
  baseWinRate: number
  runs: number
  winningBuilds: number
  /** Runs behind the souvenir and augment changes, and the day the last of them came in. */
  found: { runs: number; started: number; date: string }
  heroes: Hero[]
  /** pairs[a][b - a - 1] is how much heroes a and b lift each other, in tenths of a percent. */
  pairs: number[][]
  /** [name, price, cell in items.webp, parts]. A number in parts is a recipe, as a negative price. */
  items: Record<string, [string, number, number, (string | number)[]]>
  /** [name, cell in icons.webp] */
  souvenirs: Record<string, [string, number]>
  antiques: string[]
  /** Hero id, or * for shared, to its souvenirs. */
  souvenirGroups: Record<string, string[]>
  /** Missing until the daily job has run once with it. */
  meta?: Meta
}
export interface Meta {
  days: string[]
  /** Win rate of all runs on each day, in percent. */
  average: number[]
  runs: number
  /** Hero id to win rates on each day. */
  heroes: Record<string, number[]>
  /** [item, percent of players who carry it now, percent before] */
  items: [string, number, number][]
  /** [hero, most carried items now, the ones on the rise], biggest change first */
  builds: [string, string[], string[]][]
}

export const DATA = raw as unknown as Data
export const META: Meta = DATA.meta ?? { days: [], average: [], runs: 0, heroes: {}, items: [], builds: [] }
/** Days that make up "now". One day alone jumps about. */
export const NOW = 3
export const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
/** The last few days, or the older numbers if there are no daily ones. */
const recent = (l: number[] | undefined, old: number) => l?.length ? mean(l.slice(-NOW)) : old
/** Average win rate now. */
export const BASE = recent(META.average, DATA.baseWinRate)
export const HEROES: Hero[] = DATA.heroes.map(h => ({ ...h, winRate: recent(META.heroes[h.id], h.winRate) }))
export const INDEX: Record<string, number> = Object.fromEntries(HEROES.map((h, i) => [h.id, i]))
export const heroOf = (id: string) => HEROES[INDEX[id]]
export const FREE = HEROES.filter(h => h.free).map(h => h.id)
export const HERO_OPTIONS = HEROES.map(h => ({ id: h.id, name: h.name })).sort((a, b) => a.name.localeCompare(b.name))
export const shortDate = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
export const DATA_DATE = shortDate(DATA.date)

export type RoleKey = 'F' | 'D' | 'H' | 'C'
/** c is the glow of a role nobody covers yet, d the icon: a shield, a sword, a healing cross and a spell. */
export const ROLE: Record<RoleKey, { label: string; c: string; d: string }> = {
  F: { label: 'Frontline', c: '#8FD1E8', d: 'M12 3.2l7 2.7v5.6c0 4.6-2.8 7.6-7 9.4-4.2-1.8-7-4.8-7-9.4V5.9z' },
  D: { label: 'Damage', c: '#FF7A5F', d: 'M13.7 16.7 4.8 7.8a2.1 2.1 0 0 1 3-3l8.9 8.9M11.8 18.6l6.8-6.8M16.1 16.1l1.6 1.6M19.8 19.8h.01' },
  H: { label: 'Healer', c: '#7ED957', d: 'M9.3 4h5.4v5.3H20v5.4h-5.3V20H9.3v-5.3H4V9.3h5.3z' },
  C: { label: 'Control', c: '#F0C75E', d: 'M12 3.5c.9 5.2 3.3 7.6 8.5 8.5-5.2.9-7.6 3.3-8.5 8.5-.9-5.2-3.3-7.6-8.5-8.5 5.2-.9 7.6-3.3 8.5-8.5zM19.5 4.5h.01M4.5 19.5h.01' }
}
export const ROLE_KEYS: RoleKey[] = ['F', 'D', 'H', 'C']
export const roles = (s: string) => [...s].map(r => ROLE[r as RoleKey])

/** Where a cell sits in a picture sheet, as a CSS background position. */
const at = (n: number, cols: number, rows: number) => (n % cols) / (cols - 1) * 100 + '% ' + Math.floor(n / cols) / (rows - 1) * 100 + '%'
export const portraitAt = (i: number) => at(HEROES[i].portrait, 8, 4)
export const cutoutAt = (i: number) => at(HEROES[i].cutout, 8, 4)
export const itemCell = (n: number) => at(n, 20, 10)
export const itemAt = (id: string) => itemCell(DATA.items[id][2])
export const iconAt = (n: number) => at(n, 20, 19)

export const pct = (n: number) => Math.round(n) + '%'
export const num = (n: number) => n.toLocaleString('en-US')
export const gold = (n: number) => num(n) + 'g'

/** How much two heroes lift each other's win rate, in percent. */
export const pair = (a: number, b: number) => (a < b ? DATA.pairs[a][b - a - 1] : DATA.pairs[b][a - b - 1]) / 10
/** Estimated win rate for a team of hero indexes: the average, plus each hero, plus each pair. */
export const estimate = (team: number[]) => {
  let s = BASE
  team.forEach((a, i) => {
    s += HEROES[a].winRate - BASE
    for (let j = i + 1; j < team.length; j++) s += pair(a, team[j])
  })
  return s
}

export type Sort = 'wr' | 'az'
export const heroOrder = (sort: Sort) => HEROES.map((_, i) => i).sort((a, b) => sort === 'az' ? HEROES[a].name.localeCompare(HEROES[b].name) : HEROES[b].winRate - HEROES[a].winRate)

/** Colors for a slanted tab or filter. */
export const tabLook = (on: boolean) => ({ on, bg: on ? '#E9EEF2' : '#2C343B', fg: on ? '#0A0C0E' : '#DCE3E8' })
