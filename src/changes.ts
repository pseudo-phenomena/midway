import { DATA, type Hero, HEROES, iconAt, itemAt } from './data.ts'

/** Something you can take, with how much it changes this hero's win rate. */
export interface Take {
  tip: string
  /** Picture class and cell. Augments that fit anything have no picture of their own. */
  pic: 'si' | 'sq rnd' | 'sq' | 'plus'
  pos: string
  name: string
  sub: string
  /** Win rate with it minus without it, in points. */
  by: number
  /** Percent of players who had it. */
  had: number
}

const item = ([id, by, had]: [string, number, number, number]): Take => ({ tip: 'i:' + id, pic: 'si', pos: itemAt(id), name: DATA.items[id][0], sub: '', by, had })
const souvenir = (id: string, by: number, had: number, sub = ''): Take => ({ tip: 's:' + id, pic: 'sq rnd', pos: iconAt(DATA.souvenirs[id][1]), name: DATA.souvenirs[id][0], sub, by, had })
const best = (l: Take[]) => l.sort((a, b) => b.by - a.by)

/** Every item with enough runs, best first. */
export const items = (h: Hero) => best(h.itemChanges.map(item))
/** The four most bought. Nearly everyone has them, so their win rate says less, but you want to see them. */
export const staples = (all: Take[]) => best([...all].sort((a, b) => b.had - a.had).slice(0, 4))
export const souvenirs = (h: Hero) => best(h.souvenirChanges.map(([id, by, had]) => souvenir(id, by, had)))
/** Souvenir upgrades are left out: they are only worth something once you have the souvenir. */
export const augments = (h: Hero): Take[] => best(h.augmentChanges.filter(a => a[5] !== 2).map(([name, of, icon, by, had, kind]) => ({
  tip: 'a:' + [name, of, kind].join('|'), by, had,
  ...kind === 1 ? { pic: 'plus' as const, pos: '0 0', name, sub: 'Fits anything' } : { pic: 'sq' as const, pos: iconAt(icon), name: of, sub: name }
})))

/** Starting souvenirs, best first, compared with this hero's other starts. `won` is the plain win rate. */
export const starts = (h: Hero) => h.startRates.map(([id, won, by, had]) => ({ ...souvenir(id, by, had), won })).sort((a, b) => b.by - a.by)
/** Four to look for before round 1. One is always the hero's own, since most offers have those. */
export function firstPicks(h: Hero) {
  const all = starts(h), top = all.slice(0, 4), own = all.find(x => mine(h, x))
  return own && !top.includes(own) ? [...top.slice(0, 3), own] : top
}

const mine = (h: Hero, x: Take) => DATA.souvenirGroups[h.id].includes(x.tip.slice(2))
const OWNER = new Map(HEROES.flatMap(h => DATA.souvenirGroups[h.id].map(id => [id, h] as const)))
/** The hero's own souvenirs with the upgrade that helps most, and everyone else's with whose they are. */
export function souvenirGroups(h: Hero): { own: Take[]; others: Take[] } {
  const own: Take[] = [], others: Take[] = []
  for (const x of souvenirs(h)) {
    if (mine(h, x)) {
      const up = h.augmentChanges.filter(a => a[5] === 2 && a[1] === x.name && a[3] >= 2).sort((a, b) => b[3] - a[3])[0]
      own.push({ ...x, sub: up ? 'Best upgrade: ' + up[0] : '' })
    } else {
      const who = OWNER.get(x.tip.slice(2))
      others.push({ ...x, sub: who ? who.name + '’s souvenir' : '' })
    }
  }
  return { own, others }
}

/** The worst few that really lower the win rate, worst first, without anything already shown. */
export const worst = <T extends Take>(all: T[], n: number, shown: Take[] = []): T[] => all.filter(x => x.by < 0 && !shown.some(s => s.tip === x.tip)).slice(-n).reverse()

export const signed = (by: number) => (by > 0 ? '+' : by < 0 ? '−' : '') + Math.abs(by).toFixed(1)
/** Green helps, orange hurts, and gray is too close to call. */
export const shade = (by: number) => by >= 1.5 ? '#7ED957' : by <= -1.5 ? '#FF8A6B' : '#C2CAD1'
