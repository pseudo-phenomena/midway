// Hero and pair win rates from Midway Oracle (MIT, ImBIOS).
import { DETAILS } from './details.ts'
import { json } from './net.ts'
import { span } from './dates.ts'

const URL_ = 'https://raw.githubusercontent.com/ImBIOS/midway-of-madness/main/public/data/midway-data.json'

export interface Oracle {
  meta: { totalRuns: number; overallWinRate: number; dataRangeStart: number; dataRangeEnd: number }
  heroes: { id: number; winRate: number }[]
  synergies: { heroA: number; heroB: number; synergyLift: number }[]
}

export const fetchOracle = (): Promise<Oracle> => json(URL_)

export function winRates(o: Oracle) {
  const rate = new Map(o.heroes.map(h => [h.id, h.winRate]))
  const heroes = Object.fromEntries(Object.entries(DETAILS.heroes).map(([id, h]) => [id, rate.get(h.dota)]))
  const lift = new Map(o.synergies.flatMap(s => [[s.heroA + ' ' + s.heroB, s.synergyLift], [s.heroB + ' ' + s.heroA, s.synergyLift]] as [string, number][]))
  return {
    heroes, base: o.meta.overallWinRate, runs: o.meta.totalRuns, dates: span(o.meta.dataRangeStart, o.meta.dataRangeEnd),
    /** Tenths of a percent for each pair, given the order heroes are listed in. */
    pairs: (order: string[]) => order.slice(0, -1).map((a, i) => order.slice(i + 1).map(b => Math.round(lift.get(DETAILS.heroes[a].dota + ' ' + DETAILS.heroes[b].dota)! * 10)))
  }
}
