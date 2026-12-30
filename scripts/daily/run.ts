// The daily job. Reads and writes one folder, which is a checkout of the `data` branch:
//   midway.json      what the site uses
//   rates.json       win rates for each day of the event
//   found.json       totals for souvenirs and augments, and which runs are in them
//   steam/state.json the last match read, and steam/2026-12-28.json the counts for a day
// Usage: STEAM_API_KEY=... node scripts/daily/run.ts <folder>
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { problems, type Site } from './check.ts'
import { day, span } from './dates.ts'
import { DETAILS } from './details.ts'
import { changes, collectFound, type Found, foundProblems, nothing } from './found.ts'
import { fetchOracle, winRates } from './oracle.ts'
import { collectRates, rateLines, type Rates } from './rates.ts'
import { builds, fetchReplays } from './replays.ts'
import { collect, type Days, itemChanges, itemRates, prune } from './steam.ts'
import { trends } from './trends.ts'

const dir = process.argv[2], key = process.env.STEAM_API_KEY
if (!dir) throw new Error('Say which folder holds the data')
if (!key) throw new Error('STEAM_API_KEY is not set')
// GitHub shows these lines without signing in. Errors never contain the key, see net.ts
process.on('uncaughtException', e => { console.log('::error::' + String(e?.stack ?? e).replaceAll(key, 'KEY').split('\n').slice(0, 3).join(' ')); process.exit(1) })
// one record per line keeps the daily changes readable
const lines = (v: unknown) => Array.isArray(v) ? '[\n' + v.map(x => JSON.stringify(x)).join(',\n') + '\n]'
  : v && typeof v === 'object' ? '{\n' + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ':' + JSON.stringify(x)).join(',\n') + '\n}' : JSON.stringify(v)
const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'))
const steam = join(dir, 'steam'), stateFile = join(steam, 'state.json'), siteFile = join(dir, 'midway.json'), ratesFile = join(dir, 'rates.json'), foundFile = join(dir, 'found.json')
mkdirSync(steam, { recursive: true })

const old: Days = Object.fromEntries(readdirSync(steam).filter(f => /^\d/.test(f)).map(f => [f.slice(0, 10), read(join(steam, f))]))
const ratesByDay: Rates = read(existsSync(ratesFile) ? ratesFile : fileURLToPath(new URL('./rates.json', import.meta.url)))
const found: Found = existsSync(foundFile) ? read(foundFile) : nothing(), hadFiles = found.files.length
const [oracle, replays, seq, , notFound] = await Promise.all([fetchOracle(), fetchReplays(), collect(old, key, existsSync(stateFile) ? read(stateFile).seq : null, { rates: ratesByDay }), collectRates(ratesByDay), collectFound(found, process.env.GITHUB_TOKEN)])
const kept = prune(old, Date.now() / 1000), dates = Object.keys(kept).sort()
// the counts are kept even if the rest fails, so the next run does not start over
for (const f of readdirSync(steam)) if (/^\d/.test(f) && !kept[f.slice(0, 10)]) rmSync(join(steam, f))
for (const [d, v] of Object.entries(kept)) writeFileSync(join(steam, d + '.json'), JSON.stringify(v) + '\n')
writeFileSync(ratesFile, JSON.stringify(ratesByDay) + '\n')
if (found.files.length > hadFiles) writeFileSync(foundFile, lines(found) + '\n')
for (const w of notFound) console.log('::warning::Souvenir and augment runs: ' + w)
writeFileSync(stateFile, JSON.stringify({ seq }) + '\n')
if (!dates.length) {
  // the event is over: leave the last good copy and its date alone
  console.log('::notice::No runs in the last week. Nothing to update.')
  process.exit(0)
}

const rates = winRates(oracle), won = builds(replays), items = itemRates(kept), buy = itemChanges(kept), time = (d: string) => Date.parse(d + 'T00:00:00Z') / 1000

// souvenirs and augments never hold up the rest: if they look wrong, the site keeps the ones it has
const before: Site | undefined = existsSync(siteFile) ? read(siteFile) : undefined
const fresh = changes(found), wrong = foundProblems(fresh)
for (const w of wrong.slice(0, 5)) console.log('::warning::Souvenir and augment win rates kept as they were: ' + w)
// the first time there is nothing to keep yet, so the copy that came with the code is used
const lastGood: Site | undefined = !wrong.length ? undefined : before?.found ? before : read(fileURLToPath(new URL('../../src/data/midway.json', import.meta.url)))
const changesOf = (id: string) => {
  if (!wrong.length) return fresh[id]
  const old = lastGood?.heroes.find(h => h.id === id)
  return old && { startRates: old.startRates, souvenirChanges: old.souvenirChanges, augmentChanges: old.augmentChanges }
}
const lastFile = found.files.map(f => f.slice(6, 14)).sort().at(-1) ?? ''
const foundInfo = wrong.length ? lastGood?.found : { runs: found.runs, started: found.started, date: lastFile.replace(/(....)(..)(..)/, '$1-$2-$3') }

const heroes = Object.entries(DETAILS.heroes).map(([id, h]) => {
  const w = won.heroes[id], usual = new Set(w.common.map(c => c[0]))
  return { id, ...h, winRate: rates.heroes[id]!, ...w, best: items[id].filter(([k]) => !usual.has(k)).slice(0, 12),
    itemChanges: buy[id],
    ...changesOf(id) }
})
const site = {
  date: [day(won.newest), dates.at(-1)!].sort().at(-1)!,
  runDates: rates.dates, itemDates: span(time(dates[0]), time(dates.at(-1)!)), itemRuns: dates.reduce((n, d) => n + kept[d].runs, 0),
  baseWinRate: rates.base, runs: rates.runs, winningBuilds: won.wins,
  heroes, pairs: rates.pairs(heroes.map(h => h.id)),
  items: DETAILS.items, souvenirs: DETAILS.souvenirs, antiques: DETAILS.antiques, souvenirGroups: DETAILS.souvenirGroups,
  ...foundInfo && { found: foundInfo },
  meta: { ...rateLines(ratesByDay), ...trends(kept) }
}
if (won.unknown.length) console.log('::warning::Souvenirs the site does not know yet: ' + won.unknown.join(', '))

const bad = problems(site as unknown as Site, before)
if (bad.length) {
  for (const b of bad.slice(0, 20)) console.log('::error::' + b)
  console.log(`${bad.length} problems. The site keeps its last good data.`)
  process.exit(1)
}

writeFileSync(siteFile, '{\n' + Object.entries(site).map(([k, v]) => JSON.stringify(k) + ': ' + lines(v)).join(',\n') + '\n}\n')
console.log(`::notice::${site.itemRuns} runs counted for items (${site.itemDates}), ${site.winningBuilds} winning builds, data from ${site.date}`)
