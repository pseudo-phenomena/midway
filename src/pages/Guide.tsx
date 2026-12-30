import { useState } from 'react'
import { augments, firstPicks, items, rankedSouvenirs, shade, signed, staples, type Take } from '../changes.ts'
import { DATA, estimate, gold, HEROES, heroOf, INDEX, num, pct, portraitAt, roles, shortDate, tabLook } from '../data.ts'
import { InfoCard } from '../hover.tsx'
import { HeroPicker, RoleTags, Slants } from '../parts.tsx'
import type { State, Update } from '../store.ts'

export type Tab = 'items' | 'souv' | 'aug'
const TABS: [Tab, string][] = [['items', 'Items'], ['souv', 'Souvenirs'], ['aug', 'Augments']]
const HARD = num(DATA.found.runs) + ' runs at Puppet King or harder, up to ' + shortDate(DATA.found.date) + '.'

/** Everything this hero can take, best first, with a tag for the ones worth pointing out. */
function ranked(id: string, tab: Tab): (Take & { tag: string })[] {
  const h = heroOf(id), had = (x: Take) => (x.sub && x.sub + ', ') + pct(x.had) + ' had it'
  if (tab === 'items') {
    const all = items(h), staple = staples(all)
    return all.map(x => ({ ...x, tag: staple.includes(x) ? 'Staple' : '', sub: gold(DATA.items[x.tip.slice(2)][1]) + ', ' + had(x) }))
  }
  return tab === 'souv' ? rankedSouvenirs(h).map(x => ({ ...x, tag: x.own ? 'Own' : '', sub: had(x) })) : augments(h).map(x => ({ ...x, tag: '', sub: had(x) }))
}

export function guideView(s: State, tab: Tab) {
  const h = heroOf(s.hero), i = INDEX[h.id]
  const mates = HEROES.map((_, j) => j).filter(j => j !== i).map(j => ({ j, e: estimate([i, j]) })).sort((a, b) => b.e - a.e).slice(0, 8)
  return {
    name: h.name, roles: roles(h.roles), face: portraitAt(i),
    note: s.you && s.you !== h.id ? 'Just looking. Your pick stays ' + heroOf(s.you).name : 'All the numbers behind the cheat sheet',
    about: 'Win rate with it minus win rate without it, in points, at similar gold. ' + (tab === 'items' ? 'Every difficulty, ' + DATA.itemDates + '.' : HARD),
    starts: tab === 'souv' ? firstPicks(h).map(x => ({ ...x, sub: pct(x.had) + ' of starts' })) : [],
    rows: ranked(h.id, tab),
    mates: mates.map(m => ({ name: HEROES[m.j].name, pos: portraitAt(m.j), sub: roles(HEROES[m.j].roles).map(r => r.label).join(', '), num: pct(m.e) })),
    events: h.events.map(([round, [first, second]]) => ({ tip: 'e:' + first[0] + '|' + second[0], round: round[0], name: first[0], sub: round + '. The rest took ' + second[0], num: pct(first[1]) }))
  }
}

export function Guide({ s, update }: { s: State; update: Update }) {
  const [tab, setTab] = useState<Tab>('items')
  const v = guideView(s, tab), tabs = TABS.map(([k, label]) => ({ ...tabLook(tab === k), label, tap: () => setTab(k) }))
  // looking someone up never changes your pick
  const pick = (id: string) => update({ hero: id })
  return (
    <>
      <section className="beam band gband" aria-label="Hero to look up">
        <span className="sh bp" aria-hidden="true" style={{ backgroundPosition: v.face }} />
        <div className="bt">
          <h1>
            <HeroPicker label="Hero to look up" value={s.hero} name={v.name} onPick={pick} />
          </h1>
          <span className="bn">{v.note}</span>
        </div>
        <RoleTags roles={v.roles} />
      </section>
      <div className="gcols">
        <section className="cbox gteam" aria-label="Team and events">
          <h2>Best teammates<span className="wl">win rate together</span></h2>
          <ul>
            {v.mates.map(m => (
              <li key={m.name} className="gcard">
                <span className="sh" aria-hidden="true" style={{ backgroundPosition: m.pos }} />
                <span className="gn">{m.name}<small>{m.sub}</small></span>
                <b>{m.num}</b>
              </li>
            ))}
          </ul>
          <h2>Event picks<span className="wl">% of winners</span></h2>
          <ul className="gevents">
            {v.events.map(e => (
              <li key={e.tip + e.round} className="gcard" data-tip={e.tip} tabIndex={0}>
                <span className="in ground" aria-hidden="true">{e.round}</span>
                <span className="gn">{e.name}<small>{e.sub}</small></span>
                <b>{e.num}</b>
              </li>
            ))}
          </ul>
        </section>
        <section className="cbox gmain" aria-label="What to take">
          <div className="gtabs"><Slants list={tabs} padding="0 26px" /></div>
          <p className="gnote">{v.about}</p>
          {v.starts.length > 0 && (
            <>
              <h3>Start with</h3>
              <ul className="gstarts">
                {v.starts.map(x => (
                  <li key={x.tip} className="gcard" data-tip={x.tip} tabIndex={0}>
                    <span className={x.pic} aria-hidden="true" style={{ backgroundPosition: x.pos }} />
                    <span className="gn">{x.name}<small>{x.sub}</small></span>
                    <b style={{ color: shade(x.by) }}>{signed(x.by)}</b>
                  </li>
                ))}
              </ul>
              <h3>Any time, best to worst</h3>
            </>
          )}
          <div className="gscroll">
            {/* a new hero or tab starts from the top again */}
            <ol key={s.hero + tab}>
              {v.rows.map((r, i) => (
                <li key={r.tip} className="lad" data-tip={r.tip} tabIndex={0}>
                  <span className="lr">{i + 1}</span>
                  <span className={r.pic} aria-hidden="true" style={{ backgroundPosition: r.pos }} />
                  <span className="gn"><span>{r.name}{r.tag && <i className="tag">{r.tag}</i>}</span><small>{r.sub}</small></span>
                  <span className="lb" aria-hidden="true"><i style={{ [r.by < 0 ? 'right' : 'left']: '50%', width: Math.min(50, Math.abs(r.by) * 2.6) + '%', background: shade(r.by) }} /></span>
                  <b style={{ color: shade(r.by) }}>{signed(r.by)}</b>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
      <InfoCard />
    </>
  )
}
