import { readFileSync } from 'node:fs'

/** Things that only change when the game does: names, prices, picture cells and Dota's item numbers. */
interface Details {
  /** Items worth suggesting. The rest are parts and starting items. */
  finished: string[]
  antiques: string[]
  heroes: Record<string, { dota: number; name: string; roles: string; free: number; portrait: number; cutout: number }>
  /** Augment id to [name, ability, cell in icons.webp, kind]. Kinds are explained in src/data.ts. */
  augments: Record<string, [string, string, number, number]>
  itemIds: Record<string, string>
  items: Record<string, [string, number, number, (string | number)[]]>
  souvenirs: Record<string, [string, number]>
  souvenirGroups: Record<string, string[]>
}

export const DETAILS: Details = JSON.parse(readFileSync(new URL('details.json', import.meta.url), 'utf8'))
export const FINISHED = new Set(DETAILS.finished)
export const HERO_BY_DOTA = new Map(Object.entries(DETAILS.heroes).map(([id, h]) => [h.dota, id]))
