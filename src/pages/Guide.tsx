import { augments, firstPicks, items, shade, signed, souvenirGroups, staples, type Take, worst } from '../changes.ts'
import { DATA, estimate, gold, HEROES, heroOf, INDEX, num, pair, pct, portraitAt, roles, shortDate } from '../data.ts'
import { InfoCard } from '../hover.tsx'
import { HeroPicker, RoleTags } from '../parts.tsx'
import type { State, Update } from '../store.ts'

/** Always at least four, and past that only things that really help. */
const top = (l: Take[], n: number) => l.slice(0, n).filter((x, i) => i < 4 || x.by >= .5)
const less = (rows: Take[]) => rows.map(x => ({ ...x, num: signed(x.by), color: shade(x.by), note: pct(x.had) + ' had it' }))

export function guideView(s: State) {
  const h = heroOf(s.hero), i = INDEX[h.id], all = items(h), staple = staples(all)
  const { own, others } = souvenirGroups(h), aug = augments(h), take = top(others, 4), takeAug = top(aug, 5)
  const mates = HEROES.map((_, j) => j).filter(j => j !== i).map(j => ({ j, e: estimate([i, j]), p: pair(i, j) })).sort((a, b) => b.e - a.e).slice(0, 8)
  return {
    name: h.name, roles: roles(h.roles), face: portraitAt(i),
    note: s.you && s.you !== h.id ? 'Just looking. Your pick stays ' + heroOf(s.you).name : 'All the numbers behind the cheat sheet',
    ladder: all.map(x => ({ ...x, staple: staple.includes(x), sub: gold(DATA.items[x.tip.slice(2)][1]) + ', ' + pct(x.had) + ' had it' })),
    souvenirs: [
      { title: 'Start with', note: 'win rate', rows: firstPicks(h).map(x => ({ ...x, num: pct(x.won), color: '#FFFFFF', note: pct(x.had) + ' of starts' })) },
      { title: 'Hero souvenirs', note: '', rows: less(own) },
      { title: 'Take', note: '', rows: less(take) },
      { title: 'Avoid', note: '', rows: less(worst(others, 4, take)) }
    ],
    augments: [
      { title: 'Take', note: '', rows: less(takeAug) },
      { title: 'Avoid', note: '', rows: less(worst(aug, 5, takeAug)) }
    ],
    mates: mates.map(m => ({ name: HEROES[m.j].name, pos: portraitAt(m.j), sub: roles(HEROES[m.j].roles).map(r => r.label).join(', '), num: pct(m.e) })),
    events: h.events.map(([round, [first, second]]) => ({ tip: 'e:' + first[0] + '|' + second[0], round: round[0], name: first[0], sub: round + '. The rest took ' + second[0], num: pct(first[1]) }))
  }
}

type Group = ReturnType<typeof guideView>['souvenirs'][number]
const Lists = ({ groups }: { groups: Group[] }) => (
  <div className="gtwo">
    {groups.map(g => (
      <div key={g.title} className="glist">
        <h3>{g.title}{g.note && <span className="wl">{g.note}</span>}</h3>
        <ul>
          {g.rows.map(r => (
            <li key={r.tip} className="gcard" data-tip={r.tip} tabIndex={0}>
              <span className={r.pic} aria-hidden="true" style={{ backgroundPosition: r.pos }} />
              <span className="gn">{r.name}{r.sub && <small>{r.sub}</small>}</span>
              <span className="gv"><b style={{ color: r.color }}>{r.num}</b><small>{r.note}</small></span>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </div>
)

export function Guide({ s, update }: { s: State; update: Update }) {
  const v = guideView(s)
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
      <p className="gnote">
        Numbers are win rate with it minus win rate without it, in points, for this hero at similar gold.
        Items come from every difficulty, {DATA.itemDates}. Souvenirs and augments come from {num(DATA.found.runs)} runs at Puppet King or harder, up to {shortDate(DATA.found.date)}.
      </p>
      <div className="gcols">
        <div className="gside">
          <section className="cbox gitems">
            <h2>What to buy, best to worst</h2>
            <ol>
              {v.ladder.map((r, i) => (
                <li key={r.tip} className="lad" data-tip={r.tip} tabIndex={0}>
                  <span className="lr">{i + 1}</span>
                  <span className="si" aria-hidden="true" style={{ backgroundPosition: r.pos }} />
                  <span className="gn"><span>{r.name}{r.staple && <i className="staple">Staple</i>}</span><small>{r.sub}</small></span>
                  <span className="lb" aria-hidden="true"><i style={{ [r.by < 0 ? 'right' : 'left']: '50%', width: Math.min(50, Math.abs(r.by) * 3.6) + '%', background: shade(r.by) }} /></span>
                  <b style={{ color: shade(r.by) }}>{signed(r.by)}</b>
                </li>
              ))}
            </ol>
          </section>
          <section className="cbox">
            <h2>Event picks<span className="wl">% of winners who chose it</span></h2>
            <ul className="gevents">
              {v.events.map(e => (
                <li key={e.tip + e.round} className="gcard" data-tip={e.tip} tabIndex={0}>
                  <span className="in ground" aria-hidden="true">{e.round}</span>
                  <span className="gn">{e.name}<small>{e.sub}</small></span>
                  <span className="gv"><b>{e.num}</b></span>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="gside">
          <section className="cbox"><h2>Souvenirs</h2><Lists groups={v.souvenirs} /></section>
          <section className="cbox"><h2>Augments</h2><Lists groups={v.augments} /></section>
          <section className="cbox">
            <h2>Best teammates<span className="wl">win rate together</span></h2>
            <ul className="gmates">
              {v.mates.map(m => (
                <li key={m.name} className="gcard gmate">
                  <span className="sh" aria-hidden="true" style={{ backgroundPosition: m.pos }} />
                  <span className="gn">{m.name}<small>{m.sub}</small></span>
                  <span className="gv"><b>{m.num}</b></span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      <InfoCard />
    </>
  )
}
