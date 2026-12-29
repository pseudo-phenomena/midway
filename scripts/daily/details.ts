import { readFileSync } from 'node:fs'

/** Things that only change when the game does: names, prices and picture cells. */
interface Details {
  /** Items worth suggesting. The rest are parts and starting items. */
  finished: string[]
  antiques: string[]
  heroes: Record<string, { name: string; roles: string; free: number; portrait: number; cutout: number }>
  /** Augment id to [name, ability, cell in icons.webp, kind]. Kinds are explained in src/data.ts. */
  augments: Record<string, [string, string, number, number]>
  items: Record<string, [string, number, number, (string | number)[]]>
  souvenirs: Record<string, [string, number]>
  souvenirGroups: Record<string, string[]>
}

export const DETAILS: Details = JSON.parse(readFileSync(new URL('details.json', import.meta.url), 'utf8'))
export const FINISHED = new Set(DETAILS.finished)

/** Dota's own numbers for heroes and items, shared with the site. */
export const IDS: { heroes: Record<string, string>; items: Record<string, string> } = JSON.parse(readFileSync(new URL('../../src/data/ids.json', import.meta.url), 'utf8'))
export const HERO_BY_DOTA = new Map(Object.entries(IDS.heroes).map(([n, id]) => [+n, id]))
export const DOTA_BY_HERO = Object.fromEntries(Object.entries(IDS.heroes).map(([n, id]) => [id, +n]))
