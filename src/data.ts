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
  /** Percent of runs won, every difficulty. */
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
}

export const DATA = raw as unknown as Data
export const HEROES = DATA.heroes
export const INDEX: Record<string, number> = Object.fromEntries(HEROES.map((h, i) => [h.id, i]))
export const heroOf = (id: string) => HEROES[INDEX[id]]
export const FREE = HEROES.filter(h => h.free).map(h => h.id)
export const HERO_OPTIONS = HEROES.map(h => ({ id: h.id, name: h.name })).sort((a, b) => a.name.localeCompare(b.name))
export const DATA_DATE = new Date(DATA.date + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

export type RoleKey = 'F' | 'D' | 'H' | 'C'
export const ROLE: Record<RoleKey, { label: string; c: string; d: string }> = {
  F: { label: 'Frontline', c: '#8FD1E8', d: 'M12 3l7.5 3v5.5c0 4.8-3.2 7.8-7.5 9.5-4.3-1.7-7.5-4.7-7.5-9.5V6z' },
  D: { label: 'Damage', c: '#FF7A5F', d: 'M20 4l-10 10M20 4h-4.5M20 4v4.5M6 11.5l6.5 6.5M9 15l-5 5' },
  H: { label: 'Healer', c: '#7ED957', d: 'M12 4.5v15M4.5 12h15' },
  C: { label: 'Control', c: '#F0C75E', d: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9' }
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
  let s = DATA.baseWinRate
  team.forEach((a, i) => {
    s += HEROES[a].winRate - DATA.baseWinRate
    for (let j = i + 1; j < team.length; j++) s += pair(a, team[j])
  })
  return s
}

export type Sort = 'wr' | 'az'
export const heroOrder = (sort: Sort) => HEROES.map((_, i) => i).sort((a, b) => sort === 'az' ? HEROES[a].name.localeCompare(HEROES[b].name) : HEROES[b].winRate - HEROES[a].winRate)

/** Colors for a slanted tab or filter. */
export const tabLook = (on: boolean) => ({ on, bg: on ? '#E9EEF2' : '#2C343B', fg: on ? '#0A0C0E' : '#DCE3E8' })
