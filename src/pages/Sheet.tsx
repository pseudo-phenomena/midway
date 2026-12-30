import { augments, firstPicks, items, shade, signed, souvenirs, staples, starts, type Take, worst } from '../changes.ts'
import { HEROES, INDEX, portraitAt, roles } from '../data.ts'
import { InfoCard } from '../hover.tsx'
import { HeroPicker, RoleTags } from '../parts.tsx'
import type { State, Update } from '../store.ts'

/** Souvenirs and augments shown. The rows are always full, even if the last ones barely help. */
const ROW = 6

export function sheetView(id: string) {
  const i = INDEX[id], h = HEROES[i]
  const all = items(h), staple = staples(all), rest = all.filter(x => !staple.includes(x)), shop = rest.filter(x => x.by >= .5).slice(0, 10)
  const first = firstPicks(h), souv = souvenirs(h), aug = augments(h)
  return {
    name: h.name, roles: roles(h.roles), face: portraitAt(i),
    first, staple, shop, souvenirs: souv.slice(0, ROW), augments: aug.slice(0, ROW),
    skip: [
      { title: 'First pick', rows: worst(starts(h), 4, first) },
      { title: 'Items', rows: worst(rest, 4, shop) },
      { title: 'Souvenirs', rows: worst(souv, 4, souv.slice(0, ROW)) },
      { title: 'Augments', rows: worst(aug, 4, aug.slice(0, ROW)) }
    ]
  }
}

const Cell = ({ x, by }: { x: Take; by?: boolean }) => (
  <li className="ct" data-tip={x.tip} tabIndex={0}>
    <span className={x.pic} aria-hidden="true" style={{ backgroundPosition: x.pos }} />
    <span className="cn">{x.name}{x.sub && <small>{x.sub}</small>}</span>
    {by && <b style={{ color: shade(x.by) }}>{signed(x.by)}</b>}
  </li>
)
const List = ({ kind, rows, by }: { kind: string; rows: Take[]; by?: boolean }) => <ul className={kind}>{rows.map(x => <Cell key={x.tip} x={x} by={by} />)}</ul>

export function Sheet({ s, update }: { s: State; update: Update }) {
  const v = sheetView(s.hero)
  // with a hero locked in, changing it here changes your pick too
  const pick = (id: string) => update(q => q.you ? { hero: id, you: id, team: q.team.map(x => x === id ? null : x) } : { hero: id })
  return (
    <>
      <section className="beam band sband" aria-label="Your hero">
        <span className="sh bp" aria-hidden="true" style={{ backgroundPosition: v.face }} />
        <div className="bt">
          <h1>
            <HeroPicker label="Hero" value={s.hero} name={v.name} onPick={pick} />
          </h1>
        </div>
        <RoleTags roles={v.roles} />
      </section>
      <div className="cs">
        <section className="cbox cfirsts"><h2>First pick</h2><List kind="cfirst" rows={v.first} by /></section>
        <section className="cbox csouv"><h2>Souvenirs</h2><List kind="crow" rows={v.souvenirs} /></section>
        <section className="cbox caug"><h2>Augments</h2><List kind="crow" rows={v.augments} /></section>
        <section className="cbox cshop">
          <h2>In the shop</h2>
          <h3>Staples</h3>
          <List kind="clist cst" rows={v.staple} by />
          <h3>Then, best first</h3>
          <List kind="clist cbest" rows={v.shop} />
        </section>
        <section className="cbox cskips">
          <h2>Skip</h2>
          <div className="cskip">
            {v.skip.map(g => <div key={g.title}><h3>{g.title}</h3><List kind="clist" rows={g.rows} /></div>)}
          </div>
        </section>
      </div>
      <InfoCard />
    </>
  )
}
