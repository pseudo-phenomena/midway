// Nothing is published unless it passes. The site then stays on the last good copy.
import { DETAILS } from './details.ts'
import type { AugmentChange, SouvenirChange, StartRate } from './found.ts'
import type { ItemChange } from './steam.ts'

type Share = [string, number, number?]
interface Hero { id: string; winRate: number; builds: number; common: Share[]; best: Share[]; souvenirs: Share[]; moreSouvenirs: Share[]; augments: [string, string, number, number, number][]; events: unknown[]; souvenirItems: Record<string, string[]>; itemChanges?: ItemChange[]; startRates?: StartRate[]; souvenirChanges?: SouvenirChange[]; augmentChanges?: AugmentChange[] }
export interface Site { date: string; runDates: string; itemDates: string; itemRuns?: number; baseWinRate: number; runs: number; winningBuilds: number; found?: { runs: number; started: number; date: string }; heroes: Hero[]; pairs: number[][]; meta: { days: string[]; average: number[]; heroes: Record<string, number[]> } }

export function problems(now: Site, before?: Site): string[] {
  const out: string[] = []
  const say = (bad: boolean, text: string) => { if (bad) out.push(text) }
  const ids = Object.keys(DETAILS.heroes)
  const pct = (n: unknown) => typeof n === 'number' && n >= 0 && n <= 100
  say(now.heroes.length !== ids.length || ids.some(id => !now.heroes.some(h => h.id === id)), 'A hero is missing')
  say(now.pairs.length !== ids.length - 1 || now.pairs.some((p, i) => p.length !== ids.length - 1 - i || p.some(n => !Number.isFinite(n) || Math.abs(n) > 300)), 'A pair of heroes has no number, or a wild one')
  say(!pct(now.baseWinRate), 'The average win rate is not a percentage')
  say(!(now.runs >= 100_000), `Only ${now.runs} runs behind the hero win rates`)
  say(!(now.winningBuilds >= 1_000), `Only ${now.winningBuilds} winning builds`)
  say(!((now.itemRuns ?? 0) >= 5_000), `Only ${now.itemRuns} runs behind the item win rates`)
  say(!/^\d{4}-\d\d-\d\d$/.test(now.date), 'The date is broken')
  say([now.meta.average, ...ids.map(id => now.meta.heroes[id] ?? [])].some(l => l.length !== now.meta.days.length || !l.every(pct)), 'A daily win rate is missing')
  for (const h of now.heroes) {
    const lists = [h.common, h.best, h.souvenirs, h.moreSouvenirs].flat()
    say(![h.winRate, ...lists.map(x => x[1]), ...h.augments.map(a => a[3])].every(pct), `${h.id} has a number that is not between 0 and 100`)
    say(!!h.itemChanges && (h.itemChanges.length < 8 || h.itemChanges.some(([k, n]) => !DETAILS.items[k] || !Number.isFinite(n) || Math.abs(n) > 40)), `${h.id} has too few item comparisons, or a wild one`)
    say(h.builds < 20, `${h.id} has only ${h.builds} winning builds`)
    say(h.common.length < 6 || h.best.length < 8 || h.souvenirs.length < 8 || h.augments.length < 16 || !h.events.length, `${h.id} has a list that is too short`)
    say([...h.common, ...h.best].some(([k]) => !DETAILS.items[k]) || Object.values(h.souvenirItems).flat().some(k => !DETAILS.items[k]), `${h.id} has an item with no picture`)
    say([...h.souvenirs, ...h.moreSouvenirs].some(([k]) => !DETAILS.souvenirs[k]), `${h.id} has a souvenir with no picture`)
    const old = before?.heroes.find(x => x.id === h.id)
    if (!old) continue
    // against the average, so everyone rising together as players learn the event is not a jump
    say(Math.abs((h.winRate - now.baseWinRate) - (old.winRate - before!.baseWinRate)) > 8, `${h.id} went from ${old.winRate}% to ${h.winRate}%, far from how the average moved`)
    const top = old.common[0], same = h.common.find(x => x[0] === top[0])
    say(!same || Math.abs(same[1] - top[1]) > 25, `${h.id} suddenly stopped building ${top[0]}`)
    const best = before!.itemRuns ? old.best.slice(0, 12).flatMap(([k, n]) => { const x = h.best.find(b => b[0] === k); return x ? [Math.abs(x[1] - n)] : [] }) : []
    say(best.length > 0 && best.reduce((a, b) => a + b, 0) / best.length > 12, `${h.id} item win rates jumped`)
  }
  if (before) {
    say(Math.abs(now.baseWinRate - before.baseWinRate) > 15, `The average win rate went from ${before.baseWinRate}% to ${now.baseWinRate}%`)
    say(now.winningBuilds < before.winningBuilds * 0.7, `Winning builds fell from ${before.winningBuilds} to ${now.winningBuilds}`)
    say(now.date < before.date, `The data is older than what the site has (${now.date})`)
  }
  return out
}
